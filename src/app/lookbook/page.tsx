import type { Metadata } from "next";
import { Collection, PageTitle } from "@/components/collection";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { accountServices } from "@/server/auth";
import { readLookbook } from "@/server/lookbook-actions";
import { LookCard } from "./look-card";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lookbook" };

export default async function LookbookPage() {
  let data: Awaited<ReturnType<typeof readLookbook>> = null;
  let failed = false;
  try {
    data = await readLookbook();
  } catch {
    failed = true;
  }
  return <>
    <SiteHeader />
    <main id="main" className="shell stylist-page">
      <PageTitle title="Lookbook" action={<div className="form-actions">
        <Link href="/trips" className="button primary" prefetch={false}>Rencanakan perjalanan</Link>
        <Link href="/stylist" className="button secondary">Buat outfit</Link>
      </div>}>
        <p>Buka kembali kombinasi favoritmu dan catat mana yang kamu pakai.</p>
      </PageTitle>
      {failed ? <p className="error-message" role="alert">Lookbook belum bisa dimuat. Muat ulang untuk mencoba lagi.</p>
        : !data ? <div className="panel collection-empty"><Collection />
          <p>{accountServices() ? "Masuk untuk membuka lookbook." : "Lookbook tersedia saat akun lokal diaktifkan."}</p>
          {accountServices() && <Link href="/akun" className="text-button account-back">Masuk</Link>}
        </div> : !data.looks.length ? <section className="panel collection-empty"><Collection />
          <h2>Belum ada outfit tersimpan</h2>
          <p>Buat kombinasi dari lemari lalu simpan pilihan yang kamu suka.</p>
        </section> : <div className="lookbook-grid">
          {data.looks.map(look => <LookCard key={look.id} look={look} accountId={data.accountId} />)}
        </div>}
      <Link href="/stylist" className="text-button account-back">Kembali ke stylist</Link>
    </main>
  </>;
}
