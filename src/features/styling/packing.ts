import { fitsContext, requiredSlots, type Item, type Style, type Weather } from "./engine";

export type Activity = {
  id: string; date: string; label: string; style: Style; weather: Weather; ids: string[];
};
export type OutfitPlan = Pick<Activity, "ids" | "style" | "weather">;
export type Trip = {
  prefill?: OutfitPlan;
  owner: string | null;
  destination: string;
  activities: Activity[];
  bags: Record<string, { quantity: number; packed: boolean }>;
};

export const emptyTrip = (owner: Trip["owner"]): Trip => ({ owner, destination: "", activities: [], bags: {} });

export function eligible(items: Item[]) {
  return items.filter(item => item.source === "wardrobe" && item.available);
}

export function resolveActivity(entry: OutfitPlan, wardrobe: Item[]) {
  const pieces = eligible(wardrobe).filter(item => entry.ids.includes(item.id));
  const slots = requiredSlots(entry.weather);
  const complete = slots.length === entry.ids.length && slots.every(slot =>
    pieces.some(item => item.slot === slot && fitsContext(item, entry.style, entry.weather)));
  return { pieces, complete };
}

export function packing(trip: Trip, wardrobe: Item[]) {
  const rows = trip.activities.map(entry => ({ entry, ...resolveActivity(entry, wardrobe) }));
  const list = eligible(wardrobe).flatMap(item => {
    const uses = rows.filter(row => row.pieces.includes(item)).length;
    if (!uses) return [];
    const saved = trip.bags[item.id];
    const quantity = Math.max(1, Math.min(20, Math.trunc(saved?.quantity || 1)));
    return [{ item, uses, quantity, packed: saved?.packed ?? false }];
  });
  const total = list.reduce((n, line) => n + line.quantity, 0);
  const packed = list.reduce((n, line) => n + (line.packed ? line.quantity : 0), 0);
  return { rows, list, total, packed, ready: total > 0 && packed === total && rows.every(row => row.complete) };
}

export function reviseTrip(trip: Trip, change: Activity | string): Trip {
  const activities = trip.activities.filter(entry => entry.id !== (typeof change === "string" ? change : change.id));
  if (typeof change !== "string") activities.push(change);
  activities.sort((a, b) => a.date.localeCompare(b.date));
  const ids = new Set(activities.flatMap(entry => entry.ids));
  const bags = Object.fromEntries(Object.entries(trip.bags).filter(([id]) => ids.has(id)));
  return { ...trip, activities, bags, prefill: undefined };
}
