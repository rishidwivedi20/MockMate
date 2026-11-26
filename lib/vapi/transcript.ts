import type { TranscriptTurn } from '../types';

/**
 * Live transcript reducer.
 *
 * Vapi streams `partial` segments (each one replaces the previous partial for
 * the current utterance) followed by a `final` segment. Consecutive utterances
 * from the same speaker are merged into one turn so natural pauses don't split
 * an answer into many bubbles.
 */
export interface LiveTurn {
  id: string;
  role: TranscriptTurn['role'];
  committed: string;
  partial: string;
}

export interface TranscriptEvent {
  role: 'assistant' | 'user' | string;
  transcriptType?: 'partial' | 'final' | string;
  transcript?: string;
}

export function applyTranscriptEvent(
  turns: LiveTurn[],
  event: TranscriptEvent,
  makeId: () => string
): LiveTurn[] {
  const segment = (event.transcript ?? '').trim();
  if (!segment) return turns;
  if (event.role !== 'assistant' && event.role !== 'user') return turns;

  const role: LiveTurn['role'] = event.role === 'assistant' ? 'interviewer' : 'candidate';
  const isFinal = event.transcriptType === 'final';
  const last = turns[turns.length - 1];

  if (last && last.role === role) {
    if (isFinal) {
      if (last.committed.endsWith(segment)) {
        return last.partial ? replaceLast(turns, { ...last, partial: '' }) : turns;
      }
      const committed = last.committed ? `${last.committed} ${segment}` : segment;
      return replaceLast(turns, { ...last, committed, partial: '' });
    }
    if (last.partial === segment) return turns;
    return replaceLast(turns, { ...last, partial: segment });
  }

  return [
    ...turns,
    { id: makeId(), role, committed: isFinal ? segment : '', partial: isFinal ? '' : segment },
  ];
}

export function turnText(turn: LiveTurn): string {
  return [turn.committed, turn.partial].filter(Boolean).join(' ');
}

/** Committed text only — what gets sent for evaluation. */
export function toTranscript(turns: LiveTurn[]): TranscriptTurn[] {
  return turns
    .map(t => ({ role: t.role, text: (t.committed || t.partial).trim() }))
    .filter(t => t.text.length > 0);
}

function replaceLast(turns: LiveTurn[], next: LiveTurn): LiveTurn[] {
  const copy = turns.slice();
  copy[copy.length - 1] = next;
  return copy;
}

/**
 * Normalises the transcript Vapi sends in `end-of-call-report`:
 * `artifact.messages` ([{ role: 'bot' | 'user' | 'system', message }]) when present,
 * otherwise the plain-text `transcript` ("AI: ...\nUser: ...").
 */
export function parseVapiReportTranscript(report: {
  artifact?: { messages?: { role?: string; message?: string }[] };
  transcript?: string;
}): TranscriptTurn[] {
  const messages = report.artifact?.messages;
  if (Array.isArray(messages) && messages.length > 0) {
    const out: TranscriptTurn[] = [];
    for (const m of messages) {
      const text = (m.message ?? '').trim();
      if (!text) continue;
      const role = m.role === 'bot' || m.role === 'assistant' ? 'interviewer' : m.role === 'user' ? 'candidate' : null;
      if (!role) continue;
      const last = out[out.length - 1];
      if (last && last.role === role) last.text = `${last.text} ${text}`;
      else out.push({ role, text });
    }
    return out;
  }

  const out: TranscriptTurn[] = [];
  for (const line of (report.transcript ?? '').split('\n')) {
    const match = line.match(/^\s*(AI|Assistant|Bot|User|Customer)\s*:\s*(.*)$/i);
    if (!match || !match[2].trim()) continue;
    const role = /^(user|customer)$/i.test(match[1]) ? 'candidate' : 'interviewer';
    const last = out[out.length - 1];
    if (last && last.role === role) last.text = `${last.text} ${match[2].trim()}`;
    else out.push({ role, text: match[2].trim() });
  }
  return out;
}
