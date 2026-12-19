export const dimensions = {
  height: { label: "Tinggi badan", unit: "cm", min: 140, max: 205 },
  weight: { label: "Berat badan", unit: "kg", min: 35, max: 150 },
} as const;
export type Proportions = Record<"shoulders" | "waist" | "hips" | "legs", number>;
export type Measurements = Record<keyof typeof dimensions, number> & { scan?: Proportions; initialScan?: Proportions };
export const sampleBody: Measurements = { height: 172, weight: 65 };

export function validDimension(key: keyof typeof dimensions, value: number) {
  const { min, max } = dimensions[key];
  return Number.isInteger(value) && value >= min && value <= max;
}

// Artistic controls for a single standing template. No size or fit inference.
export function silhouette({ height, weight }: Measurements) {
  if (!validDimension("height", height) || !validDimension("weight", weight)) {
    throw new RangeError("Unsupported studio measurements");
  }
  const stature = height / sampleBody.height;
  const fullness = Math.pow(weight / sampleBody.weight / stature, 0.37) - 1;
  return { stature, fullness };
}

// Smooth transitions keep the neck, shoes and wrists close to their original size.
// y is in the source mesh's upright coordinate system, feet at zero.
export function shapeInfluence(y: number) {
  const taper = (n: number) => {
    const t = Math.max(0, Math.min(1, n));
    return t * t * (3 - 2 * t);
  };
  return taper((y - 0.13) / 0.78) * taper((1.55 - y) / 0.52);
}
