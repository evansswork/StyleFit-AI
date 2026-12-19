import { CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3, type Group } from "three";

export type Face = { canvas: HTMLCanvasElement; jaw: number };

export function portraitLayer(subject: Group) {
  const mesh = subject.getObjectByName("Portrait")!.getObjectByProperty("isMesh", true) as Mesh;
  const original = mesh.material as MeshStandardMaterial;
  const source = mesh.geometry.getAttribute("position");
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
    mesh.geometry.deleteAttribute("faceCoord");
    if (!face) return;
    for (let i = 0; i < source.count; i++) {
      point.fromBufferAttribute(source,i).multiply(mesh.scale).add(mesh.position);
      const x = (point.x + .017) / .081;
      const y = (1.658 - point.y) / .119;
      const jaw = Math.max(0, 1 - Math.abs(y - .63) / .46) * Math.max(0, Math.min(1, point.z / .084));
      position.setXYZ(i, source.getX(i) + x * jaw * face.jaw * .081 / mesh.scale.x, source.getY(i), source.getZ(i));
      coords.setXYZ(i, x, y, point.z);
    }
    mesh.geometry.setAttribute("position", position);
    mesh.geometry.setAttribute("faceCoord", coords);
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
