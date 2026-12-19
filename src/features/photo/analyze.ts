import { findButtons, type Fastener } from "./buttons";
import { measureContour, type Contour } from "./contour";
import type { Fabric } from "../avatar/drape";

export const cuts = {
  Tee: "Kaus", Shirt: "Kemeja", Outer: "Jaket", Chinos: "Celana", Denim: "Jeans",
} as const;
export type Cut = keyof typeof cuts;
export const slotFor = (cut: Cut) => cut === "Outer" ? "outer" : cut === "Denim" || cut === "Chinos" ? "bottom" : "top";
export const fileTypes = "image/png,image/jpeg,image/webp";
export type ClothImage = {
  canvas: HTMLCanvasElement; buttons?: Fastener[]; contour?: Contour; color: string; torso: number; cut: Cut; segmented: boolean;
};
export type Crop = { x: number; y: number; scale: number };
export const naturalCrop = () => ({ x: 0, y: 0, scale: 100 });
export type PhotoFit = {
  flatWidth?: number; totalLength?: number; textile?: import("../avatar/garment-size").Textile;
  id: string; front: ClothImage; back?: ClothImage; cut: Cut;
  side: "front" | "back";
  plain?: boolean; buttons: boolean; collar: number; collarColor: string; fabric: Fabric; folds: number; shoulder: number; waist: number; flare: number; sleeve: number; cuff: number; curve: number;
  frontCrop: Crop; backCrop: Crop; length: number; width: number;
};

export function defaultFit(front: ClothImage, cut = front.cut): PhotoFit {
  const aspect = front.canvas.height / (front.torso * front.canvas.width);
  const bottom = slotFor(cut) === "bottom";
  const contour = front.contour;
  const bounded = (x: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, x)));
  const ratio = aspect / (bottom ? 2.35 : 1.3);
  return {
    id: crypto.randomUUID(), front, cut, side: "front", frontCrop: naturalCrop(), backCrop: naturalCrop(),
    fabric: cut === "Outer" || cut === "Denim" ? "firm" : "regular", folds: 100, buttons: !!front.buttons?.length,
    collar: cut === "Tee" ? contour?.collar ?? 0 : 0, collarColor: front.color,
    shoulder: bounded(100 + ((contour?.shoulder ?? 1.35) - 1.35) * 22, 100, 109),
    waist: bounded(100 + ((contour?.waist ?? 1) - 1) * 50, 96, 112),
    flare: bottom ? bounded(100 + ((contour?.leg ?? .8) - .8) * 70, 92, 140)
      : bounded(100 + ((contour?.hem ?? 1) - 1) * 46, 96, 118),
    curve: bounded((contour?.curve ?? 0) * 100, -6, 6),
    sleeve: bounded(100 + ((contour?.sleeve ?? .31) - .31) * 110, 100, 125),
    cuff: cut === "Tee" ? bounded(100 + ((contour?.shortEnd || .36) - .36) * 180, 96, 132)
      : !contour?.sleeveEnd ? 100 : bounded(100 + (contour.sleeveEnd - .92) * 35, 97, 104),
    width: front.segmented ? Math.round(100 + Math.min(12, Math.max(0, (1 - ratio) * 40))) : 100,
    length: !front.segmented || bottom ? 100 : Math.round(Math.max(96, Math.min(110, 100 + (ratio - 1) * 30))),
  };
}

