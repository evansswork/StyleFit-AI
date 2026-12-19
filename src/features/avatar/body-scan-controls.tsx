"use client";

import { useEffect, useRef, useState } from "react";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";

const sections = [
  ["shoulders","Lebar bahu"], ["waist","Lebar pinggang"],
  ["hips","Lebar pinggul"], ["legs","Proporsi kaki"],
] as const;

export function BodyScan() {
  const { body, setBody } = useGuestWardrobe();
  const scan = body.scan;
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const initial = body.initialScan;
  useEffect(() => () => request.current?.abort(), []);

  function cancel() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setError("");
  }
  async function choose(file: File) {
    cancel();
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 10485760) {
      setError("Pilih JPG, PNG atau WebP maksimal 10 MB.");
      return;
    }
    const job = new AbortController();
    request.current = job;
    setBusy(true);
    try {
      const { scanBody } = await import("./body-scan");
      job.signal.throwIfAborted();
      const result = await scanBody(file,job.signal);
      if (job.signal.aborted) return;
      setBody(current => ({ ...current, scan: result, initialScan: result }));
    } catch (err) {
      if (!job.signal.aborted) setError(err instanceof RangeError ? err.message :
        "Pemindaian gagal. Coba foto lain atau gunakan tinggi dan berat manual.");
    } finally {
      if (!job.signal.aborted) setBusy(false);
    }
  }

  return <details className="face-controls body-scan">
    <summary>Pindai tubuh {scan ? "· aktif" : "dari foto"}</summary>
    <p className="body-note">Berdiri menghadap kamera setinggi pinggang. Tampilkan kepala hingga kaki, kenakan pakaian pas badan dan renggangkan lengan.</p>
    <p className="body-note">Foto diproses di perangkat. Hanya perkiraan proporsi yang dipakai di tab ini. Tinggi dan berat tetap diisi manual.</p>
    <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp"
      onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void choose(file);
      }} />
    <button type="button" className="lock-button" disabled={busy} onClick={() => input.current?.click()}>
      {scan ? "Ganti foto tubuh" : "Pilih foto seluruh tubuh"}
    </button>
    {busy && <button type="button" className="text-button" onClick={cancel}>Batal</button>}
    <p role="status">{busy ? "Membaca siluet…" : scan ? "Perkiraan relatif terhadap model dasar. Sesuaikan bila perlu." : ""}</p>
    {error && <p role="alert">{error}</p>}
    {scan && <>
      {sections.map(([key,label]) => {
        const max = key === "legs" ? 5 : 18;
        return <label className="face-light" key={key}>
          {label} · {scan[key] > 0 ? "+" : ""}{scan[key]}{key === "legs" ? "% tinggi" : "%"}
          <input type="range" min={-max} max={max} disabled={busy} value={scan[key]}
            onChange={event => {
              const value = Number(event.target.value);
              setBody(current => current.scan ? { ...current, scan: { ...current.scan, [key]: value } } : current);
            }} />
        </label>;
      })}
      <button type="button" className="text-button" disabled={busy || !initial}
        onClick={() => setBody(current => ({ ...current, scan: current.initialScan }))}>Pulihkan hasil pindai</button>
      <button type="button" className="text-button" onClick={() => {
        cancel();
        setBody(({ height, weight }) => ({ height, weight }));
      }}>Hapus hasil pindai</button>
    </>}
  </details>;
}
