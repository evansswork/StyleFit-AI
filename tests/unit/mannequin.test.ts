import { describe, expect, it } from "vitest";
import { sampleBody, shapeInfluence, silhouette } from "../../src/features/avatar/measurements";
import { garmentTemplate } from "../../src/features/avatar/garment-template";

describe("studio mannequin", () => {
  it("keeps the source pose at the sample values and changes height independently", () => {
    expect(silhouette(sampleBody)).toEqual({ stature: 1, fullness: 0 });
    expect(silhouette({ height: 195, weight: 65 }).stature).toBeGreaterThan(1);
    expect(silhouette({ height: 172, weight: 105 }).stature).toBe(1);
    expect(silhouette({ height: 172, weight: 105 }).fullness).toBeGreaterThan(0);
    expect(silhouette({ height: 172, weight: 45 }).fullness).toBeLessThan(0);
  });
  it("tapers changes away from the face and feet and preserves positive scales", () => {
    expect(shapeInfluence(0.1)).toBe(0);
    expect(shapeInfluence(1.62)).toBe(0);
    expect(shapeInfluence(1)).toBeCloseTo(1);
    for (const height of [140, 205]) for (const weight of [35, 150]) {
      const result = silhouette({ height, weight });
      expect(1 + 1.2 * result.fullness).toBeGreaterThan(0);
      expect(result.stature).toBeGreaterThan(0);
    }
  });
  it("rejects measurements outside the supported input range", () => {
    for (const height of [139, 206, 172.2, NaN]) expect(() => silhouette({ height, weight: 65 })).toThrow();
    for (const weight of [34, 151, Infinity]) expect(() => silhouette({ height: 172, weight })).toThrow();
  });
  it("uses the same garment mapping for studio thumbnails and dressing", () => {
    expect(garmentTemplate({ slot: "top", name: "Kaos lokal" })).toBe("Tee");
    expect(garmentTemplate({ slot: "bottom", name: "Denim" })).toBe("Denim");
    expect(garmentTemplate({ slot: "shoes", name: "Sepatu olahraga" })).toBe("Trainers");
    expect(garmentTemplate({ slot: "top", name: "Kemeja" })).toBe("Shirt");
  });
});
