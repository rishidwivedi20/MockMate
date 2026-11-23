import 'server-only';
import OpenAI from 'openai';

/**
 * LLM used for question planning, resume parsing and evaluation (not the live
 * voice model — that runs inside Vapi). Any OpenAI-compatible endpoint works;
 * defaults to Google Gemini's free tier.
 */
const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/';
// Flash-lite: answers in 1-3 s on the free tier. The bigger Flash models are
// usually refused there with 503 "high demand" / 429, which made every request
// fall back after minutes of retries.
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
// Used when the main model is overloaded, rate-limited, unavailable or times out.
const DEFAULT_FALLBACK_MODEL = 'gemini-flash-lite-latest';
// Fail fast so the fallback gets a chance instead of the user waiting minutes.
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_RETRIES = 1;

let client: OpenAI | null = null;

export function isAiConfigured() {
  return Boolean(process.env.AI_API_KEY);
}

export function ai(): OpenAI {
  if (!process.env.AI_API_KEY) throw new Error('AI_API_KEY is not set.');
  if (!client) {
    client = new OpenAI({
      apiKey: process.env.AI_API_KEY,
      baseURL: process.env.AI_BASE_URL || DEFAULT_BASE_URL,
      timeout: REQUEST_TIMEOUT_MS,
      maxRetries: MAX_RETRIES,
    });
  }
  return client;
}

export function aiModel() {
  return process.env.AI_MODEL || DEFAULT_MODEL;
}

export function aiFallbackModel() {
  return process.env.AI_FALLBACK_MODEL ?? DEFAULT_FALLBACK_MODEL;
}

/** Worth retrying on another model: overloaded (503), rate-limited (429), model not available (404) or no answer in time. */
function shouldFallBack(err: unknown) {
  if (err instanceof OpenAI.APIConnectionError) return true; // includes timeouts
  const status = (err as { status?: number })?.status;
  return status === 503 || status === 429 || status === 404;
}

/** Runs `call` with the main model, and once more with the fallback model if the main one is unavailable. */
export async function withModelFallback<T>(call: (model: string) => Promise<T>): Promise<T> {
  const primary = aiModel();
  try {
    return await call(primary);
  } catch (err) {
    const fallback = aiFallbackModel();
    if (!fallback || fallback === primary || !shouldFallBack(err)) throw err;
    console.warn(`[ai] ${primary} unavailable (${(err as { status?: number }).status ?? (err as Error).name}); retrying with ${fallback}`);
    return call(fallback);
  }
}
