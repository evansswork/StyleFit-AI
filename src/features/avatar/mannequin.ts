import { garmentSize } from "./garment-size";
import { gravityMesh } from "./settle";
import { placket } from "./buttons";
import { chestEase, neckband, tuckNeck } from "./collar";
import { drape } from "./drape";
import { Float32BufferAttribute, LatheGeometry, Mesh, MeshStandardMaterial, Vector2, type Group } from "three";
import type { PhotoFit } from "../photo/analyze";
import { shapeInfluence, type Proportions } from "./measurements";

// Smooth elliptical sections fitted to the collar of the studio mannequin.
// Each section describes height, half-width, front and back in millimetres.
function bust(material: MeshStandardMaterial) {
  const rings = [
    [1418, 0, 42, 42], [1420, 79, 99, -48], [1455, 70, 92, -40],
    [1490, 57, 87, -29], [1525, 53, 95, -23], [1542, 52, 96, -22],
    [1548, 52, 112, -22], [1554, 54, 135, -22], [1565, 58, 145, -23],
    [1586, 65, 149, -27], [1615, 73, 149, -39], [1645, 79, 147, -53],
    [1676, 81, 140, -60], [1702, 79, 135, -60], [1725, 72, 127, -54],
    [1745, 63, 113, -44], [1761, 50, 94, -30], [1772, 32, 72, -10],
    [1778, 16, 51, 11], [1780, 0, 31, 31],
  ];
  const segments = 64;
  const geometry = new LatheGeometry(rings.map(([y, r]) => new Vector2(r / 1000, y / 1000)), segments);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const [, , front, back] = rings[i % rings.length];
    const theta = Math.floor(i / rings.length) * 2 * Math.PI / segments;
    position.setZ(i, (front + back + Math.cos(theta) * (front - back)) / 2000);
  }
  geometry.computeVertexNormals();
  const head = new Mesh(geometry, material);
  head.position.x = -0.017;
  return head;
}

