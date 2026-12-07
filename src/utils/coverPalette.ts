export interface CoverPalette {
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
  deepBg: string;
  primaryCss: string;
  secondaryCss: string;
}

const paletteCache = new Map<string, CoverPalette>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r)) return [r, g, b];
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r)) return [r, g, b];
  }
  return [225, 45, 57];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
}

function makePalette(
  primary: [number, number, number],
  secondary: [number, number, number]
): CoverPalette {
  const deepR = Math.round(8 + primary[0] * 0.08);
  const deepG = Math.round(8 + primary[1] * 0.08);
  const deepB = Math.round(11 + primary[2] * 0.09);

  return {
    primaryRgb: primary,
    secondaryRgb: secondary,
    deepBg: `rgb(${deepR}, ${deepG}, ${deepB})`,
    primaryCss: `rgb(${primary[0]}, ${primary[1]}, ${primary[2]})`,
    secondaryCss: `rgb(${secondary[0]}, ${secondary[1]}, ${secondary[2]})`,
  };
}

export function fallbackPaletteFromColors(
  accentHex?: string,
  secondaryHex?: string
): CoverPalette {
  const p = hexToRgb(accentHex || '#E12D39');
  const s = secondaryHex ? hexToRgb(secondaryHex) : ([Math.min(255, p[0] + 40), Math.max(30, p[1] - 20), Math.min(255, p[2] + 55)] as [number, number, number]);
  return makePalette(p, s);
}

function loadBitmap(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

function sampleCanvasPalette(img: HTMLImageElement): CoverPalette | null {
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  // 12 hue buckets (30 deg each) + neutral fallback accumulator
  const buckets = Array.from({ length: 12 }, () => ({
    weight: 0,
    r: 0,
    g: 0,
    b: 0,
    hue: 0,
  }));

  let totalWeight = 0;
  let avgR = 0;
  let avgG = 0;
  let avgB = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma < 18 || luma > 240) continue;

    const [h, s, l] = rgbToHsl(r, g, b);
    const lumaWeight = 1 - Math.abs(l - 0.5) * 1.1;
    const w = (0.25 + s * 3.0) * Math.max(0.2, lumaWeight);

    totalWeight += w;
    avgR += r * w;
    avgG += g * w;
    avgB += b * w;

    if (s > 0.14) {
      const idx = Math.floor((h % 360) / 30);
      buckets[idx].weight += w;
      buckets[idx].r += r * w;
      buckets[idx].g += g * w;
      buckets[idx].b += b * w;
      buckets[idx].hue = idx * 30 + 15;
    }
  }

  const ranked = buckets
    .filter((b) => b.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  if (ranked.length === 0) {
    if (totalWeight <= 0) return null;
    const neutral: [number, number, number] = [
      Math.round(avgR / totalWeight),
      Math.round(avgG / totalWeight),
      Math.round(avgB / totalWeight),
    ];
    return makePalette(neutral, [
      Math.min(255, neutral[0] + 28),
      Math.min(255, neutral[1] + 28),
      Math.min(255, neutral[2] + 38),
    ]);
  }

  const best = ranked[0];
  const primary: [number, number, number] = [
    Math.round(best.r / best.weight),
    Math.round(best.g / best.weight),
    Math.round(best.b / best.weight),
  ];

  // Pick a second vibrant color separated in hue (>= 45 deg) or second-strongest bucket
  const secondBucket =
    ranked.find((b) => {
      const diff = Math.abs(b.hue - best.hue);
      const circularDiff = Math.min(diff, 360 - diff);
      return circularDiff >= 45;
    }) || ranked[1];

  const secondary: [number, number, number] = secondBucket
    ? [
        Math.round(secondBucket.r / secondBucket.weight),
        Math.round(secondBucket.g / secondBucket.weight),
        Math.round(secondBucket.b / secondBucket.weight),
      ]
    : [
        Math.min(255, Math.round(primary[0] * 0.75 + 45)),
        Math.min(255, Math.round(primary[1] * 0.75 + 35)),
        Math.min(255, Math.round(primary[2] * 0.75 + 65)),
      ];

  return makePalette(primary, secondary);
}

export async function extractCoverPalette(
  artworkUrl?: string,
  accentHex?: string,
  secondaryHex?: string
): Promise<CoverPalette> {
  if (!artworkUrl) {
    return fallbackPaletteFromColors(accentHex, secondaryHex);
  }

  const cached = paletteCache.get(artworkUrl);
  if (cached) return cached;

  const trySources = [artworkUrl];
  if (artworkUrl.startsWith('http')) {
    trySources.push(`/api/img?url=${encodeURIComponent(artworkUrl)}`);
  }

  for (const src of trySources) {
    try {
      const img = await loadBitmap(src);
      const sampled = sampleCanvasPalette(img);
      if (sampled) {
        paletteCache.set(artworkUrl, sampled);
        return sampled;
      }
    } catch {
      // Try next CORS-safe source
    }
  }

  return fallbackPaletteFromColors(accentHex, secondaryHex);
}
