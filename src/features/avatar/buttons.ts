import { Color, InstancedMesh, Matrix4, MeshStandardMaterial, SphereGeometry, Vector3, type Mesh } from "three";
import type { PhotoFit } from "../photo/analyze";

// Invert the same front projection as photo-material, then interpolate on the
// deformed triangle. This keeps buttons attached while the wearer turns.
export function placket(shirt: Mesh) {
  const geometry = new SphereGeometry(1, 16, 10);
  const material = new MeshStandardMaterial({ roughness: .34 });
  const buttons = new InstancedMesh(geometry, material, 8);
  buttons.visible = false;
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const matrix = new Matrix4(), color = new Color();
  let lastFit: PhotoFit | undefined, lastBody = NaN;
  return {
    buttons,
    update(fit: PhotoFit | undefined, body: number, refresh = false) {
      if (!refresh && fit === lastFit && body === lastBody) return;
      lastFit = fit;
      lastBody = body;
      buttons.visible = false;
      if (!fit?.buttons || !shirt.visible || !fit.front.buttons?.length) return;
      const { index, attributes: { position, clothCoord: uv } } = shirt.geometry;
      if (!index || !uv) return;
      const crop = fit.frontCrop;
      buttons.count = 0;
      for (const button of fit.front.buttons) {
        const x = (button.x - .5) * crop.scale / 100 + crop.x / 100;
        const y = (button.y - .5) * crop.scale / 100 + crop.y / 100 + .5;
        if (Math.abs(x) > .2 || y < .18 || y > .965) continue;
        let depth = -Infinity;
        for (let i = 0; i < index.count; i += 3) {
          const u = index.getX(i), v = index.getX(i + 1), w = index.getX(i + 2);
          if (uv.getZ(u) <= .032) continue;
          const dx = x - uv.getX(u), dy = y - uv.getY(u);
          const bx = uv.getX(v) - uv.getX(u), by = uv.getY(v) - uv.getY(u);
          const cx = uv.getX(w) - uv.getX(u), cy = uv.getY(w) - uv.getY(u);
          const det = bx * cy - by * cx;
          if (Math.abs(det) < 1e-10) continue;
          const s = (dx * cy - dy * cx) / det, t = (bx * dy - by * dx) / det;
          if (s < 0 || t < 0 || s + t > 1) continue;
          a.fromBufferAttribute(position, u).multiplyScalar(1 - s - t)
            .addScaledVector(b.fromBufferAttribute(position, v), s)
            .addScaledVector(c.fromBufferAttribute(position, w), t)
            .multiply(shirt.scale).add(shirt.position);
          if (a.z <= depth) continue;
          depth = a.z;
          const radius = Math.min(.011, button.radius * .61 * crop.scale / 100);
          matrix.makeScale(radius, radius, .0025).setPosition(a.x, a.y, depth + .001);
        }
        if (depth === -Infinity) continue;
        buttons.setMatrixAt(buttons.count, matrix);
        buttons.setColorAt(buttons.count++, color.set(button.color));
      }
      buttons.visible = buttons.count > 0;
      buttons.instanceMatrix.needsUpdate = true;
      if (buttons.instanceColor) buttons.instanceColor.needsUpdate = true;
      buttons.boundingSphere = null;
    },
    dispose() { buttons.dispose(); geometry.dispose(); material.dispose(); },
  };
}
