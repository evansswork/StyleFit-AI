import { garmentSize } from "./garment-size";
import type { PhotoFit } from "../photo/analyze";

export const fabrics = {
  fluid: { name: "Lentur", folds: 7, amplitude: .009, drop: .003, roughness: .62 },
  regular: { name: "Sedang", folds: 5, amplitude: .006, drop: .0015, roughness: .8 },
  firm: { name: "Kaku", folds: 3, amplitude: .0035, drop: .0005, roughness: .94 },
};
export type Fabric = keyof typeof fabrics;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
function fade(t: number) {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}

// This is a static drape approximation on the studio's standing pose. Use
// rest coordinates in metres so changing body size never moves a seam.
export function drape(fit: PhotoFit, size = garmentSize(fit)) {
  const cloth = fabrics[fit.fabric];
  const pants = fit.cut === "Denim" || fit.cut === "Chinos";
  const tee = fit.cut === "Tee";
  const ease = (fit.flatWidth ? 0 : fit.width / 100 - 1) + size.ease;
  const length = fit.totalLength ? 0 : fit.length / 100 - 1;
  const flare = fit.flare / 100 - 1;
  const waist = fit.waist / 100 - 1 + size.scanWaist;
  const shoulder = fit.shoulder / 100 - 1;
  const sleeve = fit.sleeve / 100 - 1;
  const cuff = fit.cuff / 100 - 1;
  const curve = fit.curve / 100;
  const fall = fit.folds / 100 * Math.max(.2, 1-3*size.tight);
  return (x: number, y: number, z: number, out: Float32Array, i: number) => {
    const side = x + .014;
    const sign = Math.sign(side);
    const radius = Math.abs(side);
    const t = clamp(pants ? (1.025 - y) / .945 : (1.49 - y) / (tee ? .57 : fit.cut === "Outer" ? .63 : .52));
    const armT = clamp((1.48 - y) / (tee ? .235 : .585));
    const arm = pants ? 0 : fade((radius - .161 - .04 * armT) / .055);
    const panel = 1 - arm;
    const lower = fade((t - .43) / .57);
    const hang = fade(t / .56);
    const mid = Math.sin(t * Math.PI) ** 2;
    const legAxis = .116 * sign;
    const axis = pants ? legAxis : 0;
    const depth = pants ? .012 - .122 * fade(t) : .029 - .035 * t;
    const localX = side - axis;
    const localZ = z - depth;
    // Anchor the waistband and shoulder. Reserve clearance over the hips
    // and between the legs when narrowing a hem.
    const extra = pants ? ease * hang + flare * lower : ease * (.5 * hang + .5 * t) + waist * mid + flare * lower;
    const expand = Math.max(pants ? -.085 : -.045, extra);
    const angle = Math.atan2(localX, localZ);
    const phase = cloth.folds * angle + .53 * Math.sin(t * 4 + angle * 2) + (pants ? sign * .45 : 0);
    const ripple = Math.sin(phase) + .36 * Math.sin(2 * phase + .65);
    const slack = Math.min(2, Math.max(.45, 1 + expand * 4));
    const amplitude = cloth.amplitude * fall * slack * hang * (.28 + .72 * t) * (pants ? .58 : 1);
    const fold = amplitude * ripple;
    // Once the side seam reaches the hanging hand, redirect excess
    // fullness towards the front and back rather than through the wrist.
    const horizontal = Math.min(expand, pants ? .4 : .19);
    const excess = Math.max(0, expand - horizontal);
    const dx = localX * horizontal + Math.sin(angle) * fold;
    const dz = localZ * (expand * .74 + excess * .35) + Math.cos(angle) * fold;
    const edge = fade(radius / .19);
    const drop = pants ? 0 : lower * (cloth.drop * (.5 + .5 * fall) + curve * .55 * (1 - edge));
    // Tension lifts the hem and reduces the free-hanging section.
    const lift = Math.min(.032,size.tight*.14)*lower;
    const dy = (size.length + length * (pants ? .83 : .58)) * t - lift + drop + .43 * fold * lower;
    const seam = pants ? 0 : shoulder * fade((radius - .075) / .12) * (1 - fade(armT / .76));
    const armAxis = .196 + .073 * fade(armT);
    const armDepth = .01 + .047 * armT;
    const elbow = Math.sin(Math.PI * armT) ** 2;
    const gather = fall * cloth.amplitude * .47 * Math.sin(armT * 28 + z * 18) * elbow;
    const fullness = (sleeve + size.ease*.38) * fade(armT * 2) + gather / .066;
    out[i] = side * seam + panel * dx + arm * ((side - sign * armAxis) * fullness + sign * Math.max(0, sleeve) * .023 * armT);
    out[i + 1] = -.055 * seam - panel * dy - arm * (cuff * armT * (tee ? .21 : .54) + .35 * gather);
    out[i + 2] = panel * dz + arm * (z - armDepth) * fullness;
  };
}
