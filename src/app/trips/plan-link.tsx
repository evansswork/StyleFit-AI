"use client";

import Link from "next/link";
import { ArrowUpRightIcon } from "@phosphor-icons/react";
import type { Item, Style, Weather } from "@/features/styling/engine";
import { emptyTrip, resolveActivity } from "@/features/styling/packing";
import { useGuestWardrobe } from "@/features/wardrobe/guest-wardrobe";

export function PlanLink({ owner, items, style, weather, text }: {
  owner: string | null; items: Item[]; style: Style; weather: Weather; text: string;
}) {
  const { setTrip } = useGuestWardrobe();
  const entry = { ids: items.map(item => item.id), style, weather };
  const valid = resolveActivity(entry, items).complete;
  return <Link href="/trips" prefetch={false} className="text-button account-back"
    onNavigate={() => setTrip(previous => ({
      ...(previous?.owner === owner ? previous : emptyTrip(owner)), prefill: valid ? entry : undefined,
    }))}>
    {text} <ArrowUpRightIcon />
  </Link>;
}
