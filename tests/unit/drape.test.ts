import { describe, expect, it } from "vitest";
import { defaultFit, type ClothImage, type PhotoFit } from "../../src/features/photo/analyze";
import { measureContour } from "../../src/features/photo/contour";
import { drape } from "../../src/features/avatar/drape";

function shape(wide: boolean, pants = false) {
  const data = new Uint8ClampedArray(100 * 100 * 4);
  for (let y = 0; y < 100; y++) {
    const radius = 24 + (wide && y > 60 ? (y - 60) / 3 : 0);
    for (let x = 0; x < 100; x++) {
      const d = Math.abs(x - 50);
      const inside = pants ? d > 4 && d < radius + 10 : d < (y < 34 ? 45 : radius);
      if (inside) data[(100 * y + x) * 4 + 3] = 255;
    }
  }
  const contour = measureContour(data, 100, { left: 0, top: 0, width: 100, height: 100, segmented: true });
  return defaultFit({ contour, canvas: { width: 100, height: 100 }, cut: pants ? "Denim" : "Tee", torso: .5, segmented: true } as ClothImage);
}

function displacement(fit: PhotoFit, x: number, y: number, z: number) {
  const out = new Float32Array(3);
  drape(fit)(x, y, z, out, 0);
  return Array.from(out);
}

describe("photo-contour drape", () => {
  it("distinguishes two identical crops by their hem alone and pins the collar", () => {
    const straight = shape(false), flared = shape(true);
    expect(flared.flare).toBeGreaterThan(straight.flare);
    expect(displacement(flared, .135, .94, .06)[0]).toBeGreaterThan(displacement(straight, .135, .94, .06)[0]);
    expect(displacement(flared, .02, 1.53, .06).map(Math.abs)).toEqual([0, 0, 0]);
  });
  it("keeps the same waistband while changing the leg opening", () => {
    const slim = shape(false, true), wide = shape(true, true);
    expect(wide.flare).toBeGreaterThan(slim.flare);
    expect(displacement(wide, .16, 1.04, .05).map(Math.abs)).toEqual([0, 0, 0]);
    expect(displacement(wide, .16, .1, -.06)[0]).toBeGreaterThan(displacement(slim, .16, .1, -.06)[0]);
  });
  it("soft fabric falls farther and generates depth, independently of the print", () => {
    const fit = shape(true);
    const point = (fabric: PhotoFit["fabric"]) => displacement({ ...fit, fabric }, .04, .935, .16);
    expect(point("fluid")[1]).toBeLessThan(point("firm")[1]);
    expect(point("fluid")[2]).not.toEqual(point("firm")[2]);
    const before = point("regular");
    fit.frontCrop.x = 19;
    expect(point("regular")).toEqual(before);
  });
  it("shapes the sleeve independently of chest and hem", () => {
    const fit = shape(false), long = { ...fit, cuff: 135, sleeve: 120 };
    expect(displacement(long, .24, 1.24, .065)[1]).toBeLessThan(displacement(fit, .24, 1.24, .065)[1]);
    expect(displacement(long, .08, .93, .13)).toEqual(displacement(fit, .08, .93, .13));
  });
});
