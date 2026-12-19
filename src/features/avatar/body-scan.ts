import { FilesetResolver, PoseLandmarker, type PoseLandmarkerResult } from "@mediapipe/tasks-vision";
import type { Proportions } from "./measurements";

function estimate(result: PoseLandmarkerResult, aspect: number): Proportions {
  const mask = result.segmentationMasks?.[0];
  if (result.landmarks.length !== 1 || !mask) {
    throw new RangeError("Gunakan foto satu orang berdiri dari kepala hingga kaki.");
  }
  const p = result.landmarks[0];
  const required = [0,11,12,13,14,15,16,23,24,25,26,27,28,31,32];
  if (required.some(i => !p[i] || !(p[i].visibility > .55 && p[i].x > .01 && p[i].x < .99 &&
      p[i].y > .01 && p[i].y < .99 && Number.isFinite(p[i].z)))) {
    throw new RangeError("Pastikan tangan, lutut dan kedua kaki terlihat jelas.");
  }
  const center = (i: number) => ({
    x: (p[i].x+p[i+1].x)/2, y: (p[i].y+p[i+1].y)/2,
  });
  const shoulders = center(11), hips = center(23), knees = center(25), ankles = center(27);
  const torso = hips.y-shoulders.y;
  const span = Math.abs(p[11].x-p[12].x)*aspect;
  if (torso < .14 || knees.y-hips.y < torso*.42 || ankles.y-knees.y < torso*.42 ||
      Math.abs(shoulders.x-hips.x)*aspect > .16*torso ||
      [11,23].some(i => Math.abs(p[i].y-p[i+1].y) > torso*.12 ||
        Math.abs(p[i].z-p[i+1].z)*aspect > .35*span)) {
    throw new RangeError("Berdiri tegak menghadap kamera, dengan bahu sejajar dan kaki lurus.");
  }

  const { width, height } = mask;
  const pixels = mask.getAsFloat32Array();
  // Count foreground on each row to ignore isolated pixels above the head.
  function occupied(y: number) {
    let n = 0;
    for (let x=0; x<width; x++) if (pixels[y*width+x] > .55 && ++n >= 3) return true;
    return false;
  }
  let top = 0, bottom = height-1;
  while (top < bottom && !occupied(top)) top++;
  while (bottom > top && !occupied(bottom)) bottom--;
  const stature = (bottom-top+1)/height;
  if (top < 2 || bottom >= height-2 || stature < .52 || top/height >= p[0].y ||
      bottom/height < ankles.y || span/stature < .13 || span/stature > .33) {
    throw new RangeError("Isi sebagian besar foto dengan tubuh. Sisakan ruang di atas kepala dan bawah kaki.");
  }
  // Follow only the connected foreground run through the torso centre.
  function section(t: number) {
    const samples: number[] = [];
    for (let i=-4; i<=4; i++) {
      const f = t+i*.014;
      const row = Math.floor((shoulders.y+torso*f)*height)*width;
      const x = Math.floor((shoulders.x+(hips.x-shoulders.x)*f)*width);
      if (!(pixels[row+x] > .55)) continue;
      let a=x, b=x;
      while (a>0 && pixels[row+a-1] > .5) a--;
      while (b<width-1 && pixels[row+b+1] > .5) b++;
      if (a === 0 || b === width-1 || Math.abs(a+b-2*x) > .32*(b-a)) continue;
      samples.push((b-a+1)/width*aspect/stature);
    }
    if (samples.length < 5) throw new RangeError("Siluet kurang jelas. Gunakan latar kontras dan pakaian pas badan.");
    return samples.sort((a,b) => a-b)[Math.floor(samples.length/2)];
  }
  const waist = section(.68), hip = section(.98);
  if (waist < .1 || waist > .29 || hip < .12 || hip > .31 || waist > 1.24*hip ||
      [15,16].some(i => Math.abs(p[i].x-hips.x)*aspect < hip*stature*.55)) {
    throw new RangeError("Renggangkan kedua lengan dari pinggang dan hindari pakaian longgar.");
  }
  // Template ratios are visual priors, not circumference measurements.
  const percent = (ratio: number) => Math.round(Math.max(-18,Math.min(18,(ratio-1)*100)));
  return { shoulders: percent(span/stature/.215), waist: percent(waist/.174),
    hips: percent(hip/.205), legs: Math.round(Math.max(-5,Math.min(5,((bottom/height-hips.y)/stature-.53)*100))) };
}

export async function scanBody(file: File, signal: AbortSignal) {
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width*bitmap.height > 32000000 || bitmap.height < 480) {
      throw new RangeError("Gunakan foto setinggi minimal 480 piksel dan maksimal 32 MP.");
    }
    const canvas = document.createElement("canvas");
    const factor = Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
    canvas.width = Math.round(bitmap.width*factor);
    canvas.height = Math.round(bitmap.height*factor);
    canvas.getContext("2d")!.drawImage(bitmap,0,0,canvas.width,canvas.height);
    signal.throwIfAborted();
    const files = await FilesetResolver.forVisionTasks("/face-runtime");
    signal.throwIfAborted();
    const detector = await PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/face-runtime/pose.task", delegate: "CPU" },
      runningMode: "IMAGE", numPoses: 2, outputSegmentationMasks: true,
    });
    try {
      signal.throwIfAborted();
      const result = detector.detect(canvas);
      try { return estimate(result,canvas.width/canvas.height); }
      finally { result.close(); }
    } finally { detector.close(); }
  } finally { bitmap.close(); }
}