// Only discard background connected to a border. A white print inside a dark
// shirt must survive even when it has the same color as the wall.
export function isolate(rgba: Uint8ClampedArray, w: number, h: number) {
  const total = w * h;
  const queue = new Int32Array(total);
  const mask = new Uint8Array(total);
  const bin = (i: number) => (rgba[i] >> 4) * 256 + (rgba[i + 1] >> 4) * 16 + (rgba[i + 2] >> 4);
  const bins = new Int32Array(4097);
  let border = 0;
  let background = 0;
  const sample = (n: number) => {
    const i = n * 4;
    const value = rgba[i + 3] < 24 ? 4096 : bin(i);
    border++;
    if (++bins[value] > bins[background]) background = value;
  };
  for (let x = 0; x < w; x++) { sample(x); sample(total - w + x); }
  for (let y = 1; y < h - 1; y++) { sample(y * w); sample(y * w + w - 1); }
  const transparent = background === 4096;
  const r = (background >> 8) * 16 + 8, g = ((background >> 4) & 15) * 16 + 8, b = (background & 15) * 16 + 8;
  let tail = 0;
  const visit = (n: number) => {
    if (mask[n]) return;
    const i = n * 4;
    const distance = Math.max(Math.abs(rgba[i] - r), Math.abs(rgba[i + 1] - g), Math.abs(rgba[i + 2] - b));
    if (rgba[i + 3] < 24 || (!transparent && distance <= 24)) {
      mask[n] = 1;
      queue[tail++] = n;
    }
  };
  for (let x = 0; x < w; x++) { visit(x); visit(total - w + x); }
  for (let y = 1; y < h - 1; y++) { visit(y * w); visit(y * w + w - 1); }
  for (let head = 0; head < tail; head++) {
    const n = queue[head];
    if (n % w > 0) visit(n - 1);
    if (n % w < w - 1) visit(n + 1);
    if (n >= w) visit(n - w);
    if (n + w < total) visit(n + w);
  }
  const segmented = bins[background] / border > 0.22 && tail > total * 0.025 && tail < total * 0.96;
  if (!segmented) mask.fill(0);
  const cols = new Int32Array(w), rows = new Int32Array(h);
  bins.fill(0);
  let dominant = 0;
  for (let n = 0; n < total; n++) {
    const i = n * 4;
    if (mask[n] || rgba[i + 3] < 24) { rgba[i + 3] = 0; continue; }
    cols[n % w]++;
    rows[Math.floor(n / w)]++;
    const value = bin(i);
    if (++bins[value] > bins[dominant]) dominant = value;
  }
  if (!bins[dominant]) throw new Error("Tidak ada pakaian yang terlihat. Gunakan foto tampak depan.");
  let red = 0, green = 0, blue = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3] || bin(i) !== dominant) continue;
    red += rgba[i]; green += rgba[i + 1]; blue += rgba[i + 2];
  }
  const color = "#" + [red, green, blue].map(v => Math.round(v / bins[dominant]).toString(16).padStart(2, "0")).join("");
  const bounds = (counts: Int32Array, threshold: number) => {
    let a = 0, b = counts.length - 1;
    while (a < b && counts[a] < threshold) a++;
    while (b > a && counts[b] < threshold) b--;
    return [a, b - a + 1];
  };
  const [left, width] = bounds(cols, h * 0.025), [top, height] = bounds(rows, w * 0.025);
  if (width < 16 || height < 16) throw new Error("Pakaian terlalu kecil. Coba foto lebih dekat.");
  let torso = 0, gap = 0, sleeves = 0;
  for (let step = 0; step < 20; step++) {
    const y = top + Math.floor((0.48 + step * 0.021) * height);
    const center = y * w + left + Math.floor(width / 2);
    let half = 0;
    while (half < width / 2 && rgba[(center + half) * 4 + 3] && rgba[(center - half) * 4 + 3]) half++;
    if (half === 0) gap++;
    torso += 2 * half / width;
    if (rows[y] - 2 * half > width * 0.14) sleeves++;
  }
  const bottom = gap > 8 && height > width * 1.15 || height > width * 1.85;
  // A wide silhouette with hanging sleeves is a better starting point for
  // a jacket. Open fronts and unusual poses still need manual confirmation.
  const cut: Cut = bottom ? (blue > red * 1.25 ? "Denim" : "Chinos")
    : sleeves <= 5 ? "Tee" : height < width * 1.07 ? "Outer" : "Shirt";
  return { left, top, width, height, torso: bottom ? 1 : Math.min(1, Math.max(0.48, torso / 20)), color, cut, segmented };
}

export async function readCloth(file: File): Promise<ClothImage> {
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error("Pilih foto dengan ukuran maksimal 10 MB.");
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...head);
  if (!(signature.startsWith("\x89PNG\r\n\x1a\n") || signature.startsWith("\xff\xd8\xff")
    || (signature.startsWith("RIFF") && signature.slice(8) === "WEBP"))) {
    throw new Error("Gunakan foto JPG, PNG, atau WebP.");
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("Foto tidak bisa dibaca. Pilih foto lain.");
  try {
    if (bitmap.width * bitmap.height > 32000000 || Math.min(bitmap.width, bitmap.height) < 64) {
      throw new Error("Gunakan foto minimal 64 piksel per sisi, maksimal 32 megapiksel.");
    }
    const canvas = document.createElement("canvas");
    const factor = Math.min(1, 896 / Math.max(bitmap.width, bitmap.height));
    const width = canvas.width = Math.round(bitmap.width * factor);
    const height = canvas.height = Math.round(bitmap.height * factor);
    if (Math.min(width, height) < 16) throw new Error("Pilih foto satu pakaian dengan bingkai lebih dekat.");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Foto tidak bisa diproses di perangkat ini.");
    ctx.drawImage(bitmap, 0, 0, width, height);
    const image = ctx.getImageData(0, 0, width, height);
    const result = isolate(image.data, width, height);
    const contour = measureContour(image.data, width, result);
    const buttons = findButtons(image.data, width, result);
    canvas.width = result.width;
    canvas.height = result.height;
    ctx.putImageData(image, -result.left, -result.top);
    return { canvas, contour, buttons, color: result.color, cut: result.cut, torso: result.torso, segmented: result.segmented };
  } finally {
    bitmap.close();
  }
}
