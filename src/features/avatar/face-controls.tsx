"use client";

import { useEffect, useRef, useState } from "react";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";

export function FaceControls() {
  const { face, setFace, curtains, setCurtains } = useGuestWardrobe();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  useEffect(() => { const token = generation; return () => { token.current++; }; }, []);
  function clear() {
    generation.current++;
    setBusy(false);
    setError("");
  }
  function choose() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    const job = ++generation.current;
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || job !== generation.current) return;
      if (!input.accept.split(",").includes(file.type) || file.size > 10485760) {
        setError("Pilih JPG, PNG atau WebP maksimal 10 MB.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const bitmap = await createImageBitmap(file);
        try {
          if (job !== generation.current) return;
          if (Math.min(bitmap.width, bitmap.height) < 128 || bitmap.width * bitmap.height > 32000000) throw Error();
          const canvas = document.createElement("canvas");
          const factor = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.round(bitmap.width*factor);
          canvas.height = Math.round(bitmap.height*factor);
          canvas.getContext("2d")!.drawImage(bitmap,0,0,canvas.width,canvas.height);
          const { fitPortrait } = await import("./face-fit");
          if (job !== generation.current) return;
          const result = await fitPortrait(canvas);
          if (job === generation.current) setFace(result);
        } finally { bitmap.close(); }
      } catch (err) {
        if (job === generation.current) setError(err instanceof RangeError ? err.message :
          "Foto belum bisa diproses. Gunakan potret 128 piksel hingga 32 MP atau muat ulang halaman.");
      } finally {
        if (job === generation.current) setBusy(false);
      }
    };
    input.click();
  }
  return <details className="face-controls">
    <summary>Wajah &amp; rambut</summary>
    <div className="switcher" role="group" aria-label="Gaya rambut">
      <button type="button" aria-pressed={curtains} onClick={() => setCurtains(true)}>Belah pirang</button>
      <button type="button" aria-pressed={!curtains} onClick={() => setCurtains(false)}>Asli</button>
    </div>
    <p className="body-note">Gunakan satu foto dari depan. Bentuk wajah dan tekstur diperkirakan otomatis di perangkat. Foto hanya ada di tab ini.</p>
    <button type="button" className="lock-button" disabled={busy} onClick={choose}>{face ? "Ganti foto wajah" : "Pilih foto wajah"}</button>
    {busy && <button type="button" className="text-button" onClick={clear}>Batal</button>}
    {face && <button type="button" className="text-button" onClick={() => { clear(); setFace(null); }}>Hapus wajah</button>}
    <p role="status">{busy ? "Membentuk wajah 3D…" : face ? "Wajah diterapkan ke avatar." : ""}</p>
    {error && <p role="alert">{error}</p>}
  </details>;
}
