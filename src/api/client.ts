/** A fetch that can be swapped in tests. */
export type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> },
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export class ApiError extends Error {
  readonly status: number | null;
  readonly retryable: boolean;

  constructor(message: string, status: number | null, retryable: boolean) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryable = retryable;
  }
}

export interface RequestOptions {
  fetchImpl?: FetchLike;
  retries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  /** Swapped in tests so backoff does not really wait. */
  sleep?: (ms: number) => Promise<void>;
  /** Swapped in tests to make the jitter deterministic. */
  random?: () => number;
}

const defaultSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** Delay before retry number `attempt` (1-based): base * 2^(attempt-1), plus up to 25% jitter. */
export const backoffDelay = (attempt: number, baseDelayMs: number, random: () => number): number =>
  Math.round(baseDelayMs * 2 ** (attempt - 1) * (1 + random() * 0.25));

const isRetryableStatus = (status: number) => status === 408 || status === 429 || status >= 500;

/**
 * GET a JSON document. Network failures, timeouts, 408, 429 and 5xx are
 * retried with exponential backoff; any other 4xx fails at once, because a
 * retry cannot fix it.
 */
export async function getJson(url: string, options: RequestOptions = {}): Promise<unknown> {
  const {
    fetchImpl = fetch as unknown as FetchLike,
    retries = 3,
    baseDelayMs = 600,
    timeoutMs = 20000,
    sleep = defaultSleep,
    random = Math.random,
  } = options;

  let lastError: ApiError = new ApiError('Request was not attempted', null, false);
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) await sleep(backoffDelay(attempt, baseDelayMs, random));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        lastError = new ApiError(
          `Request failed with status ${response.status}`,
          response.status,
          isRetryableStatus(response.status),
        );
      } else {
        try {
          return await response.json();
        } catch {
          lastError = new ApiError('The server sent a response that is not JSON', response.status, true);
        }
      }
    } catch (error: unknown) {
      const aborted = error instanceof Error && error.name === 'AbortError';
      lastError = new ApiError(
        aborted ? 'The request timed out' : 'Network request failed',
        null,
        true,
      );
    } finally {
      clearTimeout(timer);
    }
    if (!lastError.retryable) break;
  }
  throw lastError;
}
