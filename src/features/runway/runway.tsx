"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftIcon, ArrowRightIcon, ArrowUpRightIcon, PauseIcon, PlayIcon, ShieldCheckIcon,
} from "@phosphor-icons/react";
import { ChoosePhoto } from "../photo/editor";
import { usePhotos } from "../photo/photos";

const gallery = [
  { title: "Jaket angin", image: "/demo/windbreaker.webp", piece: null },
  { title: "Kemeja biru", image: "/avatar/pieces/Shirt.webp", piece: "Shirt" },
  { title: "Sneaker", image: "/avatar/pieces/Trainers.webp", piece: "Trainers" },
] as const;

function Showcase({ look }: { look: (typeof gallery)[number] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rotate = useRef<(delta: number) => void>(null);
  const previous = useRef(0);
  const [status, setStatus] = useState(look.piece ? "loading" : "photo");
  useEffect(() => {
    const canvas = ref.current;
    const piece = look.piece;
    if (!piece || !canvas) return;
    const controller = new AbortController();
    const { signal } = controller;
    const fallback = () => { if (!signal.aborted) setStatus("fallback"); };
    canvas.addEventListener("webglcontextlost", fallback, { signal });
    void import("./viewer").then(async ({ showPiece }) => {
      if (signal.aborted) return;
      const turn = await showPiece(canvas, piece, signal);
      if (signal.aborted || !turn) return;
      rotate.current = turn;
      setStatus("ready");
    }).catch(fallback);
    return () => controller.abort();
  }, [look]);
  return <div className="showcase">
    {status !== "ready" && <Image src={look.image} alt={look.title} fill unoptimized priority draggable={false} />}
    {look.piece && <canvas ref={ref} hidden={status !== "ready"} tabIndex={0}
      aria-label={look.title + " 3D. Geser atau gunakan tombol panah kiri dan kanan untuk memutar."}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        previous.current = event.clientX;
      }} onPointerMove={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        rotate.current?.((event.clientX - previous.current) * 0.015);
        previous.current = event.clientX;
      }} onKeyDown={event => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          rotate.current?.(event.key === "ArrowLeft" ? -0.4 : 0.4);
        }
      }} />}
    {look.piece && <span role="status">{status === "ready" ? "Geser untuk memutar" : status === "loading" ? "Memuat 3D…" : "Pratinjau 2D"}</span>}
  </div>;
}

export function Runway() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [silk, setSilk] = useState(false);
  const router = useRouter();
  const { error } = usePhotos();
  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    void import("./silk").then(({ mountSilk }) => {
      if (disposed || !canvas.current) return;
      cleanup = mountSilk(canvas.current);
      setSilk(true);
    }).catch(() => { if (!disposed) setSilk(false); });
    return () => { disposed = true; cleanup?.(); };
  }, []);
  const shift = (by: number) => setIndex(i => (i + gallery.length + by) % gallery.length);
  return <main className="runway" id="main">
    <canvas className="silk" ref={canvas} aria-hidden="true" data-paused={paused} />
    <header>
      <Link href="/" aria-label="StyleFit AI beranda" className="wordmark"><span className="brand-mark">sf</span>stylefit<span className="brand-ai">AI</span></Link>
      <nav aria-label="Navigasi utama">
        <Link href="/inspirasi">Inspirasi</Link>
        <Link href="/stylist">Coba stylist</Link>
        <Link href="/lookbook">Lookbook</Link>
        <Link href="/akun">Akun</Link>
      </nav>
      <Link className="open-studio" href="/studio">Studio 3D <ArrowUpRightIcon size={17} /></Link>
    </header>
    <section aria-label="Koleksi StyleFit" className="campaign">
      <Showcase key={index} look={gallery[index]} />
      <button className="prev-look" aria-label="Tampilan sebelumnya" onClick={() => shift(-1)}><ArrowLeftIcon /></button>
      <button className="next-look" aria-label="Tampilan berikutnya" onClick={() => shift(1)}><ArrowRightIcon /></button>
    </section>
    <div className="pitch">
      <h1>STYLEFIT<sup>AI</sup></h1>
      <p>Coba baju dari lemarimu di manekin 3D.</p>
      <ChoosePhoto className="hero-upload" label="Unggah foto baju" onReady={() => router.push("/studio")} />
      {error && <div role="alert">{error}</div>}
    </div>
    <footer>
      <div className="look-index" aria-live="polite"><strong>0{index + 1}</strong><i style={{ "--slide": index } as React.CSSProperties} />03 <span>{gallery[index].title}</span></div>
      <div><ShieldCheckIcon size={17} />Foto diproses di perangkat</div>
      {silk && <button className="silk-toggle" aria-label={paused ? "Putar animasi" : "Jeda animasi"}
        onClick={() => setPaused(!paused)}>{paused ? <PlayIcon weight="fill" /> : <PauseIcon weight="fill" />}</button>}
    </footer>
  </main>;
}
