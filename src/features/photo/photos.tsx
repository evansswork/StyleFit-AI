"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { defaultFit, naturalCrop, readCloth, type ClothImage, type PhotoFit } from "./analyze";

// Keep pixel data outside Item so no wardrobe or lookbook action can serialize it.
function usePhotoState() {
  const [saved, setSaved] = useState<Record<string, PhotoFit>>({});
  const [draft, setDraft] = useState<PhotoFit | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  function cancel() {
    generation.current++;
    setError("");
    setDraft(null);
    setPending(false);
  }
  function forget(id: string) {
    setSaved(old => { const next = { ...old }; delete next[id]; return next; });
  }
  async function load(file: File, side: "front" | "back" = "front") {
    const job = ++generation.current;
    setPending(true);
    setError("");
    try {
      const image = await readCloth(file);
      if (generation.current !== job) return false;
      if (side === "front") {
        const fit = defaultFit(image);
        setDraft(current => current ? { ...fit, id: current.id, back: current.back, backCrop: current.backCrop } : fit);
      } else setDraft(current => current && { ...current, side: "back", back: image, backCrop: naturalCrop() });
      return true;
    } catch (err) {
      if (generation.current === job) setError(err instanceof Error ? err.message : "Foto gagal dibaca.");
      return false;
    } finally {
      if (generation.current === job) setPending(false);
    }
  }
  return { draft, setDraft, pending, error, setError, load, cancel, saved, forget,
    clear() { cancel(); setSaved({}); },
    save(id: string) {
      if (draft) setSaved(old => ({ ...old, [id]: { ...draft, id } }));
      cancel();
    },
  };
}
const PhotoContext = createContext<ReturnType<typeof usePhotoState> | null>(null);
export function PhotoProvider({ children }: { children: ReactNode }) {
  return <PhotoContext.Provider value={usePhotoState()}>{children}</PhotoContext.Provider>;
}
export function usePhotos() {
  const context = useContext(PhotoContext);
  if (!context) throw new Error("Missing photo provider.");
  return context;
}
export function PhotoThumb({ image, label, size = 160 }: { image: ClothImage; label: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    ctx?.clearRect(0, 0, size, size);
    const { width, height } = image.canvas;
    const ratio = size / Math.max(width, height);
    ctx?.drawImage(image.canvas, (size - width * ratio) / 2, (size - height * ratio) / 2, width * ratio, height * ratio);
  }, [image, size]);
  return <canvas className="photo-thumb" ref={ref} width={size} height={size} role="img" aria-label={label} />;
}
