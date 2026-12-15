import { useRef, useState, type FormEvent } from "react";
import { CheckIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { garmentColors, slots, slotNames, type Item, type Slot } from "../styling/engine";
import { changeAccountWardrobe } from "@/server/wardrobe-actions";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";

const suggestions = { top: "Kemeja biru", bottom: "Jeans gelap", shoes: "Sneakers putih", outer: "Jaket denim" };

export function AddGarment({ owner, count, onAdd, initial }: {
  owner: string | null; count: number; initial: Slot; onAdd: (item: Item, saved?: Item[]) => void;
}) {
  const { setItems } = useGuestWardrobe();
  const modal = useRef<HTMLDialogElement>(null);
  const [slot, setSlot] = useState<Slot>(initial);
  const [color, setColor] = useState(garmentColors.putih);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name") ?? "").trim();
    if (!name || name.length > 60) return setError("Isi nama pakaian, maksimal 60 karakter.");
    if (count >= 40) return setError("Lemari penuh. Kelola 40 item di stylist terlebih dahulu.");
    const item: Item = {
      id: crypto.randomUUID(), name, slot, color, source: "wardrobe", price: null, available: true,
      styles: ["casual", "smart-casual"], weather: ["tropical", "cool"],
    };
    setPending(true);
    try {
      if (owner) {
        const result = await changeAccountWardrobe(owner, { kind: "add", item });
        if ("error" in result) return setError(result.error);
        onAdd(item, result.items);
      } else {
        setItems(old => [...old, item]);
        onAdd(item);
      }
      form.reset();
      setColor(garmentColors.putih);
      modal.current?.close();
    } catch {
      setError("Belum tersimpan. Coba lagi tanpa menutup tab.");
    } finally {
      setPending(false);
    }
  }

  return <>
    <button className="add-piece" aria-label="Tambah pakaian" onClick={() => {
      setSlot(initial); setError(""); modal.current?.showModal();
    }}><PlusIcon size={17} weight="bold" />Tambah</button>
    <dialog className="piece-dialog" ref={modal} aria-labelledby="add-title" onCancel={event => { if (pending) event.preventDefault(); }}>
      <form onSubmit={add}>
        <div className="rail-title"><h2 id="add-title">Tambah pakaian</h2>
          <button type="button" className="icon-action" disabled={pending} aria-label="Tutup" onClick={() => modal.current?.close()}><XIcon /></button>
        </div>
        <p>{owner ? "Pakaian akan disimpan ke lemarimu." : "Lemari tamu akan kosong saat tab dimuat ulang atau ditutup."} Bentuk mengikuti model serupa.</p>
        <label>Kategori<select value={slot} onChange={event => setSlot(event.target.value as Slot)}>
          {slots.map(key => <option key={key} value={key}>{slotNames[key]}</option>)}
        </select></label>
        <label>Nama pakaian<input name="name" maxLength={60} placeholder={suggestions[slot]} required /></label>
        <fieldset><legend>Warna</legend>
          <div className="palette">{Object.entries(garmentColors).map(([label, value]) =>
            <button key={label} type="button" title={label} aria-label={label} aria-pressed={value === color}
              onClick={() => setColor(value)}><span style={{ background: value }}>{color === value && <CheckIcon weight="bold" />}</span></button>)}</div>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <button className="continue" disabled={pending}>{pending ? "Menyimpan…" : "Simpan dan pakai"}</button>
      </form>
    </dialog>
  </>;
}
