import { CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3, type Group } from "three";

export type Face = {
  canvas: HTMLCanvasElement;
  chin: number;
  profile?: Face["controls"];
  controls: { id: number; x: number; y: number; r: number; dx: number; dy: number; dz: number }[];
};

export function portraitLayer(subject: Group) {
  const mesh = subject.getObjectByName("Portrait")!.getObjectByProperty("isMesh", true) as Mesh;
  const original = mesh.material as MeshStandardMaterial;
  const source = mesh.geometry.getAttribute("position");
  const normals = mesh.geometry.getAttribute("normal");
  const position = new Float32BufferAttribute(new Float32Array(source.count * 3), 3);
  const coords = new Float32BufferAttribute(new Float32Array(source.count * 3), 3);
  const point = new Vector3();
  let texture: CanvasTexture | undefined;
  let material: MeshStandardMaterial | undefined;
  let current: Face | null = null;
  return (face: Face | null) => {
    if (current === face) return;
    current = face;
    texture?.dispose();
    material?.dispose();
    texture = undefined;
    material = undefined;
    mesh.material = original;
    mesh.geometry.setAttribute("position", source);
    mesh.geometry.setAttribute("normal", normals);
    mesh.geometry.deleteAttribute("faceCoord");
    if (!face) return;
    for (let i = 0; i < source.count; i++) {
      point.fromBufferAttribute(source,i).multiply(mesh.scale).add(mesh.position);
      const x = (point.x + .017) / .064;
      const y = (1.658 - point.y) / .064;
      let dx = 0, dy = 0, dz = 0, total = 0;
      const front = Math.max(0, Math.min(1, (point.z - .036) / .057));
      if (front && y > -1 && y < 2.05) {
        for (const c of face.profile ?? face.controls) {
          const d = ((x-c.x)**2 + (y-c.y)**2) / (c.r*c.r);
          const w = Math.max(0, 1 - d/2.25) ** 2;
          total += w;
          dx += w*c.dx;
          dy += w*c.dy;
          dz += w*c.dz;
        }
      }
      const weight = front / Math.max(1,total);
      position.setXYZ(i, source.getX(i) + dx*weight*.064/mesh.scale.x,
        source.getY(i) - dy*weight*.064/mesh.scale.y,
        source.getZ(i) + dz*weight*.064/mesh.scale.z);
      coords.setXYZ(i, (x+dx*weight)*.79, (y+dy*weight)*.9/face.chin, point.z);
    }
    mesh.geometry.setAttribute("position", position);
    mesh.geometry.setAttribute("faceCoord", coords);
    mesh.geometry.deleteAttribute("normal");
    mesh.geometry.computeVertexNormals();
    texture = new CanvasTexture(face.canvas);
    texture.flipY = false;
    texture.colorSpace = SRGBColorSpace;
    const map = texture;
    material = original.clone();
    material.customProgramCacheKey = () => "portrait-fit-1";
    material.onBeforeCompile = shader => {
      shader.uniforms.faceMap = { value: map };
      shader.vertexShader = "attribute vec3 faceCoord; varying vec3 facePos;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfacePos = faceCoord;");
      shader.fragmentShader = "uniform sampler2D faceMap; varying vec3 facePos;\n" +
        shader.fragmentShader.replace("#include <map_fragment>", `
          #include <map_fragment>
          vec2 uvFace = vec2(.5 + .45*facePos.x, .4 + .55*facePos.y);
          float mask = (1.0-smoothstep(.71, .99, length(vec2(facePos.x, (facePos.y-.16)*1.16)))) * smoothstep(.052,.099,facePos.z);
          vec4 skin = texture2D(faceMap,uvFace);
          diffuseColor.rgb = mix(diffuseColor.rgb,skin.rgb,mask*skin.a);
        `);
    };
    mesh.material = material;
  };
}
