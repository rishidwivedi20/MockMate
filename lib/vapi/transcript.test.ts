import { describe, expect, it } from 'vitest';
import { applyTranscriptEvent, parseVapiReportTranscript, toTranscript, turnText, type LiveTurn } from './transcript';

let n = 0;
const id = () => `t${++n}`;
const apply = (turns: LiveTurn[], role: string, transcriptType: string, transcript: string) =>
  applyTranscriptEvent(turns, { role, transcriptType, transcript }, id);

describe('applyTranscriptEvent', () => {
  it('replaces partials and commits finals within one turn', () => {
    let t: LiveTurn[] = [];
    t = apply(t, 'user', 'partial', 'I worked');
    t = apply(t, 'user', 'partial', 'I worked on payments');
    expect(t).toHaveLength(1);
    expect(turnText(t[0])).toBe('I worked on payments');
    t = apply(t, 'user', 'final', 'I worked on payments.');
    expect(t[0]).toMatchObject({ committed: 'I worked on payments.', partial: '' });
  });

  it('merges consecutive utterances from the same speaker', () => {
    let t: LiveTurn[] = [];
    t = apply(t, 'user', 'final', 'First part.');
    t = apply(t, 'user', 'partial', 'Second');
    expect(turnText(t[0])).toBe('First part. Second');
    t = apply(t, 'user', 'final', 'Second part.');
    expect(t).toHaveLength(1);
    expect(t[0].committed).toBe('First part. Second part.');
  });

  it('starts a new turn when the speaker changes and maps roles', () => {
    let t: LiveTurn[] = [];
    t = apply(t, 'assistant', 'final', 'Tell me about yourself.');
    t = apply(t, 'user', 'final', 'Sure.');
    expect(t.map(x => x.role)).toEqual(['interviewer', 'candidate']);
  });

  it('ignores duplicate finals, empty segments and unknown roles', () => {
    let t: LiveTurn[] = [];
    t = apply(t, 'user', 'final', 'Hello.');
    const same = apply(t, 'user', 'final', 'Hello.');
    expect(same).toBe(t);
    expect(apply(t, 'user', 'final', '   ')).toBe(t);
    expect(apply(t, 'system', 'final', 'x')).toBe(t);
  });

  it('toTranscript drops empty turns', () => {
    let t: LiveTurn[] = [];
    t = apply(t, 'assistant', 'final', 'Hi.');
    t = apply(t, 'user', 'partial', 'Hello');
    expect(toTranscript(t)).toEqual([
      { role: 'interviewer', text: 'Hi.' },
      { role: 'candidate', text: 'Hello' },
    ]);
  });
});

describe('parseVapiReportTranscript', () => {
  it('uses artifact.messages and merges same-speaker messages', () => {
    const out = parseVapiReportTranscript({
      artifact: {
        messages: [
          { role: 'system', message: 'prompt' },
          { role: 'bot', message: 'Hi.' },
          { role: 'user', message: 'Hello.' },
          { role: 'user', message: 'Ready.' },
        ],
      },
    });
    expect(out).toEqual([
      { role: 'interviewer', text: 'Hi.' },
      { role: 'candidate', text: 'Hello. Ready.' },
    ]);
  });

  it('falls back to the plain-text transcript', () => {
    const out = parseVapiReportTranscript({ transcript: 'AI: Hi there.\nUser: Hello.\nUser: Ready.' });
    expect(out).toEqual([
      { role: 'interviewer', text: 'Hi there.' },
      { role: 'candidate', text: 'Hello. Ready.' },
    ]);
  });
});
