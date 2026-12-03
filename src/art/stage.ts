import * as T from 'three';
import { createShip, createIsland } from './models';
import { createSeascape, waveHeight } from './seascape';
export function renderer(low: boolean) {
  const r = new T.WebGLRenderer({
    antialias: !low,
    alpha: false,
    powerPreference: low ? 'low-power' : 'high-performance',
  });
  r.setPixelRatio(Math.min(devicePixelRatio, low ? 1.15 : 1.75));
  r.outputColorSpace = T.SRGBColorSpace;
  return r;
}
export function lights(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xf5f6e4, 0x447581, 1.65));
  const sun = new T.DirectionalLight(0xffebc5, 2.15);
  sun.position.set(-23, 35, 17);
  scene.add(sun);
}
export function disposeScene(scene: T.Scene) {
  const geometry = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>();
  scene.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line) {
      geometry.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
    }
  });
  geometry.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}
export function harbor(host: HTMLElement, low: boolean) {
  const r = renderer(low),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(32, 1, 0.1, 2100);
  host.appendChild(r.domElement);
  lights(scene);
  const sea = createSeascape(scene, low);
  const flag = createShip('#a84e3c', true);
  scene.add(flag);
  const land = createIsland(9, 143);
  land.position.set(21, -0.15, -32);
  scene.add(land);
  const shore = createIsland(7, 91);
  shore.position.set(35, -0.1, 13);
  scene.add(shore);
  const far = createShip('#71575a', false);
  far.scale.setScalar(0.67);
  far.position.set(27, 0, -19);
  far.rotation.y = 1.15;
  scene.add(far);
  let frame = 0,
    prev = -200,
    w = 0,
    h = 0,
    visible = true,
    start = performance.now();
  const observer = new IntersectionObserver((e) => {
    visible = e[0].isIntersecting;
  });
  observer.observe(host);
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (!visible || document.hidden || now - prev < (low ? 95 : 56)) return;
    prev = now;
    const width = host.clientWidth,
      height = host.clientHeight;
    if (!width || !height) return;
    const narrow = width < 650;
    if (width !== w || height !== h) {
      w = width;
      h = height;
      r.setSize(w, h, false);
      cam.aspect = w / h;
      cam.fov = narrow ? 38 : 31;
      cam.setViewOffset(w, h, -w * (narrow ? 0.22 : 0.218), -h * (narrow ? 0.065 : 0.015), w, h);
      cam.updateProjectionMatrix();
    }
    const t = (now - start) / 1000;
    cam.position.set(narrow ? -18.6 : -16.5, narrow ? 6.4 : 6.15, narrow ? 10 : 8.8);
    cam.lookAt(0, 4.05, 0);
    flag.position.y = waveHeight(0, 0, t) * 0.6;
    flag.rotation.set(
      Math.sin(t * 0.67) * 0.017,
      0.07 + Math.sin(t * 0.17) * 0.016,
      Math.sin(t * 0.58) * 0.024,
    );
    far.position.y = waveHeight(far.position.x, far.position.z, t);
    sea.update(t, 0, cam);
    r.render(scene, cam);
  }
  draw(performance.now());
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    sea.dispose();
    disposeScene(scene);
    r.dispose();
    r.forceContextLoss();
    r.domElement.remove();
  };
}
