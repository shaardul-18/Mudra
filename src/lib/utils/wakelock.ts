interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
}

let activeSentinel: WakeLockSentinelLike | null = null;

export async function acquireWakeLock(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as unknown as {
    wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
  };
  if (!nav.wakeLock) return false;
  try {
    activeSentinel = await nav.wakeLock.request('screen');
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock(): Promise<void> {
  if (!activeSentinel) return;
  try {
    await activeSentinel.release();
  } catch {
    // Ignore already released sentinel
  } finally {
    activeSentinel = null;
  }
}
