import { loadImage } from './loadImage';
import { DOLL_ASSETS, dollImage, registerDollImage } from './paperDoll';

let loading: Promise<void> | undefined;

/** Dormant painted-art consumers request these layers only when actually drawing them.
 * Concurrent requests share the same four-worker load; a failed image can be retried. */
export function loadDollArt(): Promise<void> {
  if (!loading) {
    loading = loadMissing().catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  }
  return loading;
}

async function loadMissing(): Promise<void> {
  const waiting = DOLL_ASSETS.filter(([key]) => !dollImage(key));
  const worker = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const [key, url] = next;
      registerDollImage(key, await loadImage(url));
    }
  };
  const results = await Promise.allSettled([worker(), worker(), worker(), worker()]);
  const failed = results.find((result) => result.status === 'rejected');
  if (failed?.status === 'rejected') throw failed.reason;
}
