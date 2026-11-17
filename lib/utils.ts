import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDuration(seconds: number | null | undefined) {
  if (!seconds || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function scoreTone(score: number, max = 100) {
  const pct = (score / max) * 100;
  if (pct >= 75) return 'text-emerald-700 bg-emerald-100';
  if (pct >= 50) return 'text-amber-700 bg-amber-100';
  return 'text-rose-700 bg-rose-100';
}
