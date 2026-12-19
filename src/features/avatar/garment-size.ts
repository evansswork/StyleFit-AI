import type { PhotoFit } from "../photo/analyze";
import type { Proportions } from "./measurements";

// Relative load and give for a standing preview, not measured textile constants.
export const textiles = {
  cotton: { name: "Katun", fabric: "regular", load: 1, give: .12 },
  jersey: { name: "Jersey elastis", fabric: "fluid", load: .96, give: .42 },
  rayon: { name: "Rayon", fabric: "fluid", load: 1.16, give: .08 },
  denim: { name: "Denim", fabric: "firm", load: 1.38, give: .05 },
  linen: { name: "Linen", fabric: "firm", load: .84, give: .04 },
} as const;
export type Textile = keyof typeof textiles;

const limit = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi,x));

export function garmentSize(fit: PhotoFit, fullness = 0, scan?: Proportions, stature = 1) {
  const pants = fit.cut === "Denim" || fit.cut === "Chinos";
  const textile = fit.textile && textiles[fit.textile];
  // Flat width includes the template's usual wearing ease. A frontal scan
  // estimates lateral width only; retain manual fullness for the depth axis.
  const lateral = scan ? (pants ? scan.waist : scan.shoulders*.65 + scan.waist*.35)/100 : fullness;
  const girth = .6*lateral + .4*fullness;
  const refWidth = pants ? 40 : fit.cut === "Outer" ? 57 : 51;
  const refLength = pants ? 101 : fit.cut === "Outer" ? 72 : 68;
  const gap = fit.flatWidth ? fit.flatWidth/(refWidth*(1+girth))-1 : -girth*.45;
  const tight = Math.max(0,-gap)*(1-(textile?.give ?? .1));
  const ease = limit(gap, -.04, .23);
  const pelvis = (scan?.legs ?? 0)*1.72;
  const length = fit.totalLength
    ? limit((fit.totalLength/stature-refLength+(pants ? -pelvis : pelvis))/100, -.12, pants ? .045 : .14)
    : 0;
  const load = (textile?.load ?? 1)*limit(1+ease-2.5*tight,.35,1.25);
  return { ease, length, load, tight, gap, scanWaist: scan ? (lateral-scan.waist/100)*.55 : 0 };
}
