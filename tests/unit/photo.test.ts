import { emptyHistory, record, step } from "../../src/features/photo/history";
import { describe, expect, it } from "vitest";
import { defaultFit, isolate, readCloth, slotFor, type ClothImage } from "../../src/features/photo/analyze";

function fixture(transparent = false) {
  const data = new Uint8ClampedArray(100 * 100 * 4).fill(transparent ? 0 : 255);
  function paint(x: number, y: number, width: number, height: number, color = [24, 57, 180, 255]) {
    for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) {
      data.set(color, (j * 100 + i) * 4);
    }
  }
  return { data, paint };
}

describe("local clothing projection", () => {
  it("isolates a white wall while keeping white lettering and the dominant dye", () => {
    const { data, paint } = fixture();
    paint(25, 10, 50, 80);
    paint(10, 10, 80, 22);
    paint(40, 36, 20, 9, [255, 255, 255, 255]);
    expect(isolate(data, 100, 100)).toMatchObject({
      left: 10, top: 10, width: 80, height: 80, cut: "Tee", torso: 0.625, color: "#1839b4", segmented: true,
    });
    expect(data[3]).toBe(0);
    expect(data[(38 * 100 + 45) * 4 + 3]).toBe(255);
  });

  it("recognizes separate trouser legs on a transparent canvas", () => {
    const { data, paint } = fixture(true);
    paint(28, 5, 44, 90);
    paint(46, 25, 8, 70, [0, 0, 0, 0]);
    const result = isolate(data, 100, 100);
    expect(result.cut).toBe("Denim");
    expect(slotFor(result.cut)).toBe("bottom");
  });

  it("uses a wide long-sleeved silhouette as a jacket starting point", () => {
    const { data, paint } = fixture();
    paint(25, 12, 50, 76);
    paint(8, 12, 84, 20);
    paint(8, 26, 12, 60);
    paint(80, 26, 12, 60);
    expect(isolate(data, 100, 100).cut).toBe("Outer");
    expect(slotFor("Outer")).toBe("outer");
  });

  it("rejects empty pixels, invalid magic bytes and oversized inputs before decoding", async () => {
    expect(() => isolate(fixture(true).data, 100, 100)).toThrow("Tidak ada pakaian");
    await expect(readCloth(new File(["<svg/>"], "fake.png", { type: "image/png" }))).rejects.toThrow("JPG");
    await expect(readCloth(new File([new Uint8Array(10 * 1024 ** 2 + 1)], "huge.jpg"))).rejects.toThrow("10 MB");
  });

  it("bounds the shape changes and keeps independent crop settings", () => {
    const image = { canvas: { width: 500, height: 80 }, cut: "Tee", torso: 0.75, segmented: true } as ClothImage;
    const fit = defaultFit(image);
    expect(fit.width).toBe(112);
    expect(fit.length).toBe(96);
    fit.backCrop.x = 12;
    expect(fit.frontCrop.x).toBe(0);
    expect(defaultFit({ ...image, segmented: false })).toMatchObject({ width: 100, length: 100 });
  });
});

describe("adjustment history", () => {
  const image = { canvas: { width: 300, height: 350 }, cut: "Tee", torso: .8, segmented: true } as ClothImage;
  it("groups a drag, redoes it and clears redo after a different choice", () => {
    const fit = defaultFit(image);
    const dragged = { ...fit, collar: 12 };
    const end = { ...fit, collar: 80 };
    const history = record(record(emptyHistory, fit, dragged, "drag"), dragged, end, "drag");
    const undo = step(history, end, "undo")!;
    expect(undo.fit).toBe(fit);
    expect(step(undo.history, undo.fit, "redo")?.fit).toBe(end);
    expect(record(undo.history, undo.fit, dragged).future).toHaveLength(0);
  });

  it("bounds history and drops references on replacing or removing a photo", () => {
    let fit = defaultFit(image);
    let history = emptyHistory;
    for (let i = 1; i <= 25; i++) {
      const next = { ...fit, collar: i };
      history = record(history, fit, next);
      fit = next;
    }
    expect(history.past).toHaveLength(20);
    expect(record(history, fit, { ...fit, front: { ...image } })).toBe(emptyHistory);
    expect(record(history, { ...fit, back: image }, fit)).toBe(emptyHistory);
  });
});
