/**
 * Conceptual rate-limiter middleware placeholder.
 *
 * Phase 3 will wire this into the /api/hybrid-search and /api/chat routes.
 * Until then this module simply exposes the contract so call-sites can be
 * instrumented without blocking development.
 */

export interface RateLimitContext {
  identifier: string; // e.g., userId, hashed IP, or session id
  limit: number;
  windowMs: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const requestHistory = new Map<string, number[]>();

export const checkRateLimit = async ({
  identifier,
  limit,
  windowMs,
}: RateLimitContext): Promise<RateLimitDecision> => {
  const now = Date.now();
  const windowStart = now - windowMs;

  const history = requestHistory.get(identifier) ?? [];
  const recentRequests = history.filter((timestamp) => timestamp > windowStart);

  let allowed = false;
  if (recentRequests.length < limit) {
    recentRequests.push(now);
    allowed = true;
  }

  requestHistory.set(identifier, recentRequests);

  const remaining = Math.max(limit - recentRequests.length, 0);
  const oldestRequest = recentRequests[0] ?? now;
  const resetAt = oldestRequest + windowMs;

  return {
    allowed,
    remaining,
    resetAt,
  };
};
