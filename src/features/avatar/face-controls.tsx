"use client";

import { useEffect, useRef, useState } from "react";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";

const shades = [
  ["", "Otomatis"], ["#211e20", "Hitam"], ["#59382c", "Cokelat"],
  ["#974e37", "Tembaga"], ["#d7aa69", "Pirang"], ["#aaa8ad", "Perak"],
];

export function FaceControls() {
  const { face, setFace, curtains, setCurtains, hairTint, setHairTint } = useGuestWardrobe();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  useEffect(() => { const token = generation; return () => { token.current++; }; }, []);
  function clear() {
    generation.current++;
    setBusy(false);
    setError("");
  }
  function choose(side = false) {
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
          const { fitPortrait, fitProfile } = await import("./face-fit");
          if (job !== generation.current) return;
          const result = side && face ? await fitProfile(canvas, face) : await fitPortrait(canvas);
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
      <button type="button" aria-pressed={curtains} onClick={() => setCurtains(true)}>Belah tengah</button>
      <button type="button" aria-pressed={!curtains} onClick={() => setCurtains(false)}>Asli</button>
    </div>
    {curtains && <>
      <div className="hair-colors" role="group" aria-label="Warna rambut belah tengah">
        {shades.map(([hex,label]) => <button type="button" key={label}
          aria-pressed={hairTint === hex} onClick={() => setHairTint(hex)}>
          <span aria-hidden="true" style={{ background: hex || "linear-gradient(120deg,#302426,#d7aa69)" }} />
          {label}
        </button>)}
      </div>
      <p className="body-note">{hairTint ? "Warna pilihanmu berlaku selama sesi ini." :
        face?.hair ? "Perkiraan warna dari foto depan." : "Menggunakan warna bawaan sampai warna rambut terbaca."}</p>
      <p className="body-note">Untuk menata belah tengah, sisir rambut saat lembap dan arahkan poni ke kedua sisi.</p>
    </>}
    <p className="body-note">Mulai dengan foto dari depan. Bentuk wajah dan tekstur diperkirakan otomatis di perangkat. Foto hanya ada di tab ini.</p>
    <button type="button" className="lock-button" disabled={busy} onClick={() => choose()}>{face ? "Ganti foto wajah" : "Pilih foto wajah"}</button>
    {face && <div className="profile-photo">
      <label className="face-light">
        Cahaya wajah · {(face.exposure ?? 0).toFixed(1)} EV
        <input type="range" min="-1" max="1" step="0.1" value={face.exposure ?? 0}
          disabled={busy} onChange={event => setFace({ ...face, exposure: Number(event.target.value) })} />
      </label>
      <button type="button" className="text-button" disabled={busy || !face.exposure}
        onClick={() => setFace({ ...face, exposure: 0 })}>Reset cahaya</button>
      <strong style={{ display: "block", marginTop: 12 }}>Profil samping · opsional</strong>
      <p className="body-note">Foto orang yang sama dari sudut 45° ke kiri atau kanan. Pastikan kedua mata terlihat dan ekspresi tetap netral.</p>
      <button type="button" className="lock-button" disabled={busy} onClick={() => choose(true)}>
        {face.profile ? "Ganti foto samping" : "Tambah foto samping"}
      </button>
      {face.profile && <button type="button" className="text-button" onClick={() => {
        clear();
        setFace({ ...face, profile: undefined });
      }}>Kembali ke foto depan saja</button>}
    </div>}
    {busy && <button type="button" className="text-button" onClick={clear}>Batal</button>}
    {face && <button type="button" className="text-button" onClick={() => { clear(); setFace(null); }}>Hapus wajah</button>}
    <p role="status">{busy ? "Membentuk wajah 3D…" : face?.profile ? "Dua sudut diterapkan. Putar avatar untuk melihat profil." : face ? "Foto depan diterapkan." : ""}</p>
    {error && <p role="alert">{error}</p>}
  </details>;
}
