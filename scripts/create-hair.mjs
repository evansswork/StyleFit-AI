// Original swept curtains for the StyleFit standing pose. Dimensions in mm.
import { CatmullRomCurve3, Group, Mesh, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { writeFile } from "node:fs/promises";

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const hair = new Group();
hair.name = "SweptCurtains";
hair.position.set(-.017, 1.68, .033);
hair.scale.setScalar(.001);
const tones = [0x9d7446,0xd2a765,0xf4ce89,0xe0b875].map(color =>
  new MeshStandardMaterial({color, roughness:.72}));
const cap = new Mesh(new SphereGeometry(1,40,24), tones[0]);
cap.scale.set(96,101,105);
cap.position.set(0,13,-10);
cap.rotation.x = -.32;
hair.add(cap);
function lock(points, width, tone) {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const geometry = new TubeGeometry(curve,20,1,10,false);
  const pos = geometry.attributes.position;
  for (let i=0;i<pos.count;i++) {
    const t = Math.floor(i/11)/20, center = curve.getPointAt(t);
    const r = width * (.015 + (1-t**3) * (.57 + .51*Math.sin(t*Math.PI)));
    const point = new Vector3().fromBufferAttribute(pos,i).sub(center).multiplyScalar(r).add(center);
    pos.setXYZ(i,point.x,point.y,point.z);
  }
  geometry.computeVertexNormals();
  hair.add(new Mesh(geometry,tones[tone]));
}
for (const side of [-1,1]) {
  for(let j=0;j<8;j++) {
    const z = 61-j*15;
    lock([[9,88,z],[side*45,98,z-4],[side*85,63,z-8],[side*93,12,z-12],
      [side*84,-39-j*4,z-23]],24-j*.75,1+j%3);
  }
  for(let j=0;j<5;j++) {
    const s=side, high=side<0?11:0;
    lock([[11,83,49-j*8],[10+s*29,103+high-j*3,87-j*6],
      [10+s*(52+j*5),83+high-j*2,109-j*6],
      [10+s*(61+j*6),50-j*3,113-j*7],
      [10+s*(48+j*11),6-j*4,126-j*9]],17+j,1+(j+1)%3);
  }
}
const data=await new GLTFExporter().parseAsync(hair,{binary:true});
await writeFile("public/avatar/curtains.glb",new Uint8Array(data));
