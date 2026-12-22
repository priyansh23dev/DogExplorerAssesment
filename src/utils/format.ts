import type { NumRange } from '../types/domain';

/** "4–6 kg", "6 kg", or null when there is nothing to show. */
export function formatRange(range: NumRange, unit: string): string | null {
  const { min, max } = range;
  if (min === null && max === null) return null;
  if (min !== null && max !== null && min !== max) return `${min}–${max} ${unit}`;
  return `${max ?? min} ${unit}`;
}

export const hasRange = (range: NumRange): boolean => range.min !== null || range.max !== null;

export function formatRelativeTime(timestamp: number | null, now: number = Date.now()): string {
  if (timestamp === null) return 'never';
  const minutes = Math.floor(Math.max(0, now - timestamp) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

export const titleCase = (value: string): string =>
  value.replace(/_/g, ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase());

export const errorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Something went wrong';

/**
 * A sync failure in words a person can act on. The raw text (kept in the
 * database) names the mechanism; this says what it means.
 */
export function describeSyncError(raw: string | null): string {
  if (!raw) return 'Something went wrong while syncing.';
  if (raw === 'Network request failed') return "Couldn't reach the Dog API. Check your connection and try again.";
  if (raw === 'The request timed out') return 'The Dog API took too long to answer. Try again in a moment.';
  const status = /status (\d{3})/.exec(raw)?.[1];
  if (status === '429') return 'The Dog API is receiving too many requests. Try again in a minute.';
  if (status && status.startsWith('5')) return `The Dog API is having problems right now (error ${status}).`;
  if (status) return `The Dog API refused the request (error ${status}).`;
  if (/not JSON|Unexpected|no breeds/.test(raw)) return "The Dog API sent an answer the app couldn't read.";
  return raw;
}
