import {
  DoubleSide, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderer,
} from "three";

// A displaced sheet, lit from its screen-space tangents. Keep the fabric
// independent of the campaign photography and the product viewer.
export function mountSilk(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(1.4, window.devicePixelRatio));
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 8);
  camera.position.z = 3;
  const fabric = new ShaderMaterial({
    uniforms: { phase: { value: 0 }, wind: { value: 0 } },
    side: DoubleSide,
    vertexShader: `
      uniform float phase;
      uniform float wind;
      varying vec3 surface;
      varying vec2 clothUV;
      void main() {
        float x=position.x, v=uv.y;
        float p=phase + 0.42*wind;
        float edge=0.02 + x*x*0.41 + x*0.18 + 0.13*sin(x*5.0+p) + 0.04*cos(x*12.0-p);
        float w=v*21.0 + 1.9*sin(4.8*x-0.4*p)+sin(7.0*x+v*5.0+p)*0.65;
        float fold=sin(w)*0.14 + sin(w*1.86+x*3.0)*0.049 + 0.027*sin(w*3.4-x*6.0);
        float z=fold+0.28*sin(x*3.0+v*4.0-p)+0.12*sin(x*6.0+p*0.5);
        float y = edge - (1.0-v)*1.45 + fold*0.48 + 0.06*sin(16.0*v+x*9.0-p);
        surface = vec3(x,y,z);
        clothUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.0);
      }`,
    fragmentShader: `
      varying vec3 surface;
      varying vec2 clothUV;
      void main() {
        vec3 normal=normalize(cross(dFdx(surface),dFdy(surface)));
        vec3 light=normalize(vec3(-0.23,0.8,0.53));
        float lit=max(0.0,dot(normal,light));
        float gloss=pow(max(dot(normal,normalize(light+vec3(0.,0.,1.))),0.0),14.);
        float shimmer=pow(1.-abs(normal.z),3.0);
        float highlight=0.18*lit+0.38*gloss+0.24*shimmer;
        float fade=smoothstep(0.1,1.,clothUV.y)*0.86;
        vec3 ink=vec3(0.018,0.023,0.038);
        vec3 color=mix(ink,vec3(0.05,0.073,0.115)+vec3(0.21,0.34,0.51)*highlight,fade);
        gl_FragColor=vec4(color,1.);
      }`,
  });
  const sheet = new Mesh(new PlaneGeometry(2.5, 2, 220, 150), fabric);
  scene.add(sheet);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0, last = 0, running = false, wind = 0;
  function paint() {
    renderer.render(scene, camera);
  }
  function animate(now: number) {
    if (!running) return;
    if (now - last > 40) {
      fabric.uniforms.phase.value += Math.min(now - last, 70) * 0.00032;
      fabric.uniforms.wind.value += (wind - fabric.uniforms.wind.value) * 0.08;
      last = now;
      paint();
    }
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(frame);
    running = canvas.dataset.paused !== "true" && !motion.matches && !document.hidden;
    if (running) frame = requestAnimationFrame(animate);
  }
  const resize = new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    paint();
  });
  function move(e: PointerEvent) { wind = e.clientX / innerWidth - 0.5; }
  const pause = new MutationObserver(sync);
  pause.observe(canvas, { attributes: true, attributeFilter: ["data-paused"] });
  resize.observe(canvas);
  window.addEventListener("pointermove", move);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  sync();
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    pause.disconnect();
    window.removeEventListener("pointermove", move);
    document.removeEventListener("visibilitychange", sync);
    motion.removeEventListener("change", sync);
    sheet.geometry.dispose();
    fabric.dispose();
    renderer.dispose();
  };
}
