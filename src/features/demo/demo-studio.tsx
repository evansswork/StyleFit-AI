"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRightIcon, ArrowUpRightIcon, CheckIcon, CloudIcon, CoatHangerIcon,
  LockKeyIcon, LockKeyOpenIcon, PersonIcon, SlidersHorizontalIcon, SunIcon,
  SwapIcon, PencilSimpleIcon, TrashIcon,
} from "@phosphor-icons/react";
import { SiteHeader } from "@/components/site-header";
import { BodyControls } from "../avatar/body-controls";
import { Thumbnail } from "@/components/outfit-art";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";
import { fitsContext, slotNames, slots, type Item, type Selection, type Style, type Weather } from "../styling/engine";
import { changeDemoContext, demoHref, demoItems, preset, type DemoState } from "./data";
import { ChoosePhoto, fittingItem, PhotoEditor } from "../photo/editor";
import { PhotoThumb, usePhotos } from "../photo/photos";
import { AddGarment } from "./add-garment";
import { Stage } from "./stage";

const initialDemo: DemoState = {
  style: "casual", weather: "cool", locked: [],
  selected: { ...preset("casual", "cool"), bottom: "trousers-sand" },
};
const categories = ["all", "top", "outer", "bottom", "shoes"] as const;
const panels = [
  { id: "collection", label: "Lemari", icon: CoatHangerIcon },
  { id: "body", label: "Tubuh", icon: PersonIcon },
  { id: "outfit", label: "Outfit", icon: SlidersHorizontalIcon },
] as const;

