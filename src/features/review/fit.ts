export type Size = { width: number; height: number };

/** Largest size with the media's proportions that fits in the box. */
export function fit(media: Size, box: Size): Size {
  if (media.width <= 0 || media.height <= 0) return box;
  const scale = Math.min(box.width / media.width, box.height / media.height);
  return { width: media.width * scale, height: media.height * scale };
}

/** Where a released card ends up. A quick flick counts even when it is short. */
export function release(dx: number, velocity: number, width: number): 'keep' | 'bin' | null {
  'worklet';
  const projected = dx + velocity * 0.12;
  // Flicking back towards the centre cancels.
  if (Math.sign(projected) !== Math.sign(dx) || Math.abs(dx) < 12) return null;
  if (Math.abs(projected) < width * 0.3) return null;
  return dx > 0 ? 'keep' : 'bin';
}
