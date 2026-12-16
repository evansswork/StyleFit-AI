import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial } from "three";

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

// The portrait and tee came from different standing poses. Bring the scan's
// lower cut plane inside the torso, leaving the chin and face untouched.
export function tuckNeck(x: number, y: number, z: number) {
  const radius = Math.hypot((x + .017) / .05, (z - .034) / .057);
  const taper = smooth((1.544 - y) / .022);
  const scale = radius > 1 ? 1 - (1 - 1 / radius) * taper : 1;
  return [(x + .017) * scale - .017, (z - .034) * scale + .034];
}

// Add ease only across the upper chest. Keep the printed artwork in rest UVs.
export function chestEase(x: number, y: number, z: number) {
  return .033 * smooth((y - 1.365) / .125) * smooth((z - .008) / .054)
    * smooth((.15 - Math.abs(x + .017)) / .09);
}

// Closed, rolled binding around the neck. The lower skirt overlaps the neckline
// even at the widest shoulder setting. Profile dimensions are in millimetres.
export function neckband() {
  const geometry = new BufferGeometry();
  const material = new MeshStandardMaterial({ roughness: .9, side: DoubleSide });
  const band = new Mesh(geometry, material);
  const segments = 96;
  // width, front, back, side height, front drop, rise factor, seam shading
  const profile = [
    [96, 94, -48, 1513, 45, 0, .72],
    [88, 112, -41, 1533, 47, 0, .84],
    [83, 114, -39, 1536, 47, 0, .98],
    [79, 113, -38, 1537, 46, 0, .85],
    [76, 112, -37, 1538, 45, 0, .98],
    [63, 106, -31, 1540, 33, .65, 1],
    [58, 102, -28, 1541, 30, 1, .97],
    [55, 98, -25, 1540, 30, 1, .84],
    [48, 84, -18, 1533, 30, 1, .62],
    [45, 77, -15, 1500, 32, 0, .55],
  ];
  const indices: number[] = [], colors: number[] = [];
  const count = profile.length;
  const points = new Float32BufferAttribute(new Float32Array(segments * count * 3), 3);
  geometry.setAttribute("position", points);
  for (let i = 0; i < segments; i++) {
    profile.forEach((row, j) => {
      const a = i * count + j, b = (i + 1) % segments * count + j;
      const shade = row[6];
      colors.push(shade, shade, shade);
      if (j < count - 1) indices.push(a, b, a + 1, b, b + 1, a + 1);
    });
  }
  geometry.setIndex(indices);
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  material.vertexColors = true;
  let previous = -1;
  return {
    band,
    update(tee: Mesh, rise: number, dye?: string) {
      band.visible = tee.visible;
      if (!band.visible) return;
      if (dye) material.color.set(dye);
      else if (tee.material instanceof MeshStandardMaterial) material.color.copy(tee.material.color).multiplyScalar(.56);
      if (rise === previous) return;
      previous = rise;
      for (let i = 0; i < segments; i++) {
        const theta = 2 * Math.PI * i / segments;
        const cos = Math.cos(theta), sin = Math.sin(theta);
        profile.forEach(([width, front, back, height, drop, lift], j) => {
          const z = (front + back + cos * (front - back)) / 2;
          const y = height - drop * Math.max(0, cos) ** 1.7 + lift * rise * (.45 + .55 * Math.max(0, cos));
          points.setXYZ(i * count + j, (width * sin - 17) / 1000, y / 1000, z / 1000);
        });
      }
      points.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.boundingSphere = null;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
