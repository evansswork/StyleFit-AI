"use client";

import { BodyScan } from "./body-scan-controls";
import { FaceControls } from "./face-controls";
import { useState } from "react";
import { ArrowCounterClockwiseIcon, PersonIcon, UserIcon } from "@phosphor-icons/react";
import { dimensions, sampleBody, validDimension } from "./measurements";
import { useGuestWardrobe } from "../wardrobe/guest-wardrobe";

function Measure({ field }: { field: keyof typeof dimensions }) {
  const { body, setBody } = useGuestWardrobe();
  const { min, max, unit, label } = dimensions[field];
  const [draft, setDraft] = useState<string | null>(null);
  const valid = (value: string) => /^\d{2,3}$/.test(value) && validDimension(field, Number(value));
  const invalid = draft !== null && !valid(draft);
  const update = (value: number) => setBody(current => ({ ...current, [field]: value }));
  return <div className="measure">
    <label>{label}
      <span><input type="text" inputMode="numeric" autoComplete="off" maxLength={6}
        aria-label={label + " (" + unit + ")"} aria-invalid={invalid} aria-describedby={invalid ? field + "-error" : undefined}
        value={draft ?? body[field]} onChange={event => {
          const next = event.target.value;
          setDraft(next);
          if (valid(next)) update(Number(next));
        }} onBlur={() => { if (!invalid) setDraft(null); }} />{unit}</span>
    </label>
    <input type="range" min={min} max={max} value={body[field]} aria-label={label}
      aria-valuetext={body[field] + " " + unit} onChange={event => { setDraft(null); update(Number(event.target.value)); }}
      style={{ backgroundSize: ((body[field] - min) / (max - min)) * 100 + "% 3px" }} />
    {invalid && <p id={field + "-error"} role="alert">Isi {min}–{max} {unit}. Pratinjau tetap {body[field]} {unit}.</p>}
  </div>;
}

export function BodyControls() {
  const { mannequin, setMannequin, setBody } = useGuestWardrobe();
  const [reset, setReset] = useState(0);
  return <section className="body-controls" aria-label="Pengaturan tubuh">
    <div className="rail-title"><h2>Ukuran tubuh</h2>
      <button type="button" className="icon-action" aria-label="Reset ukuran tubuh" title="Reset ukuran tubuh"
        onClick={() => { setBody(sampleBody); setReset(reset + 1); }}><ArrowCounterClockwiseIcon size={19} /></button>
    </div>
    <div className="switcher" role="group" aria-label="Tampilan tubuh">
      <button type="button" aria-pressed={mannequin} onClick={() => setMannequin(true)}><PersonIcon />Manekin</button>
      <button type="button" aria-pressed={!mannequin} onClick={() => setMannequin(false)}><UserIcon />Model</button>
    </div>
    {!mannequin && <FaceControls />}
    <div key={reset}>
      <BodyScan />
      <Measure field="height" />
      <Measure field="weight" />
    </div>
    <p className="body-note">Perkiraan siluet, bukan jaminan ukuran pas. Data hanya di tab ini.</p>
  </section>;
}
