"use client";

import { useEffect, useRef, useState } from "react";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";

type Point = { x: number; y: number };
const instructions = ["Mata di kiri foto", "Mata di kanan foto", "Ujung dagu"];

// Refine the two user seeds towards dark pupil pixels within a small window.
function pupil(source: HTMLCanvasElement, point: Point, radius: number) {
  const ctx = source.getContext("2d")!;
  const x = Math.round(point.x), y = Math.round(point.y);
  const size = 2 * radius + 1;
  const { data } = ctx.getImageData(x - radius, y - radius, size, size);
  let total = 0, dx = 0, dy = 0;
  for (let i = 0; i < size * size; i++) {
    const a = i % size - radius, b = Math.floor(i / size) - radius;
    const dark = 1 - (data[i*4] + 2*data[i*4+1] + data[i*4+2]) / 1020;
    const weight = dark ** 5 * Math.max(0, 1 - (a*a + b*b) / (radius*radius)) * data[i*4+3];
    total += weight;
    dx += a * weight;
    dy += b * weight;
  }
  return total ? { x: x + dx / total, y: y + dy / total } : point;
}

export function FaceControls() {
  const { face, setFace, curtains, setCurtains } = useGuestWardrobe();
  const [source, setSource] = useState<HTMLCanvasElement>();
  const [points, setPoints] = useState<Point[]>([]);
  const [error, setError] = useState("");
  const preview = useRef<HTMLCanvasElement>(null);
  const generation = useRef(0);
  useEffect(() => {
    const target = preview.current;
    if (!source || !target) return;
    target.width = source.width;
    target.height = source.height;
    const ctx = target.getContext("2d")!;
    ctx.drawImage(source, 0, 0);
    for (const {x,y} of points) {
      ctx.beginPath();
      ctx.arc(x,y,source.width*.02,0,Math.PI*2);
      ctx.lineWidth = source.width*.008;
      ctx.strokeStyle = "#82ffed";
      ctx.stroke();
    }
  }, [source, points]);
  useEffect(() => { const token = generation; return () => { token.current++; }; }, []);
  function clear() {
    generation.current++;
    setSource(undefined);
    setPoints([]);
    setError("");
  }
  function choose() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    const job = ++generation.current;
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || job !== generation.current) return;
      if (!input.accept.split(",").includes(file.type) || file.size > 10485760) {
        setError("Pilih JPG, PNG atau WebP maksimal 10 MB.");
        return;
      }
      try {
        const bitmap = await createImageBitmap(file);
        try {
          if (job !== generation.current) return;
          if (Math.min(bitmap.width, bitmap.height) < 128 || bitmap.width * bitmap.height > 32000000) throw Error();
          const canvas = document.createElement("canvas");
          const factor = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.round(bitmap.width*factor);
          canvas.height = Math.round(bitmap.height*factor);
          canvas.getContext("2d")!.drawImage(bitmap,0,0,canvas.width,canvas.height);
          setSource(canvas);
          setPoints([]);
          setError("");
        } finally { bitmap.close(); }
      } catch { if (job === generation.current) setError("Foto gagal dibaca. Coba potret lain dengan wajah lebih dekat."); }
    };
    input.click();
  }
  function apply() {
    if (!source || points.length !== 3) return;
    const r = Math.max(2,Math.round((points[1].x - points[0].x)*.055));
    const a = pupil(source, points[0], r), b = pupil(source, points[1], r);
    const dx = b.x-a.x, dy = b.y-a.y;
    const length = Math.hypot(dx,dy);
    const mid = { x:(a.x+b.x)/2, y:(a.y+b.y)/2 };
    const depth = ((points[2].y-mid.y)*dx - (points[2].x-mid.x)*dy) / length;
    if (dx < 20 || Math.abs(dy)>dx*.55 || depth < length || depth > length*2.6) {
      setError("Periksa titik mata dan dagu. Gunakan foto lurus dari depan.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    ctx.translate(256,205);
    ctx.scale(182/length,253/depth);
    ctx.rotate(-Math.atan2(dy,dx));
    ctx.drawImage(source,-mid.x,-mid.y);
    setFace({ canvas, jaw: Math.max(-.1,Math.min(.1,(1.65-depth/length)*.32)) });
    clear();
  }
  return <details className="face-controls">
    <summary>Wajah &amp; rambut</summary>
    <div className="switcher" role="group" aria-label="Gaya rambut">
      <button type="button" aria-pressed={curtains} onClick={() => setCurtains(true)}>Belah pirang</button>
      <button type="button" aria-pressed={!curtains} onClick={() => setCurtains(false)}>Asli</button>
    </div>
    <p className="body-note">Foto wajahmu hanya diproses di tab ini. Hasil berupa tekstur dan perkiraan rahang pada model 3D.</p>
    <button type="button" className="lock-button" onClick={choose}>{face || source ? "Ganti foto wajah" : "Pilih foto wajah"}</button>
    {face && <button type="button" className="text-button" onClick={() => { clear(); setFace(null); }}>Hapus wajah</button>}
    {source && <>
      <p aria-live="polite">{instructions[points.length] ? "Ketuk titik tengah · " + instructions[points.length] : "Periksa tiga titik sebelum menerapkan."}</p>
      <canvas ref={preview} aria-label="Tandai mata dan dagu pada foto" onClick={e => {
        if (points.length >= 3) return;
        const rect = e.currentTarget.getBoundingClientRect();
        setPoints([...points,{x:(e.clientX-rect.left)*source.width/rect.width,y:(e.clientY-rect.top)*source.height/rect.height}]);
      }} />
      <button type="button" className="lock-button" disabled={points.length!==3} onClick={apply}>Terapkan wajah</button>
      <button type="button" className="text-button" onClick={() => { setPoints([]); setError(""); }}>Ulangi</button>
      <button type="button" className="text-button" onClick={clear}>Batal</button>
    </>}
    {error && <p role="alert">{error}</p>}
  </details>;
}
