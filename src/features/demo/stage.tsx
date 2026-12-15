import { useEffect, useRef, useState } from "react";
import {
  ArrowCounterClockwiseIcon, ArrowsInSimpleIcon, ArrowsOutSimpleIcon, CaretLeftIcon,
  CaretRightIcon, CubeIcon, MinusIcon, PlusIcon, ArrowsClockwiseIcon, HandGrabbingIcon,
} from "@phosphor-icons/react";
import { OutfitArt } from "@/components/outfit-art";
import { useOutfitScene } from "../avatar/use-outfit-scene";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";
import type { Item } from "../styling/engine";

function LiveStage({ items, onFailure }: { items: Item[]; onFailure: (mode: "fallback") => void }) {
  const { body, mannequin } = useGuestWardrobe();
  const { canvas, viewer } = useOutfitScene(items, onFailure);
  const [angle, setAngle] = useState(12);
  const [zoom, setZoom] = useState(100);
  const drag = useRef<{ x: number; start: number; pointer: number } | null>(null);
  const rotate = (degrees: number) => setAngle((degrees % 360 + 360) % 360);
  useEffect(() => {
    viewer?.setView({ rotation: angle, zoom, width: 100, height: 100, showOuter: true,
      framing: "outfit", body, mannequin, studio: true });
  }, [viewer, angle, zoom, body, mannequin]);

  return <>
    <div className="stage-viewport">
      <canvas ref={canvas} role="img" tabIndex={0}
        aria-label={(mannequin ? "Manekin" : "Model") + " 3D dengan " + (items.map(i => i.name).join(", ") || "pakaian dasar")}
        onKeyDown={event => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            rotate(angle + (event.key === "ArrowLeft" ? -15 : 15));
          }
        }}
        onPointerDown={event => {
          if (!viewer || !event.isPrimary || event.button !== 0) return;
          drag.current = { x: event.clientX, start: angle, pointer: event.pointerId };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const origin = drag.current;
          if (origin?.pointer === event.pointerId) rotate(Math.round(origin.start + (event.clientX - origin.x) * 0.7));
        }}
        onLostPointerCapture={() => { drag.current = null; }} />
      {!viewer ? <p className="stage-loading">Memuat manekin 3D…</p> : zoom === 100 && <>
        <div className="stage-ruler" aria-hidden="true" style={{ height: Math.min(90.8, (body.height / 172) * 85.6) + "%" }}>
          <span>{body.height} cm</span>
        </div>
        <div className="stage-floor" aria-hidden="true" />
      </>}
    </div>
    <div className="camera-bar" role="group" aria-label="Kamera 3D">
      <button aria-label="Putar ke kiri" onClick={() => rotate(angle - 30)}><CaretLeftIcon /></button>
      <span title="Sudut putar"><ArrowsClockwiseIcon />{angle}°</span>
      <button aria-label="Putar ke kanan" onClick={() => rotate(angle + 30)}><CaretRightIcon /></button>
      <i />
      <button aria-label="Perkecil" disabled={zoom <= 80} onClick={() => setZoom(zoom - 10)}><MinusIcon /></button>
      <span>{zoom}%</span>
      <button aria-label="Perbesar" disabled={zoom >= 160} onClick={() => setZoom(zoom + 10)}><PlusIcon /></button>
      <i />
      <button aria-label="Reset kamera" onClick={() => { setAngle(12); setZoom(100); }}><ArrowCounterClockwiseIcon /></button>
    </div>
  </>;
}

export function Stage({ items, message }: { items: Item[]; message: string }) {
  const [mode, setMode] = useState<"3d" | "2d" | "fallback">("3d");
  const [large, setLarge] = useState(false);
  return <section className="room-stage" aria-label="Ruang pas" data-expanded={large}
    onKeyDown={event => { if (event.key === "Escape") setLarge(false); }}>
    <div className="stage-top">
      <button className="mode-switch" onClick={() => setMode(mode === "3d" ? "2d" : "3d")}
        aria-label={mode === "3d" ? "Lihat ilustrasi 2D" : "Coba tampilan 3D"}>
        <CubeIcon size={19} />{mode === "3d" ? "3D" : "2D"}</button>
      <span className="drag-hint">{mode === "3d" && <><HandGrabbingIcon size={17} />Geser untuk memutar</>}</span>
      <button className="icon-action" aria-label={large ? "Kembali ke editor" : "Perluas tampilan"} onClick={() => setLarge(!large)}>
        {large ? <ArrowsInSimpleIcon /> : <ArrowsOutSimpleIcon />}
      </button>
    </div>
    {mode === "3d" ? <LiveStage items={items} onFailure={setMode} /> : <div className="flat-stage">
      {mode === "fallback" && <p>3D gagal dimuat. Pilihanmu tetap ada. <button onClick={() => setMode("3d")}>Coba lagi</button></p>}
      {items.length ? <OutfitArt items={items} /> : <p>Pilih pakaian untuk melihat ilustrasi.</p>}
    </div>}
    <p key={message} role="status" className="room-status">{message}</p>
  </section>;
}
