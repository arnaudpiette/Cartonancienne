import sharp from 'sharp';

/** Encre bleue des pictos (même teinte que les dessins détourés du dépôt). */
export const PICTO_INK = { r: 8, g: 34, b: 70 };

const MAX_INPUT_PIXELS = 60_000_000;
const ACCEPTED = new Set(['jpeg', 'png', 'webp', 'tiff', 'heif', 'avif']);

export interface ProcessedImage { buffer: Buffer; width: number; height: number }

async function checked(input: Buffer) {
  const image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' });
  const meta = await image.metadata();
  if (!meta.format || !ACCEPTED.has(meta.format) || !meta.width || !meta.height) throw new Error('unsupported');
  return image;
}

/** Photo ou illustration : orientation corrigée, 2000 px max, WebP. */
export async function processPhoto(input: Buffer): Promise<ProcessedImage> {
  const image = await checked(input);
  const { data, info } = await image.rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height };
}

/**
 * Picto : le papier devient transparent et le trait prend l’encre bleue du site.
 * Le contraste est étiré pour que le blanc du papier disparaisse et que les
 * demi-teintes du crayon restent visibles.
 */
export async function processPicto(input: Buffer): Promise<ProcessedImage> {
  const image = await checked(input);
  const { data, info } = await image
    .rotate()
    .flatten({ background: '#ffffff' })
    .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
    .toColourspace('b-w')
    .normalise({ lower: 1, upper: 97 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = info.width * info.height;
  const rgba = Buffer.alloc(pixels * 4);
  const lo = 16;
  for (let i = 0; i < pixels; i += 1) {
    const ink = 255 - data[i * info.channels];
    const alpha = ink <= lo ? 0 : Math.min(255, Math.round(((ink - lo) / (255 - lo)) ** 0.85 * 255));
    rgba[i * 4] = PICTO_INK.r;
    rgba[i * 4 + 1] = PICTO_INK.g;
    rgba[i * 4 + 2] = PICTO_INK.b;
    rgba[i * 4 + 3] = alpha;
  }
  let picto = sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } });
  const trimmed = await picto.clone().trim({ threshold: 2 }).png().toBuffer({ resolveWithObject: true }).catch(() => null);
  if (trimmed && trimmed.info.width > 8 && trimmed.info.height > 8) picto = sharp(trimmed.data);
  const { data: webp, info: out } = await picto.webp({ quality: 90, alphaQuality: 95 }).toBuffer({ resolveWithObject: true });
  return { buffer: webp, width: out.width, height: out.height };
}
