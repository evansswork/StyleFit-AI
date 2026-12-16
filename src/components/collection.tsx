import Image from "next/image";
import type { ReactNode } from "react";

export function PageTitle({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="stylist-intro">
    <div><h1>{title}</h1>{children}</div>
    {action}
  </div>;
}

// Local renders from the studio wardrobe. Keep product illustrations distinct
// from photos and from the interactive try-on.
export function Collection({ casual = false, color }: { casual?: boolean; color?: string | null }) {
  return <div className="collection-art" aria-hidden="true">
    <Image src={casual ? "/avatar/pieces/Denim.webp" : "/avatar/pieces/Chinos.webp"} width={480} height={480} alt="" loading="eager" unoptimized />
    <span style={{backgroundColor: color ?? "#c1d7ef", backgroundImage: casual ? "url(/avatar/pieces/Tee.webp)" : "url(/avatar/pieces/Shirt.webp)",
      maskImage: casual ? "url(/avatar/pieces/Tee.webp)" : "url(/avatar/pieces/Shirt.webp)"}} />
    <Image src="/avatar/pieces/Trainers.webp" width={480} height={480} alt="" loading="eager" unoptimized />
  </div>;
}