// Work in the GLB's shared standing pose. Every layer gets the same displacement
// at the same point, including parts hidden until the next outfit change.
export function prepareMannequin(subject: Group) {
  const porcelain = new MeshStandardMaterial({ color: 0xeeeef0, roughness: 0.46 });
  const skins: Array<{ mesh: Mesh; original: Mesh["material"] }> = [];
  let scan: Proportions | undefined;
  let stature = 1;
  let changed = false;
  const deformers: Array<(amount: number, fits: Map<string, PhotoFit>) => void> = [];
  for (const part of subject.children) {
    const mesh = part.getObjectByProperty("isMesh", true);
    if (!(mesh instanceof Mesh)) continue;
    // The source sneakers include tall socks. Tuck only the shafts inside both
    // trouser hems, leaving the soles and the separately loaded scan intact.
    if (part.name === "Trainers") {
      const points = mesh.geometry.getAttribute("position");
      for (let i = 0; i < points.count; i++) {
        const y = points.getY(i) * mesh.scale.y + mesh.position.y;
        if (y <= 0.068) continue;
        const x = points.getX(i) * mesh.scale.x + mesh.position.x;
        const z = points.getZ(i) * mesh.scale.z + mesh.position.z;
        const tuck = Math.min(1, (y - 0.068) / 0.034);
        const centerZ = x < 0 ? -0.075 : -0.094;
        points.setZ(i, (z + (centerZ - z) * tuck * 0.58 - mesh.position.z) / mesh.scale.z);
      }
    }
    if (/^(Skin|Arms)/.test(part.name)) skins.push({ mesh, original: mesh.material });
    if (part.name === "Portrait") {
      const points = mesh.geometry.getAttribute("position");
      const { scale, position } = mesh;
      for (let i = 0; i < points.count; i++) {
        const y = points.getY(i) * scale.y + position.y;
        if (y >= 1.544) continue;
        const [x, z] = tuckNeck(points.getX(i) * scale.x + position.x, y, points.getZ(i) * scale.z + position.z);
        points.setX(i, (x - position.x) / scale.x);
        points.setZ(i, (z - position.z) / scale.z);
      }
      continue;
    }
    if (/^(Shoes|Trainers)/.test(part.name)) continue;
    const source = mesh.geometry.getAttribute("position");
    const base = new Float32Array(source.count * 3);
    const rest = new Float32Array(base.length);
    const delta = new Float32Array(base.length);
    // Source positions are quantized with an axis-aligned scale and translation.
    const { scale, position } = mesh;
    for (let i = 0; i < source.count; i++) {
      const x = source.getX(i), y = source.getY(i), z = source.getZ(i);
      const height = y * scale.y + position.y;
      const depth = z * scale.z + position.z;
      const influence = shapeInfluence(height);
      const offset = part.name.startsWith("Tee") ? chestEase(x * scale.x + position.x, height, depth) : 0;
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z + offset / scale.z;
      rest[i * 3] = x * scale.x + position.x;
      rest[i * 3 + 1] = height;
      rest[i * 3 + 2] = depth + offset;
      // Keep hand width and forearm depth closer to the source anatomy.
      // The same field moves sleeve and skin so the cuff stays attached.
      const arm = Math.min(1, Math.max(0, (Math.abs(rest[i * 3] + .017) - .19) / .055))
        * Math.min(1, Math.max(0, (height - .66) / .17)) * Math.min(1, Math.max(0, (1.45 - height) / .24));
      const axis = Math.sign(rest[i * 3] + .017) * .263 - .017;
      delta[i * 3] = (rest[i * 3] - .65 * arm * (rest[i * 3] - axis)) * influence / scale.x;
      delta[i * 3 + 2] = (rest[i * 3 + 2] - .65 * arm * (rest[i * 3 + 2] - .054)) * influence * 1.2 / scale.z;
    }
    const target = new Float32BufferAttribute(base, 3);
    mesh.geometry.setAttribute("position", target);
    mesh.geometry.setAttribute("clothRest", new Float32BufferAttribute(base, 3));
    const normals = mesh.geometry.getAttribute("normal");
    let settle: ReturnType<typeof gravityMesh> | undefined;
    let fitted: Float32Array | undefined;
    let offsets: Float32Array | undefined;
    let recalculated = false;
    let previousShape = "";
    let previousBody = NaN;
    deformers.push((amount, fits) => {
      const fit = fits.get(part.name);
      const shape = fit ? [fit.cut, fit.width, fit.length, fit.waist, fit.flare, fit.curve,
        fit.shoulder, fit.sleeve, fit.cuff, fit.fabric, fit.folds, fit.textile, fit.flatWidth, fit.totalLength].join("/") : "";
      if (!changed && shape === previousShape && amount === previousBody) return;
      if (fit) fitted ??= new Float32Array(base.length);
      for (let i = 0; i < base.length; i += 3) {
        target.array[i] = base[i] + amount * delta[i];
        target.array[i + 1] = base[i + 1];
        target.array[i + 2] = base[i + 2] + amount * delta[i + 2];
        if (scan) {
          const x = rest[i]+.017, y = rest[i+1];
          if (y > .13 && y < 1.54) {
            // Blend adjacent anatomical sections in the shared rest pose.
            // Remove the existing weight contribution only on the photographed axis.
            const band = (lo: number, hi: number) => {
              const t = Math.min(1, Math.max(0,(y-lo)/(hi-lo)));
              return t*t*(3-2*t);
            };
            const upper = band(1.12,1.4);
            const lower = band(.94,1.12);
            const mid = scan.hips + lower*(scan.waist-scan.hips);
            const width = (mid+upper*(scan.shoulders-mid))*.01;
            const torso = band(.42,.92)*(1-band(1.43,1.54));
            const arm = Math.max(0,Math.min(1,(Math.abs(x)-.18)/.055))*band(.65,.84);
            const lateral = width*(1-arm)+Math.max(width,scan.shoulders*.01)*arm;
            target.array[i] += torso*(x*lateral/scale.x - amount*delta[i]);
            // Move the pelvis, tapering to zero at shoes and collar.
            target.array[i+1] += .0178*scan.legs*band(.13,.94)*(1-band(.94,1.45))/scale.y;
          }
        }
        if (fit && fitted) {
          fitted[i] = target.array[i]*scale.x+position.x;
          fitted[i+1] = target.array[i+1]*scale.y+position.y;
          fitted[i+2] = target.array[i+2]*scale.z+position.z;
        }
      }
      if (fit && fitted) {
        offsets ??= new Float32Array(base.length);
        const size = garmentSize(fit, amount, scan, stature);
        const bend = drape(fit, size);
        for (let i=0; i<base.length; i+=3) {
          bend(rest[i], rest[i+1], rest[i+2], offsets, i);
          offsets[i] *= 1 + amount;
          offsets[i+2] *= 1 + amount;
        }
        if (mesh.geometry.index) {
          settle ??= gravityMesh(rest, mesh.geometry.index.array, fit.cut === "Denim" || fit.cut === "Chinos");
          settle(offsets, fit.fabric, amount, size.load, fitted);
        }
        for (let i=0; i<base.length; i+=3) {
          target.array[i] += offsets[i]/scale.x;
          target.array[i+1] += offsets[i+1]/scale.y;
          target.array[i+2] += offsets[i+2]/scale.z;
        }
      }
      if (fit || scan) {
        if (!recalculated) mesh.geometry.deleteAttribute("normal");
        mesh.geometry.computeVertexNormals();
        recalculated = true;
      } else if (recalculated) {
        mesh.geometry.setAttribute("normal", normals);
        recalculated = false;
      }
      previousShape = shape;
      previousBody = amount;
      target.needsUpdate = true;
      mesh.geometry.boundingSphere = null;
    });
  }
  const head = bust(porcelain);
  const portrait = subject.getObjectByName("Portrait")!;
  const tee = subject.getObjectByName("Tee")!.getObjectByProperty("isMesh", true) as Mesh;
  const inner = subject.getObjectByName("TeeUnder")!.getObjectByProperty("isMesh", true) as Mesh;
  const collar = neckband();
  const shirt = subject.getObjectByName("Shirt")!.getObjectByProperty("isMesh", true) as Mesh;
  const trim = placket(shirt);
  subject.add(head, collar.band, trim.buttons);
  return {
    apply(mannequin: boolean, fullness: number, fits: Map<string, PhotoFit>, next?: Proportions, height = 1) {
      changed = scan !== next || stature !== height;
      stature = height;
      scan = next;
      portrait.visible = !mannequin;
      head.visible = mannequin;
      const fit = fits.get("Tee");
      collar.update(inner.visible ? inner : tee, (fit?.collar ?? 0) * .25, fit?.collarColor);
      for (const { mesh, original } of skins) mesh.material = mannequin ? porcelain : original;
      for (const deform of deformers) deform(fullness, fits);
      trim.update(fits.get("Shirt"), fullness, changed);
    },
    dispose() {
      for (const { mesh, original } of skins) mesh.material = original;
      subject.remove(head, collar.band, trim.buttons);
      trim.dispose();
      collar.dispose();
      head.geometry.dispose();
      porcelain.dispose();
    },
  };
}
