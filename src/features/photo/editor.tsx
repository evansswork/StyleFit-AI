"use client";

import { useRef, useState } from "react";
import { ArrowClockwiseIcon, ArrowBendUpLeftIcon, ArrowBendUpRightIcon, CameraPlusIcon, UploadSimpleIcon, XIcon } from "@phosphor-icons/react";
import { changeAccountWardrobe } from "@/server/wardrobe-actions";
import { fabrics, type Fabric } from "../avatar/drape";
import { garmentSize, textiles, type Textile } from "../avatar/garment-size";
import { silhouette } from "../avatar/measurements";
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
  const { setItems, body } = useGuestWardrobe();
  const { fullness, stature } = silhouette(body);
  const size = garmentSize(fit, fullness, body.scan, stature);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const item = fittingItem(fit);
  const [target, setTarget] = useState(photos.editing ?? "");
  const gesture = useRef(0);
  const compatible = wardrobe.filter(record => record.slot === item.slot);
  const existing = compatible.find(record => record.id === target);
  const missing = !!photos.editing && !existing;
  const bottom = item.slot === "bottom";
  const cropKey = fit.side === "back" ? "backCrop" : "frontCrop";
  const settings = { ...fit, ...fit[cropKey] };
  const reset = (cut: Cut) => photos.change({ ...defaultFit(fit.front, cut), id: fit.id, back: fit.back, side: fit.side });
  async function commit() {
    if (saving || blocked || photos.pending || missing) return;
    if (existing) {
      if (!photos.editing) onAdd(existing);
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
      <div className="rail-title"><h2>{photos.editing ? "Edit foto" : "Coba dari foto"}</h2>
        <button type="button" disabled={saving} className="icon-action" aria-label="Batalkan foto" onClick={photos.cancel}><XIcon /></button>
      </div>
      {photos.editing && <p className="editing-name">{existing?.name}</p>}
      <fieldset disabled={saving || photos.pending || missing}>
        <div className="photo-sources">
          <div><button type="button" className="photo-side" aria-pressed={fit.side === "front"}
            onClick={() => photos.setDraft({ ...fit, side: "front" })}><PhotoThumb image={fit.front} label="Foto depan" /></button><ChoosePhoto label="Ganti depan" /></div>
          <div>{fit.back ? <button type="button" className="photo-side" aria-pressed={fit.side === "back"}
            onClick={() => photos.setDraft({ ...fit, side: "back" })}><PhotoThumb image={fit.back} label="Foto belakang" /></button> : <CameraPlusIcon size={32} />}
            <ChoosePhoto label={fit.back ? "Ganti belakang" : "Foto belakang"} side="back" />
            {fit.back && <button className="remove-reverse" aria-label="Hapus foto belakang" onClick={() => photos.change({ ...fit, side: "front", back: undefined })}><XIcon /></button>}
          </div>
        </div>
        <p>{fit.front.segmented ? "Periksa potongan dan motif di manekin." : "Latar kurang jelas. Coba foto pakaian terbentang di alas polos yang kontras."} {fit.back ? "Pilih foto untuk mengatur motif tiap sisi." : "Tanpa foto belakang, sisi itu memakai warna dasar."}</p>
        <label>Potongan 3D<select value={fit.cut} onChange={event => {
          const next = event.target.value as Cut;
          if (slotFor(next) !== item.slot) setTarget("");
          reset(next);
        }}>
          {Object.entries(cuts).filter(([key]) => !photos.editing || slotFor(key as Cut) === item.slot).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        {!photos.editing && compatible.length > 0 && <label>Terapkan foto ke<select value={existing?.id ?? ""} onChange={event => setTarget(event.target.value)}>
          <option value="">Pakaian baru</option>
          {compatible.map(record => <option value={record.id} key={record.id}>{record.name}</option>)}
        </select></label>}
        {!existing && !photos.editing && <label>Nama pakaian<input placeholder={item.name} maxLength={60} value={name} onChange={event => setName(event.target.value)} /></label>}
        <details className="photo-measures"><summary>Atur ukuran tubuh</summary><BodyControls /></details>
        <div className="rail-title"><h3>Bentuk &amp; motif</h3>
          <div className="edit-actions">
            <button type="button" className="icon-action" aria-label="Urungkan perubahan" disabled={!photos.canUndo}
              onClick={() => photos.travel("undo")}><ArrowBendUpLeftIcon /></button>
            <button type="button" className="icon-action" aria-label="Ulangi perubahan" disabled={!photos.canRedo}
              onClick={() => photos.travel("redo")}><ArrowBendUpRightIcon /></button>
            <button type="button" className="icon-action" aria-label="Reset bentuk dan motif" onClick={() => reset(fit.cut)}><ArrowClockwiseIcon /></button>
          </div>
        </div>
        <div className="switcher drape-compare" role="group" aria-label="Bandingkan bentuk 3D">
          <button type="button" aria-pressed={!!fit.plain} onClick={() => photos.change({ ...fit, plain: true })}>Model dasar</button>
          <button type="button" aria-pressed={!fit.plain} onClick={() => photos.change({ ...fit, plain: false })}>Ikuti foto</button>
        </div>
        <fieldset className="drape-preset" disabled={fit.plain}>
          <legend>Ukuran &amp; karakter kain</legend>
          <p>Ukur saat pakaian dibentangkan. {bottom ? "Ukur pinggang dari sisi ke sisi dan panjang dari ban pinggang ke ujung kaki." : "Ukur lebar dari ketiak ke ketiak dan panjang dari bahu ke kelim."}</p>
          {(["flatWidth","totalLength"] as const).map(field => {
            const width = field === "flatWidth";
            const min = width ? (bottom ? 25 : 30) : (bottom ? 75 : 40);
            const max = width ? 85 : 125;
            return <label key={field}>{width ? (bottom ? "Lebar ban pinggang" : "Lebar dada datar") : "Panjang total"} (cm)
              <select value={fit[field] ?? ""} onChange={event =>
                photos.change({ ...fit, [field]: Number(event.target.value) || undefined })}>
                <option value="">Ikuti bentuk foto</option>
                {Array.from({length: max-min+1}, (_,i) => <option key={i} value={min+i}>{min+i} cm</option>)}
              </select>
            </label>;
          })}
          <label>Jenis bahan<select value={fit.textile ?? ""} onChange={event => {
            const textile = event.target.value as Textile | "";
            photos.change({ ...fit, textile: textile || undefined, fabric: textile ? textiles[textile].fabric : fit.fabric });
          }}>
            <option value="">Atur sendiri</option>
            {Object.entries(textiles).map(([key,value]) => <option key={key} value={key}>{value.name}</option>)}
          </select></label>
          {fit.flatWidth && <p role="status">Perkiraan pada tubuh ini · {size.gap < -.06 ? "lebih ketat" : size.gap > .08 ? "lebih longgar" : "mendekati potongan dasar"}. Simulasi dibatasi oleh model 3D.</p>}
          <div className="switcher">
            {(Object.keys(fabrics) as Fabric[]).map(key => <button type="button" key={key}
              aria-pressed={fit.fabric === key} onClick={() => photos.change({ ...fit, fabric: key, textile: undefined })}>{fabrics[key].name}</button>)}
          </div>
          <p>{fit.front.contour ? "Bentuk awal mengikuti kontur foto." : "Bentuk awal mengikuti model studio."} Pilih kelenturan bahan untuk memperkirakan jatuh kain.</p>
        </fieldset>
        {fit.cut === "Shirt" && (fit.front.buttons?.length
          ? <button className="lock-button" type="button" disabled={fit.plain} aria-pressed={fit.buttons}
            onClick={() => photos.change({ ...fit, buttons: !fit.buttons })}>
            Kancing 3D ({fit.front.buttons.length}) · {fit.buttons ? "Aktif" : "Nonaktif"}
          </button>
          : <p>Kancing belum terdeteksi. Gunakan foto depan dengan deretan kancing yang kontras.</p>)}
        {fit.cut === "Tee" && <label className="collar-color">Warna kerah
          <input type="color" value={fit.collarColor} disabled={fit.plain}
            onChange={event => photos.change({ ...fit, collarColor: event.target.value })} />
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
          <span>{label}<span aria-hidden="true">{key === "width" && fit.flatWidth ? fit.flatWidth+" cm" : key === "length" && fit.totalLength ? fit.totalLength+" cm" : settings[key]+"%"}</span></span>
          <input type="range" disabled={(fit.plain && key !== "scale" && key !== "x" && key !== "y") || (key === "width" && !!fit.flatWidth) || (key === "length" && !!fit.totalLength)} min={min} max={max} value={settings[key]} aria-label={label}
            onPointerDown={() => gesture.current++} onKeyDown={() => gesture.current++}
            onChange={event => {
              const value = Number(event.target.value);
              photos.change(key !== "scale" && key !== "x" && key !== "y"
                ? { ...fit, [key]: value }
                : { ...fit, [cropKey]: { ...fit[cropKey], [key]: value } }, fit.side + key + gesture.current);
            }} />
        </label>)}
        <p>Jatuh kain dihitung saat ukuran atau bahan berubah. Bentuk dan ukuran asli bisa berbeda.</p>
      </fieldset>
    </section>
    <div className="room-next">
      <p>{existing ? "Foto akan menggantikan tampilan item di tab ini sampai dimuat ulang. Data lemari tetap sama." : owner ? "Hanya nama, warna dan atribut pakaian masuk akun. Foto hilang saat dimuat ulang." : "Foto dan lemari tamu hanya ada di tab ini sampai dimuat ulang."}</p>
      {missing && <div role="alert">Item tidak tersedia. Batalkan perubahan lalu buka lemari lagi.</div>}
      {blocked && <div role="alert">Kategori ini terkunci. Batalkan foto dan lepas kunci di panel Outfit.</div>}
      {photos.error && <div role="alert">{photos.error}</div>}
      <button className="continue" disabled={saving || photos.pending || blocked || missing} onClick={commit}>{saving ? "Menyimpan…" : photos.editing ? "Simpan perubahan" : existing ? "Pakai di tab ini" : "Simpan ke lemari"}</button>
    </div>
  </>;
}
