import { fabrics } from "./drape";
import {
  CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3,
  type Group,
} from "three";
import { slotFor, type ClothImage, type PhotoFit } from "../photo/analyze";
import type { Item } from "../styling/engine";

// The crop is projected in the garment's rest pose, before camera rotation,
// body changes or hem adjustments. x is horizontal, y runs from collar to hem.
// [center x, top, length, torso width] in metres on the bundled standing model.
const frames = {
  Tee: [-0.014, 1.53, 0.612, 0.39],
  Shirt: [-0.016, 1.56, 0.61, 0.39],
  Outer: [-0.014, 1.57, 0.69, 0.43],
  Chinos: [-0.01, 1.05, 0.96, 0.39],
  Denim: [-0.01, 1.045, 0.975, 0.383],
};

function textile(canvas: HTMLCanvasElement) {
  // Feather the silhouette against the base dye. The full-resolution print
  // is composited last, so background removal never softens its interior.
  const mask = document.createElement("canvas");
  mask.width = mask.height = 24;
  const surface = document.createElement("canvas");
  surface.width = canvas.width;
  surface.height = canvas.height;
  const ctx = surface.getContext("2d")!;
  mask.getContext("2d")!.drawImage(canvas, 0, 0, 24, 24);
  ctx.drawImage(mask, 0, 0, surface.width, surface.height);
  ctx.drawImage(canvas, 0, 0);
  const texture = new CanvasTexture(surface);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 4;
  return texture;
}

// Keep the middle of a print undistorted. Towards the edges, fit the
// projected width to the photo so shoulder and cuff details stay on fabric.
function mapPanel(image: ClothImage, x: number, t: number, bottom: boolean, tee: boolean) {
  const outline = image.contour;
  const flat = x * (bottom ? 1 : image.torso);
  if (!outline) return flat;
  const sign = Math.sign(x);
  const radius = Math.abs(x);
  const lower = Math.max(0, Math.min(1, (t - .22) * 3));
  if (bottom) {
    const axis = sign * .3;
    const leg = sign * outline.legCenter + (x - axis) * (.95 + .2 * (outline.leg - .8));
    return flat + (leg - flat) * lower;
  }
  const row = Math.max(4, Math.min(96, Math.round(t * 100)));
  let edge = 0;
  for (let i = row - 4; i <= row + 4; i++) {
    edge += Math.abs(outline.rows[i][sign < 0 ? 0 : 1] - .5) / 9;
  }
  const arm = Math.max(0, Math.min(1, (radius - .4) / .2));
  const span = tee ? .7 : .66 + .12 * lower;
  const torsoWidth = image.torso * (1 + (outline.hem - 1) * lower * lower);
  const torso = radius * torsoWidth;
  const sleeve = Math.max(.12, Math.min(.24, outline.sleeve * image.torso));
  const sleeveX = edge - .02 - Math.max(0, span - radius) * sleeve / .28;
  const mapped = torso + (sleeveX - torso) * arm;
  const blend = Math.max(0, Math.min(1, (radius - .23) / .2));
  return sign * (torso + (Math.min(Math.max(.06, edge - .015), mapped) - torso) * blend);
}

