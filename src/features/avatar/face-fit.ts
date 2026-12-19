import { portraitSurface } from "./portrait-surface";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import type { Face } from "./portrait";

const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));

// Neutral control locations (x,y), expected depth, influence radius.
// Bridge, tip, nostrils, lips, cheeks, jaw and chin are fitted independently.
const controls = [
  [168,0,-.05,.08,.28],[1,0,.43,.38,.27],
  [98,-.24,.53,.18,.19],[327,.24,.53,.18,.19],
  [61,-.39,.87,.06,.25],[291,.39,.87,.06,.25],[13,0,.86,.17,.25],
  [234,-1.08,.24,-.68,.49],[454,1.08,.24,-.68,.49],
  [172,-.86,1.03,-.52,.46],[397,.86,1.03,-.52,.46],
  [152,0,1.65,.05,.39],
  [6,0,.15,.20,.21],[2,0,.59,.21,.17],[17,0,1.02,.13,.19],
  [199,0,1.28,.02,.23],
];

// Fit in eye-centred coordinates. MediaPipe depth is relative to image width,
// so all three axes use interocular distance, never absolute millimetres.
async function detect(image: HTMLCanvasElement) {
  const files = await FilesetResolver.forVisionTasks("/face-runtime");
  const detector = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "/face-runtime/face.task", delegate: "CPU" },
    runningMode: "IMAGE", numFaces: 2,
  });
  const faces = (() => {
    try { return detector.detect(image).faceLandmarks; }
    finally { detector.close(); }
  })();
  if (!faces.length) throw new RangeError("Wajah belum terbaca. Coba lebih dekat dengan kedua mata terlihat.");
  if (faces.length !== 1) throw new RangeError("Pilih foto dengan satu wajah saja.");
  const landmarks = faces[0].map(p => ({ x: p.x*image.width, y: p.y*image.height, z: p.z*image.width }));
  const a = landmarks[468], b = landmarks[473];
  if (!a || !b) throw new RangeError("Mata kurang jelas. Coba foto tanpa kacamata gelap.");
  if ([10,152,1,33,263].some(i => landmarks[i].x <= 0 || landmarks[i].x >= image.width ||
      landmarks[i].y <= 0 || landmarks[i].y >= image.height)) {
    throw new RangeError("Pastikan dahi, mata, hidung dan dagu terlihat utuh.");
  }
  return landmarks;
}

export async function fitPortrait(image: HTMLCanvasElement): Promise<Face> {
  const landmarks = await detect(image);
  const a = landmarks[468], b = landmarks[473];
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

  return { canvas, chin, ...portraitSurface(canvas, points, chin), controls: controls.map(([id,x,y,z,r]) => ({
    id,x,y,r,dx: clamp(points[id].x-x,.15), dy: clamp(points[id].y-y,.14),
    dz: clamp(points[id].z-z,.14),
  })) };
}

// Undo roll, then yaw around the eye midpoint. In a three-quarter view
// horizontal image displacement contributes directly to sagittal depth.
export async function fitProfile(image: HTMLCanvasElement, face: Face): Promise<Face> {
  const landmarks = await detect(image);
  const a = landmarks[468], b = landmarks[473];
  const left = landmarks[33], right = landmarks[263];
  const roll = Math.atan2(right.y-left.y, right.x-left.x);
  const yaw = Math.atan2(right.z-left.z, Math.hypot(right.x-left.x,right.y-left.y));
  const scale = Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
  if (![scale,roll,yaw].every(Number.isFinite) || scale < 40 || Math.abs(roll) > .38 || Math.abs(yaw) < .46 || Math.abs(yaw) > 1.12) {
    throw new RangeError("Putar wajah sekitar 45° ke kiri atau kanan. Jaga kepala tegak dan kedua mata terlihat.");
  }
  const profile = landmarks.map(p => {
    const x = p.x-(a.x+b.x)/2, y = p.y-(a.y+b.y)/2;
    const horizontal = x*Math.cos(roll)+y*Math.sin(roll);
    const forward = (a.z+b.z)/2-p.z;
    return {
      y: (y*Math.cos(roll)-x*Math.sin(roll))/scale,
      z: (horizontal*Math.sin(yaw)+forward*Math.cos(yaw))/scale,
    };
  });
  if (Math.abs(profile[152].y-face.chin) > .3 ||
      Math.abs(profile[1].y-profile[152].y*.26) > .24) {
    throw new RangeError("Samakan tinggi kamera dengan mata dan gunakan ekspresi yang sama.");
  }
  // Average paired features to reduce bias from the partially hidden side.
  const depths = new Map<number, number>();
  for (const [id,x,y,neutral] of controls) {
    const partner = controls.find(c => c[1] === -x && c[2] === y)?.[0] ?? id;
    const depth = (profile[id].z+profile[partner].z)/2-neutral;
    if (!Number.isFinite(depth)) throw new RangeError("Profil kurang jelas. Coba foto lain.");
    depths.set(id, clamp(depth,.17));
    depths.set(partner, clamp(depth,.17));
  }
  const weight = .45 + .3*Math.abs(Math.sin(yaw));
  return { ...face, profile: face.controls.map(c => {
    const depth = depths.get(c.id);
    return depth === undefined ? c : { ...c, dz: c.dz + weight*(depth-c.dz) };
  }) };
}
