import Link from "next/link";
import { PageTitle } from "@/components/collection";
import { SiteHeader } from "@/components/site-header";
import { accountServices } from "@/server/auth";
import { readAccountWardrobe } from "@/server/wardrobe-actions";
import { Planner } from "./planner";
import "./trips.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Perjalanan" };

export default async function TripsPage() {
  let account = null;
  let failed = false;
  try {
    if (accountServices()) account = await readAccountWardrobe();
  } catch {
    failed = true;
  }
  return <><SiteHeader /><main id="main" className="shell stylist-page trip-page">
    <PageTitle title="Perjalanan" action={<Link href="/stylist" className="button secondary">Atur lemari</Link>}>
      <p>Susun outfit per kegiatan dan cek barang yang perlu dibawa.</p>
    </PageTitle>
    {failed ? <p role="alert" className="error-message">Lemari belum bisa dimuat. <Link href="/trips">Coba lagi</Link></p>
      : <Planner key={account?.id ?? "guest"} owner={account?.id ?? null} accountItems={account?.items} />}
  </main></>;
}