function projection(mesh: Mesh, fit: PhotoFit) {
  const original = mesh.material as MeshStandardMaterial;
  const material = original.clone();
  const front = textile(fit.front.canvas);
  const reverse = fit.back ? textile(fit.back.canvas) : null;
  const point = new Vector3();
  const coords = new Float32BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count * 4), 4);
  const rest = mesh.geometry.getAttribute("clothRest");
  const [cx, top, length, width] = frames[fit.cut];
  const bottom = slotFor(fit.cut) === "bottom";
  for (let i = 0; i < rest.count; i++) {
    point.fromBufferAttribute(rest, i).multiply(mesh.scale).add(mesh.position);
    const t = (top - point.y) / length;
    const depth = bottom ? .012 - .122 * t * t * (3 - 2 * t) : .029 - .035 * t;
    const x = (point.x - cx) / width;
    const tee = fit.cut === "Tee";
    const arm = bottom ? 0 : Math.max(0, Math.min(1, (Math.abs(x) - .405) / .16));
    const axis = depth + arm * (.01 + .045 * t - depth);
    // Stay outside the standing collar when the source has sloped
    // shoulders. Leave the centre line (zipper and buttons) fixed.
    const photoY = t + arm * .075 * Math.max(0, 1 - t / .4);
    const frontX = mapPanel(fit.front, x, photoY, bottom, tee);
    const backX = fit.back ? mapPanel(fit.back, -x, photoY, bottom, tee) : -frontX;
    coords.setXYZW(i, frontX, photoY, point.z - axis, backX);
  }
  mesh.geometry.setAttribute("clothCoord", coords);
  const frontCrop = new Vector3(), backCrop = new Vector3();
  material.customProgramCacheKey = () => "stylefit-photo-v2";
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      clothFront: { value: front }, clothBack: { value: reverse ?? front }, hasBack: { value: !!reverse },
      frontCrop: { value: frontCrop }, backCrop: { value: backCrop },
    });
    shader.vertexShader = "attribute vec4 clothCoord; varying vec4 vCloth;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\n vCloth = clothCoord;");
    shader.fragmentShader = `
      varying vec4 vCloth;
      uniform sampler2D clothFront, clothBack;
      uniform bool hasBack;
      uniform vec3 frontCrop, backCrop;
    ` + shader.fragmentShader.replace("#include <map_fragment>", `
      bool reverseSide = vCloth.z < 0.0;
      vec2 coord = vec2(reverseSide ? vCloth.w : vCloth.x, vCloth.y - 0.5);
      vec3 crop = reverseSide ? backCrop : frontCrop;
      vec2 uvPhoto = (coord - crop.xy) / crop.z + 0.5;
      vec4 printColor = reverseSide ? texture2D(clothBack, uvPhoto) : texture2D(clothFront, uvPhoto);
      vec2 edge = min(uvPhoto, 1.0 - uvPhoto);
      float weight = smoothstep(0.0, 0.019, min(edge.x, edge.y)) * smoothstep(0.0, 0.032, abs(vCloth.z));
      if (reverseSide && !hasBack) weight = 0.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, printColor.rgb, weight * printColor.a);
    `);
  };
  mesh.material = material;
  return {
    front: fit.front, back: fit.back, cut: fit.cut,
    update(next: PhotoFit) {
      material.color.set(next.front.color);
      material.roughness = next.plain ? original.roughness : fabrics[next.fabric].roughness;
      const { frontCrop: a, backCrop: b } = next;
      frontCrop.set(a.x / 100, a.y / 100, a.scale / 100);
      backCrop.set(b.x / 100, b.y / 100, b.scale / 100);
    },
    dispose() {
      original.color.copy(material.color);
      mesh.material = original;
      material.dispose();
      front.dispose();
      reverse?.dispose();
    },
  };
}

export function photoMaterials(subject: Group) {
  const active = new Map<Mesh, ReturnType<typeof projection>>();
  return {
    update(items: Item[], photos: Record<string, PhotoFit>, winter: boolean) {
      const wanted = new Map<Mesh, PhotoFit>();
      const adjustments = new Map<string, PhotoFit>();
      for (const item of items) {
        const fit = photos[item.id];
        if (!fit || slotFor(fit.cut) !== item.slot || (winter && item.slot !== "bottom")) continue;
        const parts = fit.cut === "Shirt" || fit.cut === "Tee" ? [fit.cut, fit.cut + "Under"] : [fit.cut];
        for (const name of parts) {
          const mesh = subject.getObjectByName(name)?.getObjectByProperty("isMesh", true);
          if (mesh instanceof Mesh && mesh.visible) {
            wanted.set(mesh, fit);
            if (!fit.plain && !name.endsWith("Under")) adjustments.set(name, fit);
          }
        }
      }
      for (const [mesh, layer] of active) {
        const next = wanted.get(mesh);
        if (!next || next.front !== layer.front || next.back !== layer.back || next.cut !== layer.cut) {
          layer.dispose();
          active.delete(mesh);
        }
      }
      for (const [mesh, fit] of wanted) {
        const layer = active.get(mesh) ?? projection(mesh, fit);
        layer.update(fit);
        active.set(mesh, layer);
      }
      return adjustments;
    },
    dispose() {
      for (const layer of active.values()) layer.dispose();
      active.clear();
    },
  };
}
