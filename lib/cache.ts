type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

class InMemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlInSeconds: number): void {
    const expiresAt = Date.now() + ttlInSeconds * 1000;
    this.store.set(key, { value, expiresAt });
  }
}

export const cache = new InMemoryCache();

export const getFromCache = <T>(key: string): T | null => cache.get<T>(key);

export const setCache = <T>(key: string, value: T, ttlInSeconds: number): void =>
  cache.set<T>(key, value, ttlInSeconds);
