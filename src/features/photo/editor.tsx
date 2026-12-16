"use client";

import { useRef, useState } from "react";
import { ArrowClockwiseIcon, CameraPlusIcon, UploadSimpleIcon, XIcon } from "@phosphor-icons/react";
import { changeAccountWardrobe } from "@/server/wardrobe-actions";
import { fabrics, type Fabric } from "../avatar/drape";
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
  const settings = { ...fit, ...fit[cropKey] };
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
        <div className="switcher drape-compare" role="group" aria-label="Bandingkan bentuk 3D">
          <button type="button" aria-pressed={!!fit.plain} onClick={() => photos.setDraft({ ...fit, plain: true })}>Model dasar</button>
          <button type="button" aria-pressed={!fit.plain} onClick={() => photos.setDraft({ ...fit, plain: false })}>Ikuti foto</button>
        </div>
        <fieldset className="drape-preset" disabled={fit.plain}>
          <legend>Karakter kain</legend>
          <div className="switcher">
            {(Object.keys(fabrics) as Fabric[]).map(key => <button type="button" key={key}
              aria-pressed={fit.fabric === key} onClick={() => photos.setDraft({ ...fit, fabric: key })}>{fabrics[key].name}</button>)}
          </div>
          <p>{fit.front.contour ? "Bentuk awal mengikuti kontur foto." : "Bentuk awal mengikuti model studio."} Pilih kelenturan bahan untuk memperkirakan jatuh kain.</p>
        </fieldset>
        {fit.cut === "Shirt" && (fit.front.buttons?.length
          ? <button className="lock-button" type="button" disabled={fit.plain} aria-pressed={fit.buttons}
            onClick={() => photos.setDraft({ ...fit, buttons: !fit.buttons })}>
            Kancing 3D ({fit.front.buttons.length}) · {fit.buttons ? "Aktif" : "Nonaktif"}
          </button>
          : <p>Kancing belum terdeteksi. Gunakan foto depan dengan deretan kancing yang kontras.</p>)}
        {fit.cut === "Tee" && <label className="collar-color">Warna kerah
          <input type="color" value={fit.collarColor} disabled={fit.plain}
            onChange={event => photos.setDraft({ ...fit, collarColor: event.target.value })} />
        </label>}
        {([
          ...(fit.cut === "Tee" ? [["collar", "Tinggi kerah", 0, 100]] as const : []),
          ["folds", "Intensitas lipatan", 0, 150],
          ["width", "Lebar potongan", 100, bottom ? 135 : 116],
          ["length", "Panjang pakaian", bottom ? 98 : 96, bottom ? 102 : 116],
          ["flare", bottom ? "Lebar ujung kaki" : "Lebar bawah baju", bottom ? 92 : 96, bottom ? 140 : 118],
          ...(!bottom ? [
            ["shoulder", "Lebar bahu", 100, 109],
            ["waist", "Lebar pinggang", 96, 112],
            ["curve", "Lengkung bawah", -6, 6],
            ["sleeve", "Lebar lengan", 100, 125],
            ["cuff", "Panjang lengan", fit.cut === "Tee" ? 96 : 97, fit.cut === "Tee" ? 145 : 104],
          ] as const : []),
          ["scale", "Skala motif", 60, 180], ["x", "Geser horizontal", -40, 40], ["y", "Geser vertikal", -40, 40],
        ] as const).map(([key, label, min, max]) => <label key={key} className="fit-range">
          <span>{label}<span aria-hidden="true">{settings[key]}%</span></span>
          <input type="range" disabled={fit.plain && key !== "scale" && key !== "x" && key !== "y"} min={min} max={max} value={settings[key]} aria-label={label}
            onChange={event => {
              const value = Number(event.target.value);
              photos.setDraft(key !== "scale" && key !== "x" && key !== "y"
                ? { ...fit, [key]: value }
                : { ...fit, [cropKey]: { ...fit[cropKey], [key]: value } });
            }} />
        </label>)}
        <p>Pratinjau statis pada potongan serupa. Lipatan dan ukuran asli bisa berbeda.</p>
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
