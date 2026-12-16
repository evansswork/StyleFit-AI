import { Collection } from "@/components/collection";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return <><SiteHeader /><main id="main" className="shell empty-page"><Collection /><h1>404</h1><p>Halaman ini tidak ditemukan.</p><Link href="/studio" className="button primary">Buka Studio 3D</Link></main></>;
}
