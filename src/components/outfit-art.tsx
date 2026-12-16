"use client";

import { PhotoThumb, usePhotos } from "@/features/photo/photos";
import { slotNames, slots, type Item } from "@/features/styling/engine";

import { garmentTemplate } from "@/features/avatar/garment-template";

export function Thumbnail({ item }: { item: Item }) {
  const { draft, saved } = usePhotos();
  const photo = draft?.id === item.id ? draft : saved[item.id];
  if (photo) return <PhotoThumb image={photo.front} label={"Foto " + item.name} />;
  const src = 'url("/avatar/pieces/' + garmentTemplate(item) + '.webp")';
  return <span className="piece-image" role="img" aria-label={"Ilustrasi " + item.name}
    style={{ maskImage: src, backgroundImage: src, backgroundColor: item.color }} />;
}

export function OutfitArt({ items }: { items: Item[] }) {
  const { draft, saved } = usePhotos();
  return <figure className="outfit-art">
    <ul className="art-layout">
      {slots.map(slot => {
        const item = items.find(candidate => candidate.slot === slot);
        if (!item) return null;
        return <li className={`garment garment-${slot}`} key={slot}>
          <div className="garment-image" key={item.id}><Thumbnail item={item} /></div>
          <span className="garment-label">{slotNames[slot]}</span>
        </li>;
      })}
    </ul>
    <figcaption>{items.some(item => draft?.id === item.id || saved[item.id])
      ? "Foto dan ilustrasi pakaian 2D" : "Ilustrasi 2D kategori dan warna pakaian"}</figcaption>
  </figure>;
}
