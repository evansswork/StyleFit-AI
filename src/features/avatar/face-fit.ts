import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import type { Face } from "./portrait";

const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));

// Fit in eye-centred coordinates. MediaPipe depth is relative to image width,
// so all three axes use interocular distance, never absolute millimetres.
export async function fitPortrait(image: HTMLCanvasElement): Promise<Face> {
  const files = await FilesetResolver.forVisionTasks("/face-runtime");
  const detector = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "/face-runtime/face.task", delegate: "CPU" },
    runningMode: "IMAGE", numFaces: 2,
  });
  const faces = (() => {
    try { return detector.detect(image).faceLandmarks; }
    finally { detector.close(); }
  })();
  if (!faces.length) throw new RangeError("Wajah belum terbaca. Coba foto depan yang terang dan lebih dekat.");
  if (faces.length !== 1) throw new RangeError("Pilih foto dengan satu wajah saja.");
  const landmarks = faces[0].map(p => ({ x: p.x*image.width, y: p.y*image.height, z: p.z*image.width }));
  const a = landmarks[468], b = landmarks[473];
  if (!a || !b) throw new RangeError("Mata kurang jelas. Coba foto tanpa kacamata gelap.");
  const distance = Math.hypot(b.x-a.x,b.y-a.y);
  const roll = Math.atan2(b.y-a.y,b.x-a.x);
  const cx = (a.x+b.x)/2, cy = (a.y+b.y)/2;
  if (distance < 40 || Math.abs(roll) > .6 || Math.abs(b.z-a.z) > .35*distance) {
    throw new RangeError("Gunakan foto lebih dekat dengan kedua mata menghadap kamera.");
  }
  const points = landmarks.map(p => ({
    x: ((p.x-cx)*Math.cos(roll)+(p.y-cy)*Math.sin(roll))/distance,
    y: ((p.y-cy)*Math.cos(roll)-(p.x-cx)*Math.sin(roll))/distance,
    z: ((a.z+b.z)/2-p.z)/distance,
  }));
  const chin = points[152].y;
  if (chin < 1 || chin > 2.5 || Math.abs(points[1].x) > .25 ||
    [10,152,234,454].some(i => landmarks[i].x <= 0 || landmarks[i].x >= image.width ||
      landmarks[i].y <= 0 || landmarks[i].y >= image.height)) {
    throw new RangeError("Pastikan dahi, pipi dan dagu terlihat utuh dari depan.");
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 768;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(384,307.2);
  ctx.scale(273/distance,380/(chin*distance));
  ctx.rotate(-roll);
  ctx.drawImage(image,-cx,-cy);

  // Neutral control locations (x,y), expected depth, influence radius.
  // Bridge, tip, nostrils, lips, cheeks, jaw and chin are fitted independently.
  const controls = [
    [168,0,-.05,.08,.28],[1,0,.43,.38,.27],
    [98,-.24,.53,.18,.19],[327,.24,.53,.18,.19],
    [61,-.39,.87,.06,.25],[291,.39,.87,.06,.25],[13,0,.86,.17,.25],
    [234,-1.08,.24,-.68,.49],[454,1.08,.24,-.68,.49],
    [172,-.86,1.03,-.52,.46],[397,.86,1.03,-.52,.46],
    [152,0,1.65,.05,.39],
  ];
  return { canvas, chin, controls: controls.map(([id,x,y,z,r]) => ({
    x,y,r,dx: clamp(points[id].x-x,.15), dy: clamp(points[id].y-y,.14),
    dz: clamp(points[id].z-z,.14),
  })) };
}
