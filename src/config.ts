import {
  API_BASE_URL,
  API_PAGE_SIZE,
  IMAGE_CACHE_LIMIT_MB,
  SYNC_STALE_MINUTES,
} from '@env';

const positiveInt = (raw: string | undefined, fallback: number): number => {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

/** Runtime configuration. Every value has a default, so a missing .env still runs. */
export const config = {
  apiBaseUrl: (API_BASE_URL || 'https://dogapi.dog/api/v2').replace(/\/+$/, ''),
  pageSize: positiveInt(API_PAGE_SIZE, 48),
  imageCacheLimitBytes: positiveInt(IMAGE_CACHE_LIMIT_MB, 120) * 1024 * 1024,
  syncStaleMs: positiveInt(SYNC_STALE_MINUTES, 30) * 60 * 1000,
  requestTimeoutMs: 20000,
  retries: 3,
  retryBaseDelayMs: 600,
  pageConcurrency: 3,
} as const;
