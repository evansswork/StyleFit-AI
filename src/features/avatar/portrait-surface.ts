import { Color, Mesh, MeshStandardMaterial, type Group } from "three";

type Point = { x: number; y: number };

// Build a linear mask atlas in the same normalized space as the portrait.
// Red is skin coverage, green is the visible eye, blue protects facial detail.
export function portraitSurface(canvas: HTMLCanvasElement, points: Point[], chin: number) {
  const mask = document.createElement("canvas");
  mask.width = mask.height = canvas.width;
  const ctx = mask.getContext("2d")!;
  ctx.fillRect(0,0,mask.width,mask.height);
  ctx.globalCompositeOperation = "lighter";
  const pixels = points.map(p => ({ x: 384 + 273*p.x, y: 307.2 + 380*p.y/chin }));
  function region(ids: number[], color: string, inner: number, outer: number) {
    const x = ids.reduce((sum,i) => sum + pixels[i].x,0)/ids.length;
    const y = ids.reduce((sum,i) => sum + pixels[i].y,0)/ids.length;
    ctx.fillStyle = color;
    ctx.globalAlpha = 1/32;
    for (let step=0; step<32; step++) {
      const scale = inner + (outer-inner)*step/31;
      ctx.beginPath();
      for (const i of ids) {
        const p = pixels[i];
        ctx.lineTo(x+(p.x-x)*scale,y+(p.y-y)*scale);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  region([10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,
    152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109],"red",.68,.99);
  region([33,160,158,133,153,144],"lime",.84,1.12);
  region([362,385,387,263,373,380],"lime",.84,1.12);
  region([61,37,0,267,291,314,17,84],"blue",.84,1.45);
  region([70,63,105,66,107,55,52,46],"blue",.9,1.6);
  region([336,296,334,293,300,276,282,285],"blue",.9,1.6);

  const data = canvas.getContext("2d")!.getImageData(0,0,canvas.width,canvas.height).data;
  function sample(x: number, y: number) {
    if (x<6 || y<6 || x>=canvas.width-6 || y>=canvas.height-6) return;
    const colors: number[] = [];
    for (let j=-6; j<=6; j++) for (let i=-6; i<=6; i++) {
      const k = 4*((Math.round(y)+j)*canvas.width+Math.round(x)+i);
      if (data[k+3] === 255) colors.push(k);
    }
    if (colors.length < 150) return;
    colors.sort((a,b) => data[a+1]-data[b+1]);
    const k = colors[Math.floor(colors.length/2)];
    return new Color().setRGB(data[k]/255,data[k+1]/255,data[k+2]/255).convertSRGBToLinear();
  }
  const cheek = [50,280,101,330].map(i => sample(pixels[i].x,pixels[i].y))
    .filter((c): c is Color => !!c);
  const tone = cheek.length ? cheek.reduce((sum,c) => sum.add(c),new Color(0)).multiplyScalar(1/cheek.length)
    : new Color(0xbc8871);
  // Reject light background or inconsistent samples above the forehead.
  const crown = [-42,0,42].map(dx => sample(pixels[10].x+dx,pixels[10].y-34))
    .filter((c): c is Color => !!c && c.g < tone.g*.74);
  crown.sort((a,b) => a.g-b.g);
  const hair = crown.length >= 2 && crown.at(-1)!.g-crown[0].g < .12 ? crown[0] : undefined;
  return { mask, tone, hair };
}

export function hairFinish(group: Group) {
  const materials = new Map<MeshStandardMaterial,Color>();
  group.traverse(node => {
    if (node instanceof Mesh && node.material instanceof MeshStandardMaterial) {
      const mat = node.material;
      materials.set(mat,mat.color.clone());
      mat.roughness = .54;
    }
  });
  return (color?: Color) => {
    for (const [mat,base] of materials) {
      mat.color.copy(base);
      if (color) {
        // Keep the mesh's separate root, midtone and highlight values.
        mat.color.copy(color).addScalar(.009).multiplyScalar(.42+1.55*base.g);
      }
    }
  };
}
