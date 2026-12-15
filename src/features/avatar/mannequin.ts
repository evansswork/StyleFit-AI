import { Float32BufferAttribute, LatheGeometry, Mesh, MeshStandardMaterial, Vector2, type Group } from "three";
import type { PhotoFit } from "../photo/analyze";
import { shapeInfluence } from "./measurements";

// Smooth elliptical sections fitted to the collar of the studio mannequin.
// Each section describes height, half-width, front and back in millimetres.
function bust(material: MeshStandardMaterial) {
  const rings = [
    [1418, 0, 42, 42], [1420, 92, 126, -48], [1455, 78, 126, -40],
    [1490, 59, 103, -29], [1525, 53, 95, -23], [1542, 52, 96, -22],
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
    if (/^(Portrait|Shoes|Trainers)/.test(part.name)) continue;
    const source = mesh.geometry.getAttribute("position");
    const base = new Float32Array(source.count * 3);
    const delta = new Float32Array(base.length);
    // Source positions are quantized with an axis-aligned scale and translation.
    const { scale, position } = mesh;
    for (let i = 0; i < source.count; i++) {
      const x = source.getX(i), y = source.getY(i), z = source.getZ(i);
      const influence = shapeInfluence(y * scale.y + position.y);
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;
      delta[i * 3] = (x + position.x / scale.x) * influence;
      delta[i * 3 + 2] = (z + position.z / scale.z) * influence * 1.2;
    }
    const target = new Float32BufferAttribute(base, 3);
    mesh.geometry.setAttribute("position", target);
    mesh.geometry.setAttribute("clothRest", new Float32BufferAttribute(base, 3));
    const bottom = part.name === "Denim" || part.name === "Chinos";
    let last = "";
    deformers.push((amount, fits) => {
      const fit = fits.get(part.name);
      const width = (fit?.width ?? 100) / 100 - 1;
      const length = (fit?.length ?? 100) / 100 - 1;
      const key = [amount, width, length].join("/");
      if (last === key) return;
      last = key;
      for (let i = 0; i < base.length; i += 3) {
        const x = base[i] + amount * delta[i];
        const z = base[i + 2] + amount * delta[i + 2];
        const y = base[i + 1] * scale.y + position.y;
        // Keep collars, cuffs and waistbands aligned. Ease the displacement
        // towards the lower section of the torso or each individual leg.
        const side = x * scale.x + position.x + 0.014;
        const extent = bottom ? (1.02 - y) / 0.93 : (1.46 - y) / 0.53;
        const sleeve = bottom ? 1 : Math.min(1, Math.max(0, (0.27 - Math.abs(side)) / 0.07));
        const blend = Math.min(1, Math.max(0, extent)) * sleeve;
        const center = bottom ? Math.sign(side) * 0.105 : 0;
        target.array[i] = x + (side - center) * width * blend / scale.x;
        target.array[i + 1] = base[i + 1] - blend * length * (bottom ? 0.85 : 0.62) / scale.y;
        target.array[i + 2] = z + (z + position.z / scale.z) * width * blend * 0.45;
      }
      target.needsUpdate = true;
      mesh.geometry.boundingSphere = null;
    });
  }
  const head = bust(porcelain);
  const portrait = subject.getObjectByName("Portrait")!;
  subject.add(head);
  return {
    apply(mannequin: boolean, fullness: number, fits: Map<string, PhotoFit>) {
      portrait.visible = !mannequin;
      head.visible = mannequin;
      for (const { mesh, original } of skins) mesh.material = mannequin ? porcelain : original;
      for (const deform of deformers) deform(fullness, fits);
    },
    dispose() {
      for (const { mesh, original } of skins) mesh.material = original;
      subject.remove(head);
      head.geometry.dispose();
      porcelain.dispose();
    },
  };
}
