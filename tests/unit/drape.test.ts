import { gravityMesh } from "../../src/features/avatar/settle";
import { chestEase, tuckNeck } from "../../src/features/avatar/collar";
import { findButtons } from "../../src/features/photo/buttons";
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

describe("collar coverage and shirt details", () => {
  it("keeps the lower portrait inside the fabric without moving the chin", () => {
    const [x, z] = tuckNeck(-.017, 1.455, .134);
    expect(z).toBeLessThan(.102 + chestEase(x, 1.455, .102));
    expect(tuckNeck(-.017, 1.549, .148)[1]).toBeCloseTo(.148);
    expect(chestEase(.175, 1.48, .124)).toBe(0);
    expect(chestEase(0, 1.49, -.055)).toBe(0);
  });

  it("picks up a centered neck stand and ignores a single narrow row", () => {
    function measure(stand: number) {
      const pixels = new Uint8ClampedArray(100 * 100 * 4);
      for (let y = 0; y < 100; y++) {
        const half = y < stand ? 12 : 40;
        pixels.fill(255, (y * 100 + 50 - half) * 4, (y * 100 + 50 + half) * 4);
      }
      return measureContour(pixels, 100, { top: 0, left: 0, width: 100, height: 100, segmented: true });
    }
    expect(measure(10)?.collar).toBe(80);
    expect(measure(1)?.collar).toBe(0);
  });

  it("recognizes contrasting buttons but rejects single logos and uncertain backgrounds", () => {
    const pixels = new Uint8ClampedArray(300 * 500 * 4).fill(255);
    const box = { top: 0, left: 0, width: 300, height: 500, segmented: true };
    for (const y of [150, 220, 290, 360]) {
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        if (i * i + j * j > 36) continue;
        const p = ((y + i) * 300 + 150 + j) * 4;
        pixels.fill(32, p, p + 3);
      }
      if (y === 150) expect(findButtons(pixels, 300, box)).toHaveLength(0);
    }
    const buttons = findButtons(pixels, 300, box);
    expect(buttons).toHaveLength(4);
    expect(buttons[0].color).toBe("#202020");
    expect(findButtons(pixels, 300, { ...box, segmented: false })).toHaveLength(0);
  });
});

describe("gravity on fitted clothing", () => {
  const rest = new Float32Array([0,1.5,0, .1,1.5,0, 0,.94,0, .1,.94,0, 0,.94,0]);
  const settle = gravityMesh(rest, [0,1,2, 1,3,4], false);
  function run(fabric: "fluid" | "firm", fullness = 0) {
    const offsets = new Float32Array(rest.length);
    settle(offsets, fabric, fullness);
    return offsets;
  }
  it("anchors shoulders, keeps UV seams closed and respects fabric stiffness", () => {
    const soft = run("fluid");
    expect(soft[1]).toBe(0);
    expect(soft[7]).toBeLessThan(run("firm")[7]);
    expect(soft[7]).toBe(soft[13]);
    expect(soft[7]).toBeLessThan(0);
    expect(soft[6]).toBe(0);
  });
  it("restarts from rest and reduces free fall as body volume increases", () => {
    const first = run("fluid");
    expect(run("fluid", .4)[7]).toBeGreaterThan(first[7]);
    expect(run("fluid")).toEqual(first);
  });
});

import { garmentSize } from "../../src/features/avatar/garment-size";

it("reduces free hang on a wider scanned torso and preserves the collar", () => {
  const fit = { ...shape(false), flatWidth: 51, totalLength: 72 };
  const scan = { shoulders: 15, waist: 12, hips: 10, legs: 2 };
  const larger = garmentSize(fit, 0, scan);
  expect(larger.load).toBeLessThan(garmentSize(fit).load);
  expect(larger.tight).toBeGreaterThan(0);
  const out = new Float32Array(3);
  drape(fit, larger)(.02,1.53,.06,out,0);
  expect(Array.from(out,Math.abs)).toEqual([0,0,0]);
});

it("distinguishes garment length, body height and textile stretch", () => {
  const fit = { ...shape(false), flatWidth: 43, totalLength: 68 };
  expect(garmentSize(fit,0,undefined,1.1).length).toBeLessThan(garmentSize(fit).length);
  expect(garmentSize({ ...fit, textile: "jersey" }).tight).toBeLessThan(garmentSize({ ...fit, textile: "linen" }).tight);
  expect(displacement({ ...fit,totalLength: 75 },.06,.94,.1)[1]).toBeLessThan(displacement(fit,.06,.94,.1)[1]);
});
