export function triggerHaptic(pattern: 'tap' | 'confirm' | 'alert' = 'tap', enabled = true): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  const map: Record<'tap' | 'confirm' | 'alert', number | number[]> = {
    tap: 18,
    confirm: [25, 35, 35],
    alert: [60, 40, 60, 40, 80],
  };
  try {
    navigator.vibrate(map[pattern]);
  } catch {
    // Ignore unsupported platforms (e.g. iOS Safari)
  }
}
