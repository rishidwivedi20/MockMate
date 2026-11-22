/**
 * Plans & voice-minute metering. Pure functions (unit tested).
 * Plans are configured in Clerk Billing; resolve them with Clerk's `has()`.
 */

export type PlanId = 'free' | 'pro';

export const PLANS: Record<PlanId, { label: string; monthlyMinutes: number }> = {
  free: { label: 'Free', monthlyMinutes: 30 },
  pro: { label: 'Pro', monthlyMinutes: 600 },
};

type HasFn = (params: { plan: string }) => boolean;

export function resolvePlan(has: HasFn | undefined): PlanId {
  return has?.({ plan: 'pro' }) ? 'pro' : 'free';
}

/** Vapi accepts maxDurationSeconds in [10, 43200]. */
export const VAPI_MIN_DURATION_SECONDS = 10;
export const VAPI_MAX_DURATION_SECONDS = 43_200;
/** Don't start an interview with less than this left — it would cut off almost immediately. */
export const MIN_START_SECONDS = 60;

export interface Allowance {
  allowed: boolean;
  plan: PlanId;
  usedSeconds: number;
  remainingSeconds: number;
  maxDurationSeconds: number;
}

export function computeAllowance(params: {
  plan: PlanId;
  usedSeconds: number;
  templateDurationMinutes: number;
}): Allowance {
  const { plan, usedSeconds } = params;
  const remainingSeconds = Math.max(0, PLANS[plan].monthlyMinutes * 60 - usedSeconds);
  // Give the interviewer a 2-minute grace period beyond the planned length to wrap up.
  const templateCap = (Math.max(1, Math.round(params.templateDurationMinutes || 15)) + 2) * 60;

  if (remainingSeconds < MIN_START_SECONDS) {
    return { allowed: false, plan, usedSeconds, remainingSeconds, maxDurationSeconds: 0 };
  }

  const cap = Math.min(templateCap, remainingSeconds, VAPI_MAX_DURATION_SECONDS);
  return {
    allowed: true,
    plan,
    usedSeconds,
    remainingSeconds,
    maxDurationSeconds: Math.max(VAPI_MIN_DURATION_SECONDS, cap),
  };
}

export function startOfMonthUtc(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}
