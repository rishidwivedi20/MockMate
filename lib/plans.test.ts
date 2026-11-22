import { describe, expect, it } from 'vitest';
import { computeAllowance, resolvePlan, startOfMonthUtc } from './plans';

describe('computeAllowance', () => {
  it('caps at template length plus 2 minutes grace', () => {
    const a = computeAllowance({ plan: 'free', usedSeconds: 0, templateDurationMinutes: 10 });
    expect(a).toMatchObject({ allowed: true, maxDurationSeconds: 12 * 60 });
  });

  it('caps at remaining quota', () => {
    const a = computeAllowance({ plan: 'free', usedSeconds: 30 * 60 - 300, templateDurationMinutes: 20 });
    expect(a.maxDurationSeconds).toBe(300);
  });

  it('blocks when under a minute is left', () => {
    const a = computeAllowance({ plan: 'free', usedSeconds: 30 * 60 - 30, templateDurationMinutes: 20 });
    expect(a.allowed).toBe(false);
  });

  it('resolves pro from Clerk has()', () => {
    expect(resolvePlan(({ plan }) => plan === 'pro')).toBe('pro');
    expect(resolvePlan(() => false)).toBe('free');
    expect(resolvePlan(undefined)).toBe('free');
  });

  it('startOfMonthUtc', () => {
    expect(startOfMonthUtc(new Date('2026-12-15T10:00:00Z'))).toBe('2026-12-01T00:00:00.000Z');
  });
});
