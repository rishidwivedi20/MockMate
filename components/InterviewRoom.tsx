'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { Loader2, Mic, MicOff, PhoneOff, Send } from 'lucide-react';
import { getVapi } from '@/lib/vapi/client';
import { checkMicrophone } from '@/lib/microphone';
import { applyTranscriptEvent, toTranscript, turnText, type LiveTurn } from '@/lib/vapi/transcript';
import { cn, formatDuration } from '@/lib/utils';

const CodeEditorPanel = dynamic(() => import('./CodeEditorPanel'), {
  ssr: false,
  loading: () => <div className="card-soft flex h-72 items-center justify-center text-sm text-muted">Loading editor…</div>,
});

type CallStatus = 'idle' | 'connecting' | 'active' | 'ending';

interface ToolCall {
  id?: string;
  function?: { name?: string; arguments?: string | Record<string, unknown> };
}

interface Props {
  interviewId: string;
  title: string;
  role: string;
  interviewerName: string;
  candidateName: string;
  candidateImage: string;
  durationMinutes: number;
  questionCount: number;
}

const WEBHOOK_REACHABLE = (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https://');
const CALL_ERROR_TOAST = 'call-error';

type WakeLock = { release: () => Promise<void> };

export default function InterviewRoom(props: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<CallStatus>('idle');
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [turns, setTurns] = useState<LiveTurn[]>([]);
  const [question, setQuestion] = useState<{ number: number; text: string } | null>(null);
  const [editor, setEditor] = useState<{ problem: string; language: string } | null>(null);
  const [code, setCode] = useState('');
  const [elapsed, setElapsed] = useState(0);

  const turnsRef = useRef<LiveTurn[]>([]);
  const codeRef = useRef('');
  const languageRef = useRef('javascript');
  const finalizingRef = useRef(false);
  const startedAtRef = useRef<number | null>(null);
  const transcriptBoxRef = useRef<HTMLDivElement>(null);
  const wakeLockRef = useRef<WakeLock | null>(null);

  // Keep the phone screen on during the call; a locked screen cuts the microphone.
  const keepScreenOn = useCallback(async (on: boolean) => {
    try {
      if (on) {
        const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLock> } };
        wakeLockRef.current = (await nav.wakeLock?.request('screen')) ?? null;
      } else {
        await wakeLockRef.current?.release();
        wakeLockRef.current = null;
      }
    } catch {
      // Not supported or not allowed (e.g. low battery mode). The call still works.
    }
  }, []);

  useEffect(() => {
    turnsRef.current = turns;
    // Scroll only the transcript box (scrollIntoView would also scroll the whole page on phones).
    const box = transcriptBoxRef.current;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
  }, [turns]);

  // Timer
  useEffect(() => {
    if (status !== 'active') return;
    const t = setInterval(() => {
      if (startedAtRef.current) setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);
    return () => clearInterval(t);
  }, [status]);

  // Debounced save of the editor contents so the evaluator can see the final code.
  useEffect(() => {
    codeRef.current = code;
    if (!editor) return;
    const t = setTimeout(() => {
      fetch(`/api/interviews/${props.interviewId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      }).catch(() => {});
    }, 2500);
    return () => clearTimeout(t);
  }, [code, editor, props.interviewId]);

  const sendCodeToInterviewer = useCallback(() => {
    const current = codeRef.current.trim();
    getVapi().send({
      type: 'add-message',
      message: {
        role: 'system',
        content: current
          ? `The candidate's current code (${languageRef.current}):\n${current}`
          : 'The candidate has not written any code yet.',
      },
      triggerResponseEnabled: true,
    });
  }, []);

  const finalize = useCallback(async () => {
    if (finalizingRef.current) return;
    finalizingRef.current = true;
    keepScreenOn(false);
    setStatus('ending');
    setSpeaking(false);

    // On a public deploy Vapi's webhook has the authoritative transcript — give it a head start.
    if (WEBHOOK_REACHABLE) await new Promise(r => setTimeout(r, 5000));

    try {
      await fetch(`/api/interviews/${props.interviewId}/finalize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: toTranscript(turnsRef.current),
          code: codeRef.current || undefined,
        }),
      });
    } catch (err) {
      console.warn('Finalize request failed:', err);
    }
    router.push(`/interview/${props.interviewId}/report`);
  }, [props.interviewId, router, keepScreenOn]);

  // Vapi event wiring
  useEffect(() => {
    const vapi = getVapi();

    const onCallStart = () => {
      startedAtRef.current = Date.now();
      setStatus('active');
      keepScreenOn(true);
    };
    const onCallEnd = () => finalize();
    const onSpeechStart = () => setSpeaking(true);
    const onSpeechEnd = () => setSpeaking(false);

    const onMessage = (raw: unknown) => {
      const msg = raw as {
        type?: string;
        role?: string;
        transcriptType?: string;
        transcript?: string;
        toolCalls?: ToolCall[];
        toolCallList?: ToolCall[];
      };

      if (msg.type === 'transcript') {
        setTurns(prev => applyTranscriptEvent(prev, { role: msg.role ?? '', transcriptType: msg.transcriptType, transcript: msg.transcript }, () => crypto.randomUUID()));
        return;
      }

      if (msg.type === 'tool-calls') {
        for (const call of msg.toolCalls ?? msg.toolCallList ?? []) {
          const name = call.function?.name;
          let args: Record<string, unknown> = {};
          try {
            const a = call.function?.arguments;
            args = typeof a === 'string' ? JSON.parse(a || '{}') : (a ?? {});
          } catch {
            continue;
          }

          if (name === 'show_question') {
            setQuestion({ number: Number(args.number) || 0, text: String(args.question ?? '') });
          } else if (name === 'open_code_editor') {
            const language = String(args.language || 'javascript').toLowerCase();
            languageRef.current = language;
            setEditor({ problem: String(args.problem ?? ''), language });
            if (typeof args.starter_code === 'string' && !codeRef.current) setCode(args.starter_code);
          } else if (name === 'get_candidate_code') {
            sendCodeToInterviewer();
          }
        }
      }
    };

    const onError = (error: unknown) => {
      const text = JSON.stringify(error ?? '');
      if (/audio-(processing|observer|processor)/.test(text)) return; // benign SDK noise
      if (/meeting has ended|ejected|meeting ended/i.test(text)) {
        finalize();
        return;
      }
      console.warn('Vapi error', error);
      if (startedAtRef.current) {
        toast.error('The call dropped. Generating your report from what we have.', { id: CALL_ERROR_TOAST });
        finalize();
      } else {
        toast.error('Could not connect to the interviewer. Check your internet connection and try again.', {
          id: CALL_ERROR_TOAST,
        });
        setStatus('idle');
      }
    };

    vapi.on('call-start', onCallStart);
    vapi.on('call-end', onCallEnd);
    vapi.on('speech-start', onSpeechStart);
    vapi.on('speech-end', onSpeechEnd);
    vapi.on('message', onMessage);
    vapi.on('error', onError);

    return () => {
      vapi.removeListener('call-start', onCallStart);
      vapi.removeListener('call-end', onCallEnd);
      vapi.removeListener('speech-start', onSpeechStart);
      vapi.removeListener('speech-end', onSpeechEnd);
      vapi.removeListener('message', onMessage);
      vapi.removeListener('error', onError);
    };
  }, [finalize, sendCodeToInterviewer, keepScreenOn]);

  // Stop the call if the user navigates away mid-interview.
  useEffect(() => () => {
    if (startedAtRef.current && !finalizingRef.current) getVapi().stop();
  }, []);

  const start = async () => {
    setStatus('connecting');
    // Ask for the microphone first, while still inside the tap: mobile browsers need the user gesture.
    const micError = await checkMicrophone();
    if (micError) {
      setStatus('idle');
      toast.error(micError, { id: CALL_ERROR_TOAST, duration: 10000 });
      return;
    }
    try {
      const res = await fetch(`/api/interviews/${props.interviewId}/start`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start the interview.');

      const call = await getVapi().start(data.assistant);
      if (!call) throw new Error('Could not connect to the interviewer. Check your internet connection and try again.');
      if (call.id) {
        fetch(`/api/interviews/${props.interviewId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ callId: call.id }),
        }).catch(() => {});
      }
    } catch (err) {
      setStatus('idle');
      toast.error(err instanceof Error ? err.message : 'Could not start the interview.', { id: CALL_ERROR_TOAST });
    }
  };

  const end = () => {
    getVapi().stop();
    finalize();
  };

  const toggleMute = () => {
    const vapi = getVapi();
    const next = !vapi.isMuted();
    vapi.setMuted(next);
    setMuted(next);
  };

  const live = status === 'active';
  const initials = props.interviewerName.slice(0, 1).toUpperCase();

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">{props.role}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{props.title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="chip bg-card px-3 py-1 font-mono text-sm">
            {formatDuration(elapsed)} / {props.durationMinutes}:00
          </span>
          <span
            className={cn(
              'chip px-3 py-1 text-sm',
              live ? 'border-emerald-600/30 bg-emerald-50 text-emerald-700' : 'bg-card text-muted'
            )}
          >
            {status === 'idle' && 'Not started'}
            {status === 'connecting' && 'Connecting…'}
            {status === 'active' && '● Live'}
            {status === 'ending' && 'Wrapping up…'}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Left: people + controls */}
        <aside className="flex flex-col gap-4">
          <div className="card-pop flex items-center gap-4 p-4 lg:flex-col lg:p-6">
            <div className="relative flex size-16 shrink-0 items-center justify-center lg:size-28">
              {live && speaking && (
                <>
                  <span className="speaking-ring absolute inset-0 rounded-full bg-accent" />
                  <span className="speaking-ring delay absolute inset-0 rounded-full bg-accent" />
                </>
              )}
              <div className="relative flex size-16 items-center justify-center rounded-full border-2 border-ink bg-accent font-display text-2xl font-bold lg:size-28 lg:text-4xl">
                {initials}
              </div>
            </div>
            <div className="lg:text-center">
              <p className="text-lg font-bold">{props.interviewerName}</p>
              <p className="text-sm text-muted">{live ? (speaking ? 'Speaking…' : 'Listening') : 'Interviewer'}</p>
            </div>
          </div>

          <div className="card-soft flex items-center gap-3 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={props.candidateImage} alt="" className="size-11 rounded-full border border-line object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{props.candidateName}</p>
              <p className="text-xs text-muted">{muted ? 'Microphone off' : live ? 'Microphone on' : 'Candidate'}</p>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              disabled={!live}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className={cn('btn-ghost size-10 p-0', muted && 'bg-rose-50 text-rose-700')}
            >
              {muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </button>
          </div>

          {status === 'idle' || status === 'connecting' ? (
            <button type="button" onClick={start} disabled={status === 'connecting'} className="btn-primary py-3.5 text-base">
              {status === 'connecting' ? <Loader2 className="size-4 animate-spin" /> : <Mic className="size-4" />}
              {status === 'connecting' ? 'Connecting…' : 'Start interview'}
            </button>
          ) : (
            <button type="button" onClick={end} disabled={status === 'ending'} className="btn-danger py-3.5 text-base">
              {status === 'ending' ? <Loader2 className="size-4 animate-spin" /> : <PhoneOff className="size-4" />}
              {status === 'ending' ? 'Preparing report…' : 'End interview'}
            </button>
          )}
          <p className="text-center text-xs text-muted">{props.questionCount} planned questions · follow-ups included</p>
        </aside>

        {/* Right: question, editor, transcript */}
        <section className="flex min-w-0 flex-col gap-4">
          <div className="card flex flex-col gap-1 p-5">
            <span className="eyebrow">{question ? `Question ${question.number} of ${props.questionCount}` : 'Current question'}</span>
            <p className="text-base font-semibold sm:text-lg">
              {question?.text || (live ? 'Your interviewer is getting started…' : 'Questions will show up here once the interview begins.')}
            </p>
          </div>

          {editor && (
            <div className="flex flex-col gap-3">
              <div className="card-soft p-4 text-sm whitespace-pre-wrap">{editor.problem}</div>
              <CodeEditorPanel language={editor.language} value={code} onChange={setCode} />
              <button type="button" onClick={sendCodeToInterviewer} disabled={!live} className="btn-ghost self-end py-2">
                <Send className="size-4" /> Share code with interviewer
              </button>
            </div>
          )}

          <div className={cn('card-soft flex flex-col overflow-hidden', editor ? 'h-64' : 'h-[55svh] min-h-72 lg:h-[460px]')}>
            <div className="border-b border-line px-4 py-3 text-sm font-semibold sm:px-5">Transcript</div>
            <div ref={transcriptBoxRef} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 sm:px-5">
              {turns.length === 0 && (
                <p className="m-auto max-w-xs text-center text-sm text-muted">
                  {live ? 'Listening…' : 'Press “Start interview” and allow microphone access. Everything said will appear here.'}
                </p>
              )}
              {turns.map(turn => (
                <div
                  key={turn.id}
                  className={cn('flex max-w-[85%] flex-col gap-1', turn.role === 'candidate' ? 'self-end items-end' : 'self-start')}
                >
                  <span className="text-xs font-semibold text-muted">
                    {turn.role === 'interviewer' ? props.interviewerName : 'You'}
                  </span>
                  <p
                    className={cn(
                      'rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                      turn.role === 'interviewer' ? 'rounded-tl-sm bg-paper' : 'rounded-tr-sm bg-ink text-paper',
                      turn.partial && 'opacity-80'
                    )}
                  >
                    {turnText(turn)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
