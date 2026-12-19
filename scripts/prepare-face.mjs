import { createHash } from "node:crypto";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
const dir = "public/face-runtime";
const file = dir + "/face.task";
const url = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const valid = data => createHash("sha256").update(data).digest("hex") ===
  "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff";
await mkdir(dir, { recursive: true });
await cp("node_modules/@mediapipe/tasks-vision/wasm", dir, { recursive: true });
if (!valid(await readFile(file).catch(() => Buffer.alloc(0)))) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Error("Face Landmarker download failed");
  const data = Buffer.from(await response.arrayBuffer());
  if (!valid(data)) throw Error("Invalid Face Landmarker asset");
  await writeFile(file, data);
}