type Account = { id: string; name: string; items: Item[]; preferences?: { style: Style; weather: Weather } };
export function DemoStudio({ account, accountsEnabled, unavailable }: {
  account: Account | null; accountsEnabled: boolean; unavailable: boolean;
}) {
  const { items: guestItems, setStudioDraft } = useGuestWardrobe();
  const [saved, setSaved] = useState(account?.items ?? []);
  const wardrobe = account ? saved : guestItems;
  const [own, setOwn] = useState(wardrobe.length > 0);
  const [demo, setDemo] = useState(initialDemo);
  const [personal, setPersonal] = useState<DemoState>(() => ({
    style: account?.preferences?.style ?? "casual", weather: wardrobe.some(item => item.slot === "outer") ? "cool" : "tropical",
    locked: [], selected: Object.fromEntries(wardrobe.map(item => [item.slot, item.id])),
  }));
  const state = own ? personal : demo;
  const setState = own ? setPersonal : setDemo;
  const [panel, setPanel] = useState<string>("collection");
  const [category, setCategory] = useState<typeof categories[number]>("all");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);
  const collection = own ? wardrobe : demoItems.filter(item => fitsContext(item, demo.style, demo.weather));
  const filtered = collection.filter(item => category === "all" || item.slot === category);
  const worn = slots.flatMap(slot => collection.filter(item => item.id === state.selected[slot]));
  const owner = account?.id ?? null;
  const photos = usePhotos();
  const trial = photos.draft && fittingItem(photos.draft);
  const blocked = !!trial && personal.locked.includes(trial.slot);
  const current = own ? worn : wardrobe.filter(item => personal.selected[item.slot] === item.id);
  const preview = trial && !blocked ? [
    ...current.filter(item => item.slot !== trial.slot &&
      !(trial.slot === "top" && item.slot === "outer" && !personal.locked.includes("outer"))),
    trial,
  ] : worn;

  function changeContext(style: Style, weather: Weather) {
    if (demo.style === style && demo.weather === weather) return;
    const result = changeDemoContext(demo, style, weather);
    if (result.error) return setMessage(result.error);
    setDemo(result.state);
    setCategory("all");
    setMessage("Outfit contoh diperbarui.");
  }
  function wear(item: Item) {
    if (state.locked.includes(item.slot)) return setMessage("Lepaskan kunci " + slotNames[item.slot].toLowerCase() + " terlebih dahulu.");
    const selected = { ...state.selected, [item.slot]: item.id };
    if (own && state.selected[item.slot] === item.id) delete selected[item.slot];
    setState({ ...state, selected, weather: selected.outer ? "cool" : "tropical" });
    setMessage(item.name + (selected[item.slot] ? " dipakai." : " dilepas."));
  }
  function swap(item: Item) {
    const options = collection.filter(option => option.slot === item.slot);
    const index = options.findIndex(option => option.id === item.id);
    wear(options[(index + 1) % options.length]);
  }
  function added(item: Item, items?: Item[]) {
    if (items) setSaved(items);
    const locked = personal.locked.includes(item.slot);
    if (!locked) {
      const selected = { ...personal.selected, [item.slot]: item.id };
      if (trial && item.slot === "top" && !personal.locked.includes("outer")) delete selected.outer;
      setPersonal({ ...personal, weather: selected.outer ? "cool" : "tropical", selected });
    }
    setPanel("collection");
    setOwn(true);
    setCategory("all");
    if (wardrobe.some(record => record.id === item.id)) setMessage("Foto diterapkan ke " + item.name + ".");
    else setMessage(locked ? "Tersimpan. Lepas kunci untuk memakainya." : item.name + " ditambahkan dan dipakai.");
  }
  function handoff() {
    if (!own) return;
    const selection: Selection = Object.fromEntries(worn.map(item => [item.slot, item.id]));
    setStudioDraft({ owner, selection, style: personal.style, weather: personal.weather,
      locked: Object.fromEntries(personal.locked.map(slot => [slot, selection[slot]])) });
  }

  return <div className="fitting-room" data-panel={photos.draft ? "photo" : panel}>
    <SiteHeader profile={accountsEnabled ? account?.name ?? "Masuk" : null} />
    <main id="main" className="room-layout">
      <h1 className="sr-only">Studio 3D StyleFit</h1>
      <div className="room-settings">
        <BodyControls />
        {photos.draft && <section className="photo-detail">
          <h2>{photos.draft.side === "back" ? "Detail belakang" : "Detail depan"}</h2>
          <PhotoThumb size={520} image={photos.draft.side === "back" && photos.draft.back || photos.draft.front} label="Detail pakaian" />
          <p><span style={{ background: photos.draft.front.color }} />Warna dasar {photos.draft.front.color.toUpperCase()}</p>
        </section>}
        {!photos.draft && <div className="outfit-tools">
          {!own && <section className="preset-controls">
            <h2>Gaya &amp; cuaca</h2>
            <div className="switcher" role="group" aria-label="Gaya kamu">
              <button aria-pressed={demo.style === "casual"} onClick={() => changeContext("casual", demo.weather)}>Casual</button>
              <button aria-pressed={demo.style === "smart-casual"} onClick={() => changeContext("smart-casual", demo.weather)}>Smart casual</button>
            </div>
            <div className="switcher" role="group" aria-label="Konteks cuaca">
              <button aria-pressed={demo.weather === "tropical"} onClick={() => changeContext(demo.style, "tropical")}><SunIcon />Tropis</button>
              <button aria-pressed={demo.weather === "cool"} onClick={() => changeContext(demo.style, "cool")}><CloudIcon />Sejuk</button>
            </div>
          </section>}
          <section className="current-look">
            <h2>Sedang dipakai</h2>
            {!worn.length && <p>Pilih pakaian dari lemari untuk mulai.</p>}
            {worn.map(item => {
              const locked = state.locked.includes(item.slot);
              const name = slotNames[item.slot].toLowerCase();
              return <div className="worn-row" key={item.id}>
                <Thumbnail item={item} />
                <span>{item.name}</span>
                <button className="icon-action" title={"Ganti " + name} aria-label={"Ganti " + name}
                  disabled={locked || collection.filter(option => option.slot === item.slot).length < 2} onClick={() => swap(item)}><SwapIcon /></button>
                <button className="icon-action" title={locked ? "Lepas kunci" : "Kunci " + name} aria-label={"Pertahankan " + name}
                  aria-pressed={locked} onClick={() => {
                    setState({ ...state, locked: locked ? state.locked.filter(slot => slot !== item.slot) : [...state.locked, item.slot] });
                    setMessage(locked ? "Kunci dilepas." : item.name + " dikunci.");
                  }}>{locked ? <LockKeyIcon weight="fill" /> : <LockKeyOpenIcon />}</button>
              </div>;
            })}
          </section>
          <Link className="studio-discover photo-entrance" href="/inspirasi">
            <Image src="/avatar/pieces/Shirt.webp" alt="Kemeja koleksi studio" width={480} height={480} unoptimized />
            <span>Jelajahi inspirasi</span><ArrowUpRightIcon />
          </Link>
        </div>}
      </div>
      <Stage items={preview} message={trial ? "" : message} photoSide={trial && !blocked ? photos.draft?.side : undefined} />
      {photos.draft ? <PhotoEditor key={photos.draft.id} fit={photos.draft} owner={owner} wardrobe={wardrobe} blocked={blocked} onAdd={added} /> : <>
      <div className="mobile-tools" role="group" aria-label="Panel studio">
        {panels.map(({ id, label, icon: Icon }) => <button key={id} aria-pressed={panel === id} onClick={() => setPanel(id)}><Icon />{label}</button>)}
      </div>
      <section className="room-closet" aria-label="Koleksi pakaian">
        <div className="closet-heading">
          <div className="rail-title"><h2>Lemari</h2>
            <AddGarment owner={owner} count={wardrobe.length} initial={category === "all" ? "top" : category} onAdd={added} />
          </div>
          <div className="photo-launch">
            <ChoosePhoto label="Unggah foto baju" />
            <p>Alas polos · JPG, PNG, WebP · Maks. 10 MB</p>
            {photos.error && <div role="alert">{photos.error}</div>}
          </div>
          <div className="switcher" role="group" aria-label="Sumber pakaian">
            <button aria-pressed={!own} onClick={() => { setOwn(false); setCategory("all"); setMessage(""); }}>Demo contoh</button>
            <button aria-pressed={own} onClick={() => { setOwn(true); setCategory("all"); setMessage(""); }}>Milikku ({wardrobe.length})</button>
          </div>
          {unavailable && <p>Akun tidak terhubung. Pakaian baru hanya ada di tab ini.</p>}
          <div className="category-filter" role="group" aria-label="Kategori pakaian">
            {categories.map(key => <button key={key} aria-pressed={category === key}
              onClick={() => setCategory(key)}>{key === "all" ? "Semua" : slotNames[key]}</button>)}
          </div>
        </div>
        <div className="piece-scroll" key={category + own}>
          {filtered.length ? <div className="piece-grid">
            {filtered.map(item => {
              const active = state.selected[item.slot] === item.id;
              return <div className="rack-item" key={item.id}><button className="piece" aria-pressed={active} aria-label={(active && own ? "Lepas " : "Pakai ") + item.name}
                onClick={() => wear(item)}>
                <span className="piece-frame"><Thumbnail item={item} />{active && <span className="chosen"><CheckIcon weight="bold" /></span>}</span>
                <span>{item.name}</span>
              </button>
              {own && photos.saved[item.id] && <div className="rack-actions">
                <button aria-label={"Edit foto " + item.name} disabled={photos.pending} onClick={() => {
                  if (personal.locked.includes(item.slot)) return setMessage("Lepas kunci di panel Outfit untuk mengedit.");
                  photos.edit(item.id);
                }}><PencilSimpleIcon />Edit</button>
                <button aria-label={"Hapus foto " + item.name} disabled={photos.pending} onClick={() => {
                  if (personal.locked.includes(item.slot)) return setMessage("Lepas kunci di panel Outfit untuk menghapus foto.");
                  photos.forget(item.id);
                  setMessage("Foto dihapus. Item tetap ada di lemari.");
                }}><TrashIcon /></button>
              </div>}
              </div>;
            })}
          </div> : <div className="empty-rack"><CoatHangerIcon size={36} />
            <p>{own ? "Belum ada pakaian di sini. Pilih Tambah untuk memasukkan pakaianmu." : "Pilih cuaca Sejuk untuk mencoba outer."}</p>
          </div>}
        </div>
      </section>
      <div className="room-next">
        <p>{own ? "Ketuk lagi untuk melepas. Bagian kosong memakai pakaian dasar." : "Model serupa. Pilih pakaian untuk mencobanya."}</p>
        <Link className="continue" onClick={handoff} prefetch={false} href={own ? "/stylist?from=studio&view=3d" : demoHref(demo) + "&view=3d"}>
          Lanjutkan pilihan ke stylist <ArrowRightIcon size={20} />
        </Link>
      </div>
      </>}
    </main>
  </div>;
}
