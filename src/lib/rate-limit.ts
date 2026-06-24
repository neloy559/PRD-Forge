// Sliding window rate limiter (in-memory, replaces Upstash Redis ratelimit)
// Tracks request timestamps within a rolling window

interface RateLimitEntry {
  timestamps: number[];
}

class RateLimiter {
  private store = new Map<string, RateLimitEntry>();
  private cleanupInterval: ReturnType<typeof setInterval>;

  constructor() {
    // Cleanup old entries every minute
    this.cleanupInterval = setInterval(() => this.cleanup(), 60 * 1000);
  }

  /**
   * Check if a request is allowed under the rate limit.
   * @returns { allowed: boolean, remaining: number, retryAfterMs: number | null }
   */
  check(
    key: string,
    limit: number,
    windowMs: number
  ): { allowed: boolean; remaining: number; retryAfterMs: number | null } {
    const now = Date.now();
    const windowStart = now - windowMs;

    let entry = this.store.get(key);
    if (!entry) {
      entry = { timestamps: [] };
      this.store.set(key, entry);
    }

    // Filter out timestamps outside the window
    entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

    if (entry.timestamps.length >= limit) {
      // Rate limited
      const oldestInWindow = entry.timestamps[0];
      const retryAfterMs = oldestInWindow - windowStart + 1;
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.ceil(retryAfterMs / 1000) * 1000,
      };
    }

    // Record this request
    entry.timestamps.push(now);
    const remaining = limit - entry.timestamps.length;

    return { allowed: true, remaining, retryAfterMs: null };
  }

  private cleanup(): void {
    const now = Date.now();
    const maxWindow = 60 * 60 * 1000; // assume max 1-hour window
    const cutoff = now - maxWindow;

    for (const [key, entry] of this.store) {
      entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
      if (entry.timestamps.length === 0) {
        this.store.delete(key);
      }
    }
  }

  destroy(): void {
    clearInterval(this.cleanupInterval);
  }
}

// Singleton
export const rateLimiter = new RateLimiter();

// Predefined rate limit configs
export const RATE_LIMITS = {
  AUTH_LOGIN: { limit: 5, windowMs: 15 * 60 * 1000 },       // 5 per 15 min
  AUTH_REGISTER: { limit: 3, windowMs: 60 * 60 * 1000 },    // 3 per hour
  AUTH_REFRESH: { limit: 30, windowMs: 60 * 60 * 1000 },    // 30 per hour
  GENERAL_API: { limit: 100, windowMs: 60 * 1000 },         // 100 per min
  AI_INVOCATION: { limit: 20, windowMs: 60 * 60 * 1000 },   // 20 per hour (cost control)
} as const;