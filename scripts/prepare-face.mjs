import { createHash } from "node:crypto";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
const dir = "public/face-runtime";
await mkdir(dir, { recursive: true });
await cp("node_modules/@mediapipe/tasks-vision/wasm", dir, { recursive: true });

async function prepare(name, model, hash) {
  const file = dir + "/" + name + ".task";
  const valid = data => createHash("sha256").update(data).digest("hex") === hash;
  if (valid(await readFile(file).catch(() => Buffer.alloc(0)))) return;
  const url = "https://storage.googleapis.com/mediapipe-models/" + name + "_landmarker/" + model + "/float16/1/" + model + ".task";
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Error(model + " download failed");
  const data = Buffer.from(await response.arrayBuffer());
  if (!valid(data)) throw Error("Invalid asset for " + model);
  await writeFile(file, data);
}
await prepare("face", "face_landmarker", "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff");
await prepare("pose", "pose_landmarker_lite", "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a");
