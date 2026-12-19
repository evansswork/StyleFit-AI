import type { portraitSurface } from "./portrait-surface";
import { CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3, type Group } from "three";

export type Face = ReturnType<typeof portraitSurface> & {
  canvas: HTMLCanvasElement;
  chin: number;
  exposure?: number;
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
  let maskTexture: CanvasTexture | undefined;
  let texture: CanvasTexture | undefined;
  let material: MeshStandardMaterial | undefined;
  const exposure = { value: 1 };
  let current: Face | null = null;
  return (face: Face | null) => {
    exposure.value = 2 ** (face?.exposure ?? 0);
    // Exposure is a uniform. Keep geometry and textures during slider drags.
    if (current === face || (current && face && current.canvas === face.canvas &&
        current.controls === face.controls && current.profile === face.profile)) return;
    current = face;
    maskTexture?.dispose();
    maskTexture = undefined;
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
    maskTexture = new CanvasTexture(face.mask);
    maskTexture.flipY = false;
    const coverage = maskTexture;
    const map = texture;
    material = original.clone();
    material.customProgramCacheKey = () => "portrait-surface-2";
    material.onBeforeCompile = shader => {
      shader.uniforms.portraitExposure = exposure;
      shader.uniforms.faceMask = { value: coverage };
      shader.uniforms.cheekTone = { value: face.tone };
      shader.uniforms.faceMap = { value: map };
      shader.vertexShader = "attribute vec3 faceCoord; varying vec3 facePos;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfacePos = faceCoord;");
      shader.fragmentShader = "uniform sampler2D faceMap, faceMask; uniform float portraitExposure; uniform vec3 cheekTone; varying vec3 facePos;\n" +
        shader.fragmentShader.replace("#include <map_fragment>", `
          #include <map_fragment>
          vec2 uvFace = vec2(.5 + .45*facePos.x, .4 + .55*facePos.y);
          vec3 zones = texture2D(faceMask,uvFace).rgb;
          vec4 skin = texture2D(faceMap,uvFace);
          float coverageFace = smoothstep(.0,1.,zones.r)*smoothstep(.048,.091,facePos.z)*skin.a;
          float wetEye = zones.g*coverageFace;
          float detailFace = max(zones.g,zones.b);
          // Suppress broad photographic shadows without flattening eyes or lips.
          vec3 lowFace = textureLod(faceMap,uvFace,5.5).rgb;
          vec3 lumFace = vec3(.2126,.7152,.0722);
          float gainFace = clamp((dot(cheekTone,lumFace)+.035)/(dot(lowFace,lumFace)+.035),.65,1.55);
          vec3 albedoFace = skin.rgb * mix(1.,gainFace,.62*(1.-detailFace));
          vec3 baseFace = diffuseColor.rgb;
          vec3 tintedFace = cheekTone * clamp(dot(baseFace,lumFace)/.35,.45,1.45);
          float surroundFace = smoothstep(.025,.085,facePos.z)*(1.-smoothstep(.78,1.12,length(facePos.xy)));
          baseFace = mix(baseFace,tintedFace,.55*surroundFace);
          diffuseColor.rgb = mix(baseFace,albedoFace,coverageFace*mix(.82,1.,detailFace));
          diffuseColor.rgb *= mix(1.,portraitExposure,max(coverageFace,.55*surroundFace));
        `).replace("#include <roughnessmap_fragment>", `
          #include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor,.57,coverageFace);
          roughnessFactor = mix(roughnessFactor,.24,wetEye);
        `);
    };
    mesh.material = material;
  };
}
