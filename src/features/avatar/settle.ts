import type { Fabric } from "./drape";

// A short, vertical position-based solve on the fitted mesh. Keep the radial
// silhouette fixed so settling cannot pull the two legs or sleeves together.
export function gravityMesh(rest: Float32Array, triangles: ArrayLike<number>, pants: boolean) {
  const roots = new Map<string, number>();
  const vertex = new Uint32Array(rest.length / 3);
  const nodes: number[] = [];
  const mobility: number[] = [];
  // Weld coincident vertices split by UV seams, without changing their UVs.
  for (let i = 0; i < rest.length; i += 3) {
    const key = rest[i] + "/" + rest[i + 1] + "/" + rest[i + 2];
    let root = roots.get(key);
    if (root === undefined) {
      root = nodes.length;
      roots.set(key, root);
      nodes.push(i);
      const y = rest[i + 1];
      const t = Math.max(0, Math.min(1, pants ? (1 - y) / .85 : (1.46 - y) / .51));
      mobility.push(t * t * (3 - 2 * t));
    }
    vertex[i / 3] = root;
  }
  const edges: number[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < triangles.length; i++) {
    const a = vertex[triangles[i]], b = vertex[triangles[i % 3 === 2 ? i - 2 : i + 1]];
    const key = Math.min(a, b) * nodes.length + Math.max(a, b);
    if (a === b || seen.has(key)) continue;
    seen.add(key);
    edges.push(a, b);
  }
  const fall = new Float32Array(nodes.length);
  const lengths = new Float32Array(edges.length / 2);
  const horizontal = new Float32Array(lengths.length);
  const vertical = new Float32Array(lengths.length);
  return (offset: Float32Array, fabric: Fabric, fullness: number, loadScale = 1, fitted = rest) => {
    const soft = fabric === "fluid" ? 1 : fabric === "regular" ? .62 : .28;
    const tension = 1 - .48 * soft;
    const load = (pants ? .46 : 1) * soft * loadScale / (1 + Math.max(0, fullness));
    fall.fill(0);
    for (let e = 0; e < lengths.length; e++) {
      const a = nodes[edges[2 * e]], b = nodes[edges[2 * e + 1]];
      const x = fitted[a] + offset[a] - fitted[b] - offset[b];
      const z = fitted[a + 2] + offset[a + 2] - fitted[b + 2] - offset[b + 2];
      const y = fitted[a + 1] + offset[a + 1] - fitted[b + 1] - offset[b + 1];
      horizontal[e] = x * x + z * z;
      vertical[e] = y;
      lengths[e] = Math.sqrt(horizontal[e] + y * y);
    }
    // Six damped projections at 60 Hz. Re-start from rest for each change,
    // so frame rate, camera rotation and slider history cannot change the fit.
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < fall.length; i++) fall[i] += mobility[i] * load * 9.81 / 3600;
      for (let e = 0; e < lengths.length; e++) {
        const a = edges[2 * e], b = edges[2 * e + 1];
        const dy = vertical[e] - fall[a] + fall[b];
        const distance = Math.sqrt(horizontal[e] + dy * dy);
        const mass = mobility[a] + mobility[b];
        if (!mass || distance <= lengths[e] || distance < 1e-6) continue;
        const correction = tension * (distance - lengths[e]) * dy / (distance * mass);
        fall[a] += correction * mobility[a];
        fall[b] -= correction * mobility[b];
      }
    }
    for (let i = 0; i < vertex.length; i++) offset[i * 3 + 1] -= fall[vertex[i]];
  };
}
