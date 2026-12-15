"use client";

import { useRef, useState } from "react";
import { ArrowClockwiseIcon, CameraPlusIcon, UploadSimpleIcon, XIcon } from "@phosphor-icons/react";
import { changeAccountWardrobe } from "@/server/wardrobe-actions";
import { BodyControls } from "../avatar/body-controls";
import type { Item } from "../styling/engine";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";
import { cuts, defaultFit, fileTypes, slotFor, type Cut, type PhotoFit } from "./analyze";
import { PhotoThumb, usePhotos } from "./photos";

export function ChoosePhoto({ label, side = "front", onReady, className = "upload-photo" }: {
  label: string; side?: "front" | "back"; onReady?: () => void; className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { load, pending } = usePhotos();
  return <>
    <input hidden ref={input} aria-label={label} type="file" accept={fileTypes} onChange={async event => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file && await load(file, side)) onReady?.();
    }} />
    <button type="button" className={className} disabled={pending} onClick={() => input.current?.click()}>
      {side === "front" ? <UploadSimpleIcon size={19} /> : <CameraPlusIcon size={19} />}
      {pending ? "Membaca foto…" : label}
    </button>
  </>;
}

export function fittingItem(fit: PhotoFit): Item {
  return {
    id: fit.id, color: fit.front.color, name: cuts[fit.cut] + " dari foto",
    slot: slotFor(fit.cut), source: "wardrobe", available: true, price: null,
    styles: ["casual", "smart-casual"], weather: ["tropical", "cool"],
  };
}

export function PhotoEditor({ owner, wardrobe, blocked, onAdd, fit }: {
  owner: string | null; wardrobe: Item[]; blocked: boolean; fit: PhotoFit; onAdd: (item: Item, saved?: Item[]) => void;
}) {
  const photos = usePhotos();
  const { setItems } = useGuestWardrobe();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const item = fittingItem(fit);
  const [target, setTarget] = useState("");
  const compatible = wardrobe.filter(record => record.slot === item.slot);
  const existing = compatible.find(record => record.id === target);
  const bottom = item.slot === "bottom";
  const cropKey = fit.side === "back" ? "backCrop" : "frontCrop";
  const settings = { ...fit[cropKey], width: fit.width, length: fit.length };
  const reset = (cut: Cut) => photos.setDraft({ ...defaultFit(fit.front, cut), id: fit.id, back: fit.back, side: fit.side });
  async function commit() {
    if (saving || blocked || photos.pending) return;
    if (existing) {
      onAdd(existing);
      photos.save(existing.id);
      return;
    }
    if (wardrobe.length >= 40) return photos.setError("Lemari penuh. Hapus satu item di stylist terlebih dahulu.");
    const record = { ...item, name: name.trim() || item.name };
    setSaving(true);
    try {
      if (owner) {
        const result = await changeAccountWardrobe(owner, { kind: "add", item: record });
        if ("error" in result) return photos.setError(result.error);
        onAdd(record, result.items);
      } else {
        setItems(old => [...old, record]);
        onAdd(record);
      }
      photos.save(record.id);
    } catch {
      photos.setError("Belum tersimpan. Coba lagi tanpa menutup tab.");
    } finally {
      setSaving(false);
    }
  }
  return <>
    <section className="photo-editor" aria-label="Atur foto pakaian">
      <div className="rail-title"><h2>Coba dari foto</h2>
        <button type="button" disabled={saving} className="icon-action" aria-label="Batalkan foto" onClick={photos.cancel}><XIcon /></button>
      </div>
      <fieldset disabled={saving || photos.pending}>
        <div className="photo-sources">
          <div><button type="button" className="photo-side" aria-pressed={fit.side === "front"}
            onClick={() => photos.setDraft({ ...fit, side: "front" })}><PhotoThumb image={fit.front} label="Foto depan" /></button><ChoosePhoto label="Ganti depan" /></div>
          <div>{fit.back ? <button type="button" className="photo-side" aria-pressed={fit.side === "back"}
            onClick={() => photos.setDraft({ ...fit, side: "back" })}><PhotoThumb image={fit.back} label="Foto belakang" /></button> : <CameraPlusIcon size={32} />}
            <ChoosePhoto label={fit.back ? "Ganti belakang" : "Foto belakang"} side="back" />
            {fit.back && <button className="remove-reverse" aria-label="Hapus foto belakang" onClick={() => photos.setDraft({ ...fit, side: "front", back: undefined })}><XIcon /></button>}
          </div>
        </div>
        <p>{fit.front.segmented ? "Periksa potongan dan motif di manekin." : "Latar kurang jelas. Coba foto pakaian terbentang di alas polos yang kontras."} {fit.back ? "Pilih foto untuk mengatur motif tiap sisi." : "Tanpa foto belakang, sisi itu memakai warna dasar."}</p>
        <label>Potongan 3D<select value={fit.cut} onChange={event => { setTarget(""); reset(event.target.value as Cut); }}>
          {Object.entries(cuts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        {compatible.length > 0 && <label>Terapkan foto ke<select value={existing?.id ?? ""} onChange={event => setTarget(event.target.value)}>
          <option value="">Pakaian baru</option>
          {compatible.map(record => <option value={record.id} key={record.id}>{record.name}</option>)}
        </select></label>}
        {!existing && <label>Nama pakaian<input placeholder={item.name} maxLength={60} value={name} onChange={event => setName(event.target.value)} /></label>}
        <details className="photo-measures"><summary>Atur ukuran tubuh</summary><BodyControls /></details>
        <div className="rail-title"><h3>Bentuk &amp; motif</h3>
          <button className="icon-action" aria-label="Reset bentuk dan motif" onClick={() => reset(fit.cut)}><ArrowClockwiseIcon /></button>
        </div>
        {([
          ["width", "Lebar potongan", 100, bottom ? 135 : 116],
          ["length", "Panjang pakaian", bottom ? 98 : 96, bottom ? 102 : 116],
          ["scale", "Skala motif", 60, 180], ["x", "Geser horizontal", -40, 40], ["y", "Geser vertikal", -40, 40],
        ] as const).map(([key, label, min, max]) => <label key={key} className="fit-range">
          <span>{label}<span aria-hidden="true">{settings[key]}%</span></span>
          <input type="range" min={min} max={max} value={settings[key]} aria-label={label}
            onChange={event => {
              const value = Number(event.target.value);
              photos.setDraft(key === "width" || key === "length"
                ? { ...fit, [key]: value }
                : { ...fit, [cropKey]: { ...fit[cropKey], [key]: value } });
            }} />
        </label>)}
        <p>Potongan memakai model serupa. Bentuk dan ukuran bisa berbeda dari aslinya.</p>
      </fieldset>
    </section>
    <div className="room-next">
      <p>{existing ? "Foto akan menggantikan tampilan item di tab ini sampai dimuat ulang. Data lemari tetap sama." : owner ? "Hanya nama, warna dan atribut pakaian masuk akun. Foto hilang saat dimuat ulang." : "Foto dan lemari tamu hanya ada di tab ini sampai dimuat ulang."}</p>
      {blocked && <div role="alert">Kategori ini terkunci. Batalkan foto dan lepas kunci di panel Outfit.</div>}
      {photos.error && <div role="alert">{photos.error}</div>}
      <button className="continue" disabled={saving || photos.pending || blocked} onClick={commit}>{saving ? "Menyimpan…" : existing ? "Pakai di tab ini" : "Simpan ke lemari"}</button>
    </div>
  </>;
}
