import type { Item } from './types';

/**
 * iOS does not expose file sizes through the library API, so these are typical
 * bytes-per-pixel figures for iPhone formats. Always show results as "about".
 */
export function estimateBytes(i: Item): number {
  const pixels = i.width * i.height;
  if (i.kind === 'video') {
    const perSecond = (300_000 + pixels * 0.3) * (i.recording ? 0.4 : 1);
    return Math.round((i.duration / 1000) * perSecond);
  }
  const ext = i.filename.split('.').pop()?.toLowerCase();
  const perPixel = ext === 'dng' ? 2 : ext === 'png' ? 0.4 : ext === 'heic' || ext === 'heif' ? 0.16 : 0.25;
  return Math.round(pixels * perPixel + (i.live ? 2_500_000 : 0));
}

export function sumBytes(items: readonly Item[], measured: ReadonlyMap<string, number>): number {
  return items.reduce((n, i) => n + (measured.get(i.id) ?? estimateBytes(i)), 0);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1_000_000) return `${Math.max(bytes > 0 ? 1 : 0, Math.round(bytes / 1000))} KB`;
  if (bytes < 1_000_000_000) return `${Math.round(bytes / 1_000_000)} MB`;
  return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
}

export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
