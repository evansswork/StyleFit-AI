import {
  Box3, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera, Scene, Vector3, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { disposeModel } from "../avatar/outfit-model";

export async function showPiece(canvas: HTMLCanvasElement, piece: "Shirt" | "Trainers", signal: AbortSignal) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: model } = await loader.loadAsync("/avatar/studio-wardrobe.glb");
  if (signal.aborted) return disposeModel(model);
  signal.addEventListener("abort", () => disposeModel(model), { once: true });
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  signal.addEventListener("abort", () => renderer.dispose(), { once: true });
  renderer.setSize(1100, 1100, false);
  const scene = new Scene();
  const key = new DirectionalLight(0xfff6ea, 2.75);
  key.position.set(-4, 4, 3);
  const rim = new DirectionalLight(0xabeaff, 3);
  rim.position.set(3, 1, -3);
  scene.add(key, rim, new HemisphereLight(0xffffff, 0xb4c7f2, 1.25));
  const part = model.getObjectByName(piece)!;
  const shoes = piece === "Trainers";
  const mesh = part.getObjectByProperty("isMesh", true) as Mesh;
  if (mesh.material instanceof MeshStandardMaterial) {
    mesh.material.color.set(shoes ? 0xffffff : 0xa7d9fc);
  }
  const bounds = new Box3().setFromObject(part, true);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  model.children.forEach(child => { child.visible = child === part; });
  model.position.sub(center);
  scene.add(model);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
  camera.zoom = 1.78 / Math.max(size.x, size.y, size.z);
  camera.updateProjectionMatrix();
  let angle = shoes ? 1 : 0.44;
  function draw() {
    camera.position.set(5 * Math.sin(angle), shoes ? 2.7 : 0.45, 5 * Math.cos(angle));
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  draw();
  return (delta: number) => {
    angle -= delta;
    draw();
  };
}
