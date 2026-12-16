"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircleIcon, PrinterIcon, SuitcaseRollingIcon } from "@phosphor-icons/react";
import { Thumbnail } from "@/components/outfit-art";
import { OutfitPreview } from "@/features/avatar/outfit-preview";
import { useGuestWardrobe } from "@/features/wardrobe/guest-wardrobe";
import { fitsContext, generateOutfits, requiredSlots, slotNames, styleNames, weatherNames,
  type Item, type Selection, type Style, type Weather } from "@/features/styling/engine";
import { eligible, emptyTrip, packing, resolveActivity, reviseTrip, type Activity } from "@/features/styling/packing";

const format = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const describeDate = (date: string) => format.format(new Date(date + "T00:00:00Z"));

export function Planner({ owner, accountItems }: { owner: string | null; accountItems?: Item[] }) {
  const { items, trip: saved, setTrip } = useGuestWardrobe();
  const trip = saved?.owner === owner ? saved : emptyTrip(owner);
  const wardrobe = eligible(accountItems ?? items);
  const { rows, list, total, packed, ready } = packing(trip, wardrobe);
  const start = trip.prefill && resolveActivity(trip.prefill, wardrobe);
  const [date, setDate] = useState("");
  const [label, setLabel] = useState("");
  const [style, setStyle] = useState<Style>(trip.prefill?.style ?? "casual");
  const [weather, setWeather] = useState<Weather>(trip.prefill?.weather ?? "tropical");
  const [picks, setPicks] = useState<Selection>(() => start?.complete ? Object.fromEntries(start.pieces.map(item => [item.slot, item.id])) : {});
  const [editing, setEditing] = useState("");
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState(!start ? "" : start.complete
    ? "Pilihan outfit sudah diterapkan." : "Isi lemari berubah. Periksa pilihan baru sebelum menyimpan.");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);

  // Prefer items already going in the bag when otherwise equally suitable.
  const used = new Set(list.map(line => line.item.id));
  const ordered = [...wardrobe].sort((a, b) => Number(used.has(b.id)) - Number(used.has(a.id)));
  const locked = { ...picks };
  for (const item of ordered) {
    if (used.has(item.id) && requiredSlots(weather).includes(item.slot) && fitsContext(item, style, weather)) {
      locked[item.slot] ??= item.id;
    }
  }
  const result = generateOutfits({ items: ordered, style, weather, budget: 0, locked });
  const selection = result.outfits[0]?.items ?? [];
  function resetSelection() {
    setPicks({});
    setError("");
    setMessage("");
  }
  function finish() {
    resetSelection();
    setLabel("");
    setEditing("");
    setPreview(false);
  }
  function edit(entry: Activity, pieces: Item[]) {
    setEditing(entry.id);
    setDate(entry.date);
    setStyle(entry.style);
    setWeather(entry.weather);
    setLabel(entry.label);
    setError("");
    setMessage("");
    setPicks(Object.fromEntries(pieces.filter(item => requiredSlots(entry.weather).includes(item.slot)
      && fitsContext(item, entry.style, entry.weather)).map(item => [item.slot, item.id])));
    document.getElementById("trip-activity")?.focus();
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!trip.destination.trim() || !date || !label.trim()) return setError("Isi tujuan, tanggal dan nama kegiatan.");
    if (!selection.length) return setError("Lengkapi pilihan pakaian terlebih dahulu.");
    if (!editing && rows.length >= 60) return setError("Maksimal 60 kegiatan. Hapus kegiatan yang tidak diperlukan.");
    const entry = { id: editing || crypto.randomUUID(), label: label.trim(), date, style, weather,
      ids: selection.map(item => item.id) };
    setConfirm(false);
    setTrip(reviseTrip(trip, entry));
    finish();
    setMessage(entry.label + (editing ? " diperbarui." : " ditambahkan."));
  }
  function changeBag(id: string, quantity: number, packed: boolean) {
    setTrip({ ...trip, bags: { ...trip.bags, [id]: { quantity, packed } } });
  }
  return <>
    <div className="trip-banner">
      <SuitcaseRollingIcon size={34} />
      <div><strong>{trip.destination.trim() || "Tujuan perjalanan"}</strong>
        <p>{rows.length} kegiatan · {list.length} item unik · {total} barang bawaan</p>
      </div>
      <div className="trip-progress" role="status">
        {ready && <CheckCircleIcon size={21} weight="fill" />}
        {ready ? "Semua sudah dikemas" : packed + " dari " + total + " dikemas"}
        <progress value={packed} max={total || 1} aria-label="Progres packing" />
      </div>
    </div>
    <p className="trip-note">Rencana hanya ada di tab ini dan hilang saat dimuat ulang. Cetak atau simpan sebagai PDF sebelum keluar.</p>
    <nav className="trip-jumps" aria-label="Bagian perjalanan">
      <a href="#activity">Kegiatan</a><a href="#schedule">Jadwal</a><a href="#packing">Packing ({total})</a>
    </nav>
    <div className="trip-layout">
      <form id="activity" className="panel trip-form" aria-label="Jadwal perjalanan" onSubmit={submit}>
        <h2>{editing ? "Edit kegiatan" : "Tambah kegiatan"}</h2>
        <label>Tujuan perjalanan<input required maxLength={64} placeholder="Contoh Bandung" value={trip.destination}
          onChange={e => setTrip({ ...trip, destination: e.target.value })} /></label>
        <label>Nama kegiatan<input id="trip-activity" required maxLength={64} placeholder="Jalan sore" value={label}
          onChange={e => { setLabel(e.target.value); setMessage(""); }} /></label>
        <label>Tanggal kegiatan<input type="date" required value={date} min="1900-01-01" max="9999-12-31" onChange={e => setDate(e.target.value)} /></label>
        <div className="trip-pair">
          <label>Gaya<select value={style} onChange={e => { setStyle(e.target.value as Style); resetSelection(); }}>
            {Object.entries(styleNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <label>Cuaca manual<select value={weather} onChange={e => { setWeather(e.target.value as Weather); resetSelection(); }}>
            {Object.entries(weatherNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
        </div>
        <p>Cuaca kamu tentukan sendiri. Prakiraan otomatis belum tersedia. {weather === "cool" ? "Tambahkan outer untuk lapisan luar." : "Gunakan tiga bagian dasar."}</p>
        {result.error ? <div className="trip-empty">
          <p>{result.error}</p>
          <Link className="text-button" prefetch={false} href="/studio">Buka Studio 3D</Link>
        </div> : <>
          <div className="trip-choices">
            {requiredSlots(weather).map(slot => {
              const current = selection.find(item => item.slot === slot)!;
              return <label key={slot}><Thumbnail item={current} /><span>{slotNames[slot]}
                <select aria-label={slotNames[slot]} value={current.id} onChange={e => {
                  setPicks({ ...Object.fromEntries(selection.map(item => [item.slot, item.id])), [slot]: e.target.value });
                  setMessage("");
                }}>
                  {ordered.filter(item => item.slot === slot && fitsContext(item, style, weather)).map(item =>
                    <option key={item.id} value={item.id}>{item.name}{used.has(item.id) ? " · sudah dibawa" : ""}</option>)}
                </select>
              </span></label>;
            })}
          </div>
          <button type="button" className="text-button" aria-expanded={preview} onClick={() => setPreview(!preview)}>
            {preview ? "Tutup pratinjau" : "Coba outfit di 3D"}
          </button>
          {preview && <OutfitPreview items={selection} startIn3D demo={false} shoesLocked={false} />}
        </>}
        {error && <p role="alert" className="error-message">{error}</p>}
        <button className="button primary" disabled={!selection.length}>{editing ? "Simpan kegiatan" : "Masukkan ke jadwal"}</button>
        {editing && <button className="text-button" type="button" onClick={finish}>Batalkan edit</button>}
        {message && <p role="status">{message}</p>}
      </form>
      <div className="trip-results">
        <section className="panel" id="schedule">
          <h2>Jadwal outfit</h2>
          {!rows.length && <p>Pilih kegiatan pertama. Outfit akan diurutkan sesuai tanggal.</p>}
          {rows.map(({ entry, pieces, complete }) => <article key={entry.id} className="trip-row">
            <time dateTime={entry.date}>{describeDate(entry.date)}</time>
            <h3>{entry.label}</h3>
            <p>{styleNames[entry.style]} · {weatherNames[entry.weather]} (manual)</p>
            <div className="trip-pieces">{pieces.map(item => <span key={item.id}><Thumbnail item={item} />{item.name}</span>)}</div>
            {!complete && <p className="error-message">Isi lemari berubah. Edit kegiatan untuk melengkapi outfit.</p>}
            <div className="form-actions">
              {complete && <button className="text-button" aria-label={"Coba lagi outfit " + entry.label}
                onClick={() => { edit(entry, pieces); setEditing(""); setLabel(""); setDate(""); setPreview(true); }}>
                Pakai ulang
              </button>}
              <button className="text-button" aria-label={"Edit kegiatan " + entry.label} onClick={() => edit(entry, pieces)}>Edit</button>
              <button className="text-button" aria-label={"Hapus kegiatan " + entry.label}
                onClick={() => {
                  setTrip(reviseTrip(trip, entry.id));
                  if (editing === entry.id) finish();
                  setMessage(entry.label + " dihapus.");
                }}>Hapus</button>
            </div>
          </article>)}
        </section>
        <section className="panel" id="packing" aria-label="Daftar packing">
          <h2>Daftar packing</h2>
          <p>Item yang dipakai ulang dihitung sekali. Tambah jumlah untuk membawa cadangan.</p>
          {list.map(({ item, quantity, uses, packed }) => <div className="bag-line" key={item.id}>
            <label><input type="checkbox" aria-label={"Sudah dikemas " + item.name} checked={packed}
              onChange={e => changeBag(item.id, quantity, e.target.checked)} />
              <span>{item.name}<small>{uses} kali dipakai</small></span></label>
            <div className="bag-count">
              <button aria-label={"Kurangi jumlah " + item.name} disabled={quantity === 1}
                onClick={() => changeBag(item.id, quantity - 1, false)}>−</button>
              <span>{quantity}</span>
              <button aria-label={"Tambah jumlah " + item.name} disabled={quantity === 20}
                onClick={() => changeBag(item.id, quantity + 1, false)}>+</button>
            </div>
          </div>)}
          {!!rows.length && <div className="form-actions">
            <button className="button secondary" onClick={() => window.print()}><PrinterIcon />Cetak daftar</button>
            <button className="text-button" onClick={() => setConfirm(!confirm)}>{confirm ? "Batal" : "Kosongkan rencana"}</button>
            {confirm && <button className="text-button" onClick={() => {
              setTrip(null); setConfirm(false); setDate(""); finish();
            }}>Ya, hapus semua kegiatan</button>}
          </div>}
        </section>
      </div>
    </div>
  </>;
}
