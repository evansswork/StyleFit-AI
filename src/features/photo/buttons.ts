export type Fastener = { x: number; y: number; radius: number; color: string };

// Look for a repeated row of small contrasting discs on the front placket.
// Measure in crop coordinates. Do not treat a solitary logo as a button.
export function findButtons(pixels: Uint8ClampedArray, stride: number,
  box: { left: number; top: number; width: number; height: number; segmented: boolean }) {
  const { left, top, width, height } = box;
  if (!box.segmented || height < 180 || width < 100) return [];
  const index = (x: number, y: number) => ((top + y) * stride + left + x) * 4;
  const light = (i: number) => (pixels[i] + 2 * pixels[i + 1] + pixels[i + 2]) / 4;
  const candidates: (Fastener & { score: number })[] = [];
  const offsets = [[1,0], [1,1], [0,1], [-1,1], [-1,0], [-1,-1], [0,-1], [1,-1]];
  for (let y = Math.round(height * .24); y < height * .92; y++) {
    for (let x = Math.round(width * .46); x <= width * .54; x++) {
      const i = index(x, y);
      if (pixels[i + 3] < 180) continue;
      const center = light(i);
      for (let r = Math.max(2, Math.round(height * .006)); r <= height * .016; r++) {
        let score = 0, sign = 0;
        for (const [dx, dy] of offsets) {
          const inner = Math.max(1, Math.floor(r * .55)), outer = Math.ceil(r * 1.35);
          const outside = index(x + dx * outer, y + dy * outer);
          const difference = center - light(outside);
          const deviation = Math.abs(center - light(index(x + dx * inner, y + dy * inner)));
          if (pixels[outside + 3] < 180 || Math.abs(difference) < 38 || deviation > 30 ||
            (sign && Math.sign(difference) !== sign)) { score = 0; break; }
          sign = Math.sign(difference);
          score += Math.abs(difference) - deviation;
        }
        if (score < 320) continue;
        const color = "#" + [0, 1, 2].map(k => pixels[i + k].toString(16).padStart(2, "0")).join("");
        const item = { x: x / width, y: y / height, radius: .8 * r / height, color, score };
        const last = candidates.at(-1);
        if (!last || item.y - last.y > .055) candidates.push(item);
        else if (score > last.score || (score === last.score && item.radius > last.radius)) candidates[candidates.length - 1] = item;
      }
    }
  }
  const aligned = candidates.filter(a => candidates.filter(b => Math.abs(a.x - b.x) < .018).length >= 3);
  return aligned.length >= 3 && aligned.length <= 8 ? aligned : [];
}
