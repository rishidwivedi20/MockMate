'use client';

import Vapi from '@vapi-ai/web';

let instance: Vapi | null = null;

/** Lazily created so the SDK never runs during server rendering. */
export function getVapi(): Vapi {
  if (!instance) {
    const token = process.env.NEXT_PUBLIC_VAPI_WEB_TOKEN;
    if (!token) throw new Error('NEXT_PUBLIC_VAPI_WEB_TOKEN is not set.');
    instance = new Vapi(token);
  }
  return instance;
}
