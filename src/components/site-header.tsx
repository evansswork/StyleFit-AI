"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookBookmarkIcon, CubeIcon, ImagesIcon, MagicWandIcon, UserCircleIcon } from "@phosphor-icons/react";

export function SiteHeader({ profile = "Akun" }: { profile?: string | null }) {
  const path = usePathname();
  return <header className="room-header">
    <Link href="/" className="wordmark" aria-label="StyleFit AI beranda"><span className="brand-mark">sf</span>stylefit<span className="brand-ai">AI</span></Link>
    <nav aria-label="Navigasi utama">
      <Link href="/studio" aria-current={path === "/studio" ? "page" : undefined}><CubeIcon />Studio 3D</Link>
      <Link href="/inspirasi" aria-current={path === "/inspirasi" ? "page" : undefined}><ImagesIcon />Inspirasi</Link>
      <Link href="/stylist" aria-current={path === "/stylist" ? "page" : undefined}><MagicWandIcon />Coba stylist</Link>
      <Link href="/lookbook" aria-label="Lookbook saya" aria-current={path === "/lookbook" ? "page" : undefined}><BookBookmarkIcon />Lookbook</Link>
    </nav>
    {profile ? <Link className="room-profile" href="/akun" aria-current={path === "/akun" ? "page" : undefined} aria-label={profile}>
      <UserCircleIcon size={25} /><span>{profile}</span>
    </Link> : <span className="room-profile"><UserCircleIcon size={25} /><span>Tamu</span></span>}
  </header>;
}
