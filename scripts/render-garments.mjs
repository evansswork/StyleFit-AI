// Render the same local wardrobe meshes as the viewer using a single offline WebGL context.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const browser = await chromium.launch(process.env.CHROME ? { channel: "chrome" } : {});
try {
  const page = await browser.newPage();
  await page.route("**/*", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body:
      '<script type="importmap">{"imports":{"three":"/build/three.module.js","three/addons/":"/examples/jsm/"}}</script>' });
    if (path === "/wardrobe.glb") return route.fulfill({ path: resolve("public/avatar/studio-wardrobe.glb") });
    if (!path.endsWith(".js")) return route.abort();
    return route.fulfill({ path: resolve("node_modules/three", path.slice(1)), contentType: "application/javascript" });
  });
  await page.goto("http://localhost/");
  const renders = await page.evaluate(async () => {
    const T = await import("three");
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const { MeshoptDecoder } = await import("three/addons/libs/meshopt_decoder.module.js");
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene: model } = await loader.loadAsync("/wardrobe.glb");
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(480, 480);
    const scene = new T.Scene();
    const key = new T.DirectionalLight(0xffffff, 2.4);
    key.position.set(-4, 5, 3);
    scene.add(model, key, new T.HemisphereLight(0xffffff, 0xffffff, 1.6));
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
    const result = {};
    for (const name of ["Tee", "Shirt", "Denim", "Chinos", "Outer", "Shoes", "Trainers"]) {
      const shoes = ["Shoes", "Trainers"].includes(name);
      model.children.forEach(child => { child.visible = child.name === name; });
      const part = model.getObjectByName(name);
      part.getObjectByProperty("isMesh", true).material.color.set(0xffffff);
      model.rotation.y = shoes ? -1.02 : -0.12;
      const box = new T.Box3().setFromObject(part, true);
      const size = box.getSize(new T.Vector3());
      const center = box.getCenter(new T.Vector3());
      camera.position.copy(center).add(new T.Vector3(0, shoes ? 1.8 : 0.42, 5));
      camera.lookAt(center);
      camera.zoom = 1.88 / Math.max(size.x, size.y, shoes ? size.z : 0);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      result[name] = renderer.domElement.toDataURL("image/webp", 0.91).split(",")[1];
    }
    return result;
  });
  await mkdir("public/avatar/pieces", { recursive: true });
  for (const [name, data] of Object.entries(renders)) {
    await writeFile("public/avatar/pieces/" + name + ".webp", Buffer.from(data, "base64"));
  }
} finally {
  await browser.close();
}
