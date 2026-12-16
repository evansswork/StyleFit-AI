// Ratios in the isolated crop. Keep only compact measurements, never pixel data.
export type Contour = {
  collar: number; shoulder: number; shortEnd: number; waist: number; hem: number; sleeve: number; sleeveEnd: number;
  curve: number; // centre drop relative to the edges
  leg: number; // lower leg width relative to thigh
  legCenter: number;
  body: number;
  // Visible left/right silhouette bounds at each percent of crop height.
  rows: [number, number][];
};

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
function median(samples: number[], fallback: number) {
  if (samples.length < 3) return fallback;
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)];
}

export function measureContour(data: Uint8ClampedArray, stride: number,
  box: { left: number; top: number; width: number; height: number; segmented: boolean }) {
  if (!box.segmented) return;
  const { left, top, width, height } = box;
  const covered = (x: number, y: number) => data[4 * ((top + y) * stride + left + x) + 3] >= 128;
  const chest: number[] = [], waist: number[] = [], hem: number[] = [], sleeves: number[] = [];
  const thighs: number[] = [], ankles: number[] = [], centers: number[] = [];
  const rows: [number, number][] = [];
  let sleeveEnd = 0;
  for (let step = 0; step <= 100; step++) {
    const y = Math.round((height - 1) * step / 100);
    const spans: { a: number; b: number; size: number }[] = [];
    for (let x = 0; x < width;) {
      if (!covered(x, y)) { x++; continue; }
      const start = x;
      while (x < width && covered(x, y)) x++;
      if (x - start >= width * .045) spans.push({ a: start / width, b: x / width, size: (x - start) / width });
    }
    rows.push(spans.length ? [spans[0].a, spans[spans.length - 1].b] : [0, 1]);
    if (step < 16 || step > 96) continue;
    const middle = spans.find(s => s.a < .5 && s.b > .5 && s.size > .32);
    if (middle) {
      if (step >= 37 && step <= 50) chest.push(middle.size);
      if (step >= 55 && step <= 69) waist.push(middle.size);
      if (step >= 83 && step <= 94) hem.push(middle.size);
      if (spans.length === 3 && spans[1] === middle) {
        sleeves.push((spans[0].size + spans[2].size) / (2 * middle.size));
        sleeveEnd = step / 100;
      }
    } else if (spans.length === 2 && spans[0].b <= .5 && spans[1].a >= .5) {
      const size = (spans[0].size + spans[1].size) / 2;
      if (step >= 34 && step <= 55) thighs.push(size);
      if (step >= 80 && step <= 93) {
        ankles.push(size);
        centers.push((spans[1].a + spans[1].b - spans[0].a - spans[0].b) / 4);
      }
    }
  }
  const body = median(chest, median(waist, .65));
  const lower = median(hem, body);
  const drops: number[] = [], edges: number[] = [];
  for (let step = -8; step <= 8; step++) {
    const x = Math.floor(width * (.5 + step * lower * .05));
    let y = height - 1;
    while (y > height * .8 && !covered(x, y)) y--;
    if (y <= height * .8) continue;
    if (Math.abs(step) <= 2) drops.push(y / height);
    if (Math.abs(step) >= 6) edges.push(y / height);
  }
  // A short sleeve is usually joined to the chest in a flat lay. Detect
  // where the outside outline contracts back to the torso on both sides.
  let shortEnd = 0;
  const shoulder: number[] = [];
  for (let row = 12; row < 47; row++) {
    const [left, right] = rows[row];
    const span = right - left;
    if (row <= 22) shoulder.push(span);
    if (left < .5 - body * .56 && right > .5 + body * .56) shortEnd = row / 100;
  }
  // A raised neck has a narrow centred run above both shoulders. Reject
  // isolated specks, hangers and shapes without a visible shoulder transition.
  let stand = 0;
  for (const [a, b] of rows.slice(0, 14)) {
    const relative = (b - a) / body;
    if (relative < .19 || relative > .54 || Math.abs(a + b - 1) > .12) break;
    stand++;
  }
  const collar = stand >= 4 && rows.slice(stand, stand + 7).some(([a, b]) => b - a >= body * .82)
    ? Math.min(100, (stand - 2) * 10) : 0;
  const thigh = median(thighs, .4);
  return {
    rows, body, collar, shoulder: median(shoulder, body) / body, shortEnd, waist: clamp(median(waist, body) / body, .75, 1.25),
    hem: clamp(lower / body, .72, 1.45),
    curve: clamp(median(drops, .98) - median(edges, .98), -.06, .06),
    sleeve: median(sleeves, .31), sleeveEnd: sleeves.length >= 6 ? sleeveEnd : 0,
    leg: clamp(median(ankles, thigh * .8) / thigh, .45, 1.4),
    legCenter: median(centers, .25),
  };
}
