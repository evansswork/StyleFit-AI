"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { Face } from "../avatar/portrait";
import type { Trip } from "../styling/packing";
import type { Item, Selection, Style, Weather } from "../styling/engine";
import { sampleBody, type Measurements } from "../avatar/measurements";

type StudioDraft = { owner: string | null; selection: Selection; locked: Selection; style: Style; weather: Weather };
type Setter<T> = Dispatch<SetStateAction<T>>;
const GuestWardrobeContext = createContext<{
  items: Item[];
  setItems: Setter<Item[]>;
  body: Measurements;
  setBody: Setter<Measurements>;
  face: Face | null;
  setFace: Setter<Face | null>;
  hairTint: string;
  setHairTint: Setter<string>;
  curtains: boolean;
  setCurtains: Setter<boolean>;
  mannequin: boolean;
  setMannequin: Setter<boolean>;
  trip: Trip | null;
  setTrip: Setter<Trip | null>;
  studioDraft: StudioDraft | null;
  setStudioDraft: Setter<StudioDraft | null>;
} | null>(null);

export function GuestWardrobeProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const [body, setBody] = useState(sampleBody);
  const [face, setFace] = useState<Face | null>(null);
  const [hairTint, setHairTint] = useState("");
  const [curtains, setCurtains] = useState(true);
  const [mannequin, setMannequin] = useState(false);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [studioDraft, setStudioDraft] = useState<StudioDraft | null>(null);
  return <GuestWardrobeContext.Provider value={{
    face, setFace, hairTint, setHairTint, curtains, setCurtains, items, setItems, body, setBody, mannequin, setMannequin, studioDraft, setStudioDraft, trip, setTrip,
  }}>{children}</GuestWardrobeContext.Provider>;
}

export function useGuestWardrobe() {
  const context = useContext(GuestWardrobeContext);
  if (!context) throw new Error("Guest wardrobe requires its client provider.");
  return context;
}
