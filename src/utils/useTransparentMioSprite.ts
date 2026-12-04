import { useEffect, useState } from 'react';

export interface SpriteKeyingResult {
  width: number;
  height: number;
  removedBackgroundPixels: number;
  removedIslandCount: number;
  keptMainComponentPixels: number;
}

/**
 * Pure, testable client-side background-keying algorithm:
 * 1. Samples corner pixels to identify exact background dark tone.
 * 2. Edge-connected BFS flood-fill clears outer background (`R < 26 && G < 26 && B < 30`
 *    and within slate-tone distance of the corner background, preserving Mio's darker
 *    #0A080A ink outlines and internal dark hoodie).
 * 3. Runs 4-connected component analysis on remaining opaque pixels, retaining ONLY
 *    Mio's main body silhouette while stripping small detached background doodles.
 * 4. Softens 1px border anti-aliased fringe against background tint for clean compositing.
 */
export function keyOutDarkBackgroundAndStrayIslands(
  data: Uint8ClampedArray,
  width: number,
  height: number
): SpriteKeyingResult {
  const total = width * height;
  if (total === 0 || data.length < total * 4) {
    return {
      width,
      height,
      removedBackgroundPixels: 0,
      removedIslandCount: 0,
      keptMainComponentPixels: 0,
    };
  }

  // Sample outer 4 corners to learn exact background RGB
  const cornerOffsets = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    (height * width - 1) * 4,
  ];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const off of cornerOffsets) {
    sumR += data[off];
    sumG += data[off + 1];
    sumB += data[off + 2];
  }
  const bgR = sumR / 4;
  const bgG = sumG / 4;
  const bgB = sumB / 4;

  const isBackgroundCandidate = (idx: number): boolean => {
    const p = idx * 4;
    const a = data[p + 3];
    if (a === 0) return true;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];

    // Strict dark-background envelope matching prompt threshold + corner similarity
    // Notice: Mio's outer ink linework is slightly darker/neutral black, while the backdrop
    // has slightly higher blue channel & sits near sampled bgR/bgG/bgB.
    if (r >= 26 || g >= 26 || b >= 32) return false;
    const distSq =
      (r - bgR) * (r - bgR) + (g - bgG) * (g - bgG) + (b - bgB) * (b - bgB);
    return distSq <= 150 || (r < 22 && g < 22 && b < 25 && Math.abs(b - bgB) <= 7);
  };

  // Pass 1: Edge-connected BFS flood fill
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (idx: number) => {
    if (isBg[idx]) return;
    if (isBackgroundCandidate(idx)) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x);
    trySeed((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(y * width);
    trySeed(y * width + (width - 1));
  }

  let removedBackgroundPixels = 0;
  while (head < tail) {
    const cur = queue[head++];
    removedBackgroundPixels++;
    const x = cur % width;
    const y = (cur - x) / width;

    if (x > 0) trySeed(cur - 1);
    if (x + 1 < width) trySeed(cur + 1);
    if (y > 0) trySeed(cur - width);
    if (y + 1 < height) trySeed(cur + width);
  }

  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // Pass 2: Connected-component island filter to strip stray detached doodles
  const compId = new Int32Array(total);
  const compSizes: number[] = [0];
  let currentComp = 0;

  for (let i = 0; i < total; i++) {
    if (isBg[i] || data[i * 4 + 3] === 0 || compId[i] !== 0) continue;
    currentComp++;
    compId[i] = currentComp;
    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = i;
    let count = 0;

    while (qHead < qTail) {
      const cur = queue[qHead++];
      count++;
      const x = cur % width;
      const y = (cur - x) / width;

      const neighbors = [
        x > 0 ? cur - 1 : -1,
        x + 1 < width ? cur + 1 : -1,
        y > 0 ? cur - width : -1,
        y + 1 < height ? cur + width : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && !isBg[n] && data[n * 4 + 3] > 0 && compId[n] === 0) {
          compId[n] = currentComp;
          queue[qTail++] = n;
        }
      }
    }
    compSizes.push(count);
  }

  let mainComp = 0;
  let mainSize = 0;
  for (let c = 1; c <= currentComp; c++) {
    if (compSizes[c] > mainSize) {
      mainSize = compSizes[c];
      mainComp = c;
    }
  }

  let removedIslandCount = 0;
  const keepThreshold = Math.max(12, Math.floor(mainSize * 0.08));
  const removeComp = new Uint8Array(currentComp + 1);
  for (let c = 1; c <= currentComp; c++) {
    if (c !== mainComp && compSizes[c] < keepThreshold) {
      removeComp[c] = 1;
      removedIslandCount++;
    }
  }

  if (removedIslandCount > 0) {
    for (let i = 0; i < total; i++) {
      const c = compId[i];
      if (c > 0 && removeComp[c]) {
        data[i * 4 + 3] = 0;
        isBg[i] = 1;
      }
    }
  }

  // Pass 3: Subtle 1px edge fringe decontamination where outline meets keyed backdrop
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const p = i * 4;
      if (data[p + 3] === 0) continue;

      const touchesTransparent =
        data[(i - 1) * 4 + 3] === 0 ||
        data[(i + 1) * 4 + 3] === 0 ||
        data[(i - width) * 4 + 3] === 0 ||
        data[(i + width) * 4 + 3] === 0;

      if (!touchesTransparent) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma < 36) {
        data[p + 3] = Math.round(data[p + 3] * 0.78);
      }
    }
  }

  return {
    width,
    height,
    removedBackgroundPixels,
    removedIslandCount,
    keptMainComponentPixels: mainSize,
  };
}

const spriteCache = new Map<string, string>();

/**
 * React hook that extracts a crisp, transparent-background PNG data URL
 * from the attached Mio Chibi JPEG on client mount (cached in memory).
 */
export function useTransparentMioSprite(src: string): {
  spriteUrl: string | null;
  ready: boolean;
} {
  const [spriteUrl, setSpriteUrl] = useState<string | null>(() => spriteCache.get(src) ?? null);

  useEffect(() => {
    const cached = spriteCache.get(src);
    if (cached) {
      setSpriteUrl(cached);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setSpriteUrl(src);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imgData = ctx.getImageData(0, 0, size, size);
        keyOutDarkBackgroundAndStrayIslands(imgData.data, size, size);
        ctx.putImageData(imgData, 0, 0);
        const extractedUrl = canvas.toDataURL('image/png');
        spriteCache.set(src, extractedUrl);
        if (!cancelled) {
          setSpriteUrl(extractedUrl);
        }
      } catch {
        if (!cancelled) setSpriteUrl(src);
      }
    };
    img.onerror = () => {
      if (!cancelled) setSpriteUrl(src);
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  return {
    spriteUrl,
    ready: spriteUrl !== null,
  };
}
