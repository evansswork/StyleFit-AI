"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRightIcon, ArrowUpRightIcon, CheckIcon, CloudIcon, CoatHangerIcon,
  LockKeyIcon, LockKeyOpenIcon, PersonIcon, SlidersHorizontalIcon, SunIcon,
  SwapIcon,
} from "@phosphor-icons/react";
import { SiteHeader } from "@/components/site-header";
import { BodyControls } from "../avatar/body-controls";
import { garmentTemplate } from "../avatar/garment-template";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";
import { fitsContext, slotNames, slots, type Item, type Selection, type Style, type Weather } from "../styling/engine";
import { changeDemoContext, demoHref, demoItems, preset, type DemoState } from "./data";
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

function Thumbnail({ item }: { item: Item }) {
  const src = 'url("/avatar/pieces/' + garmentTemplate(item) + '.webp")';
  return <span className="piece-image" role="img" aria-label={"Ilustrasi " + item.name}
    style={{ maskImage: src, backgroundImage: src, backgroundColor: item.color }} />;
}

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
    if (!locked) setPersonal({ ...personal, weather: item.slot === "outer" ? "cool" : personal.weather,
      selected: { ...personal.selected, [item.slot]: item.id } });
    setOwn(true);
    setCategory("all");
    setMessage(locked ? "Tersimpan. Lepas kunci untuk memakainya." : item.name + " ditambahkan dan dipakai.");
  }
  function handoff() {
    if (!own) return;
    const selection: Selection = Object.fromEntries(worn.map(item => [item.slot, item.id]));
    setStudioDraft({ owner, selection, style: personal.style, weather: personal.weather,
      locked: Object.fromEntries(personal.locked.map(slot => [slot, selection[slot]])) });
  }

  return <div className="fitting-room" data-panel={panel}>
    <SiteHeader profile={accountsEnabled ? account?.name ?? "Masuk" : null} />
    <main id="main" className="room-layout">
      <h1 className="sr-only">Studio 3D StyleFit</h1>
      <div className="room-settings">
        <BodyControls />
        <div className="outfit-tools">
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
          <Link className="rain-reference photo-entrance" href="/inspirasi">
            <Image src="/demo/sunrise-through-the-rain.png" alt="Dua orang berkemeja putih berbagi earphone"
              width={640} height={360} unoptimized />
            <span>Sunrise Through the Rain Concept Idea</span><ArrowUpRightIcon />
          </Link>
        </div>
      </div>
      <Stage items={worn} message={message} />
      <div className="mobile-tools" role="group" aria-label="Panel studio">
        {panels.map(({ id, label, icon: Icon }) => <button key={id} aria-pressed={panel === id} onClick={() => setPanel(id)}><Icon />{label}</button>)}
      </div>
      <section className="room-closet" aria-label="Koleksi pakaian">
        <div className="closet-heading">
          <div className="rail-title"><h2>Lemari</h2>
            <AddGarment owner={owner} count={wardrobe.length} initial={category === "all" ? "top" : category} onAdd={added} />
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
              return <button className="piece" key={item.id} aria-pressed={active} aria-label={(active && own ? "Lepas " : "Pakai ") + item.name}
                onClick={() => wear(item)}>
                <span className="piece-frame"><Thumbnail item={item} />{active && <span className="chosen"><CheckIcon weight="bold" /></span>}</span>
                <span>{item.name}</span>
              </button>;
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
    </main>
  </div>;
}
