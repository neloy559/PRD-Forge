// Simple in-memory cache with TTL support
// Replaces Redis for the SQLite/development environment

interface CacheEntry<T> {
  value: T;
  expiresAt: number; // epoch ms
  tags?: string[];
}

class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private tagIndex = new Map<string, Set<string>>();

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number, tags?: string[]): void {
    // Clean old entry tags
    const old = this.store.get(key);
    if (old?.tags) {
      for (const tag of old.tags) {
        this.tagIndex.get(tag)?.delete(key);
      }
    }

    const entry: CacheEntry<T> = {
      value,
      expiresAt: Date.now() + ttlMs,
      tags,
    };
    this.store.set(key, entry as CacheEntry<unknown>);

    if (tags) {
      for (const tag of tags) {
        if (!this.tagIndex.has(tag)) {
          this.tagIndex.set(tag, new Set());
        }
        this.tagIndex.get(tag)!.add(key);
      }
    }
  }

  delete(key: string): boolean {
    const entry = this.store.get(key);
    if (entry?.tags) {
      for (const tag of entry.tags) {
        this.tagIndex.get(tag)?.delete(key);
      }
    }
    return this.store.delete(key);
  }

  invalidateByTag(tag: string): number {
    const keys = this.tagIndex.get(tag);
    if (!keys) return 0;
    let count = 0;
    for (const key of keys) {
      this.store.delete(key);
      count++;
    }
    this.tagIndex.delete(tag);
    return count;
  }

  invalidateByPrefix(prefix: string): number {
    let count = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.delete(key);
        count++;
      }
    }
    return count;
  }

  // Cleanup expired entries (call periodically)
  cleanup(): number {
    let count = 0;
    const now = Date.now();
    for (const [key, entry] of this.store) {
      if (now > entry.expiresAt) {
        this.delete(key);
        count++;
      }
    }
    return count;
  }

  get size(): number {
    return this.store.size;
  }
}

// Singleton
export const cache = new MemoryCache();

// Periodic cleanup every 5 minutes
if (typeof globalThis !== 'undefined') {
  setInterval(() => cache.cleanup(), 5 * 60 * 1000);
}