import * as T from 'three';
import { createShip, createIsland } from '../art/models';
import { createSeascape, waveHeight } from '../art/seascape';
import { disposeScene, lights, renderer } from '../art/stage';
import {
  colors,
  dist,
  islands,
  RADIUS,
  stormZone,
  type Game,
  type GameEvent,
  type Point,
} from './sim';
import { sound } from './audio';

function ring(radius: number, color: number, opacity: number) {
  const g = new T.BufferGeometry().setFromPoints(
    Array.from(
      { length: 161 },
      (_, i) =>
        new T.Vector3(
          Math.sin((i * Math.PI) / 80) * radius,
          0,
          Math.cos((i * Math.PI) / 80) * radius,
        ),
    ),
  );
  return new T.Line(g, new T.LineBasicMaterial({ color, transparent: true, opacity }));
}
function pickup(kind: 'chest' | 'supply') {
  const group = new T.Group();
  const wood = new T.MeshStandardMaterial({ color: kind === 'chest' ? 0x955021 : 0x765334 }),
    trim = new T.MeshStandardMaterial({
      color: kind === 'chest' ? 0xe9b755 : 0x73bcb4,
      metalness: 0.23,
      roughness: 0.62,
    });
  if (kind === 'chest') {
    const box = new T.Mesh(new T.BoxGeometry(2.25, 1.25, 1.45), wood);
    box.position.y = 0.65;
    group.add(box);
    const lid = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 2.22, 8, 1, false, 0, Math.PI), wood);
    lid.rotation.set(0, 0, Math.PI / 2);
    lid.position.y = 1.25;
    group.add(lid);
    for (const x of [-0.72, 0.72]) {
      const band = new T.Mesh(new T.BoxGeometry(0.19, 1.53, 1.5), trim);
      band.position.set(x, 0.78, 0);
      group.add(band);
    }
    const lock = new T.Mesh(new T.BoxGeometry(0.37, 0.4, 0.12), trim);
    lock.position.set(0, 0.95, 0.78);
    group.add(lock);
  } else {
    const barrel = new T.Mesh(new T.CylinderGeometry(0.8, 0.72, 2.05, 10), wood);
    barrel.position.y = 0.8;
    group.add(barrel);
    for (const h of [0.18, 1.35]) {
      const band = new T.Mesh(new T.CylinderGeometry(0.81, 0.81, 0.17, 10), trim);
      band.position.y = h;
      group.add(band);
    }
  }
  const halo = ring(2.25, kind === 'chest' ? 0xffcf70 : 0x84e6d6, 0.8);
  halo.position.y = 0.16;
  group.add(halo);
  return group;
}
function puffTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d')!;
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      d = 12 * Math.sqrt(i / 24),
      x = 32 + Math.cos(a) * d,
      y = 32 + Math.sin(a) * d,
      r = 9 + (i % 7);
    const gradient = c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, 'rgba(255,255,255,.46)');
    gradient.addColorStop(0.43, 'rgba(255,255,255,.26)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gradient;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return new T.CanvasTexture(canvas);
}
type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  style: 'flash' | 'smoke' | 'water' | 'wake' | 'gold';
};
const tint = { flash: 0xffbd53, smoke: 0x787978, water: 0xc5f6ee, wake: 0x98d4d1, gold: 0xffdc81 };
export class BattleView {
  private r: T.WebGLRenderer;
  private scene = new T.Scene();
  private cam = new T.PerspectiveCamera(47, 1, 0.25, 2200);
  private sea: ReturnType<typeof createSeascape>;
  private boats: T.Group[] = [];
  private items: T.Group[] = [];
  private bullets: T.InstancedMesh;
  private fx: T.InstancedMesh;
  private particles: Particle[] = [];
  private obj = new T.Object3D();
  private zone = ring(1, 0xaeb0ff, 0.92);
  private marker = ring(4.1, 0xffcd78, 0.83);
  private eventId: number;
  private lastTime = 0;
  private trail = 0;
  private w = 0;
  private h = 0;
  private centered = false;
  private look = new T.Vector3();
  private projected = new T.Vector3();
  private ray = new T.Raycaster();
  private plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private puff: T.CanvasTexture;
  private color = new T.Color();
  private labels: HTMLSpanElement[] = [];
  dragLocked = false;
  constructor(
    private host: HTMLElement,
    g: Game,
    private low: boolean,
  ) {
    this.r = renderer(low);
    host.appendChild(this.r.domElement);
    lights(this.scene);
    this.sea = createSeascape(this.scene, low);
    this.eventId = g.events.at(-1)?.id ?? 0;
    this.lastTime = g.time;
    for (const k of islands) {
      const group = createIsland(k.r, 31 + Math.round(k.x));
      group.position.set(k.x, 0, k.z);
      this.scene.add(group);
    }
    for (const s of g.ships) {
      const boat = createShip(colors[s.id], !low && s.id === 0);
      this.boats.push(boat);
      this.scene.add(boat);
      const label = document.createElement('span');
      label.className = 'sea-label';
      host.append(label);
      this.labels.push(label);
    }
    for (const l of g.loot) {
      const p = pickup(l.kind);
      this.items.push(p);
      this.scene.add(p);
    }
    this.bullets = new T.InstancedMesh(
      new T.SphereGeometry(0.39, 7, 5),
      new T.MeshBasicMaterial({ color: 0xffd492 }),
      96,
    );
    this.puff = puffTexture();
    this.fx = new T.InstancedMesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({
        map: this.puff,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      low ? 240 : 440,
    );
    this.bullets.frustumCulled = this.fx.frustumCulled = false;
    this.scene.add(this.bullets, this.fx, this.zone, this.marker, ring(RADIUS, 0xe9c375, 0.48));
  }
  ground(cx: number, cy: number): Point | null {
    const rect = this.host.getBoundingClientRect();
    this.ray.setFromCamera(
      new T.Vector2(
        ((cx - rect.left) / rect.width) * 2 - 1,
        1 - ((cy - rect.top) / rect.height) * 2,
      ),
      this.cam,
    );
    const hit = this.ray.ray.intersectPlane(this.plane, this.projected);
    return hit ? { x: hit.x, z: hit.z } : null;
  }
  touchesOwnShip(cx: number, cy: number, id: number) {
    const rect = this.host.getBoundingClientRect(),
      boat = this.boats[id];
    this.ray.setFromCamera(
      new T.Vector2(
        ((cx - rect.left) / rect.width) * 2 - 1,
        1 - ((cy - rect.top) / rect.height) * 2,
      ),
      this.cam,
    );
    if (this.ray.intersectObject(boat, true).length) return true;
    this.projected.copy(boat.position);
    this.projected.y += 2.2;
    this.projected.project(this.cam);
    return (
      Math.hypot(
        ((this.projected.x + 1) * rect.width) / 2 + rect.left - cx,
        ((1 - this.projected.y) * rect.height) / 2 + rect.top - cy,
      ) < 36
    );
  }
  private burst(e: GameEvent) {
    const count =
      e.kind === 'sink'
        ? 37
        : e.kind === 'fire'
          ? 15
          : e.kind === 'hit'
            ? 20
            : e.kind === 'splash'
              ? 9
              : 8;
    for (let i = 0; i < (this.low ? Math.ceil(count * 0.65) : count); i++) {
      let style: Particle['style'] =
        e.kind === 'loot' || e.kind === 'repair'
          ? 'gold'
          : e.kind === 'splash' || e.kind === 'boost'
            ? 'water'
            : i % 3 === 0
              ? 'flash'
              : 'smoke';
      if (e.kind === 'sink' && i % 4 === 1) style = 'water';
      const life = style === 'flash' ? 0.18 + Math.random() * 0.14 : 0.48 + Math.random() * 0.58;
      const out = e.kind === 'fire' ? 4 : 0;
      this.particles.push({
        x: e.x,
        y: e.kind === 'fire' ? 1.5 : 0.9,
        z: e.z,
        vx: (Math.random() - 0.5) * 6 - Math.sin(e.angle) * out,
        vy: 1.5 + Math.random() * (style === 'water' ? 8 : 4),
        vz: (Math.random() - 0.5) * 6 + Math.cos(e.angle) * out,
        life,
        max: life,
        size: 0.3 + Math.random() * (e.kind === 'sink' ? 1.25 : 0.65),
        style,
      });
    }
  }
  render(g: Game, id: number, lang: 'zh' | 'en') {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    if (this.w !== w || this.h !== h) {
      this.r.setSize(w, h, false);
      this.cam.aspect = w / h;
      this.cam.updateProjectionMatrix();
      this.w = w;
      this.h = h;
    }
    const me = g.ships[id],
      t = g.time,
      dt = Math.min(0.3, Math.max(0, t - this.lastTime));
    this.lastTime = t;
    if (!this.centered) {
      this.look.set(me.x, 0, me.z + 3);
      this.centered = true;
    }
    if (!this.dragLocked)
      this.look.lerp(this.projected.set(me.x, 0, me.z + 3), 1 - Math.exp(-dt * 4.8));
    const portrait = w / h < 0.85,
      high = portrait ? 53 : 38;
    this.cam.position.set(this.look.x, high, this.look.z - (portrait ? 36 : 31));
    this.cam.lookAt(this.look);
    this.cam.updateMatrixWorld();
    this.sea.update(t, g.mode === 'storm' ? 0.65 : 0, this.cam);
    for (const s of g.ships) {
      const b = this.boats[s.id],
        down = s.down > 0,
        phase = down ? 5 - s.down : 0,
        y = waveHeight(s.x, s.z, t);
      b.position.set(s.x, y - 0.05 - Math.min(8, phase * 2.4), s.z);
      b.rotation.set(
        Math.sin(t * 1.1 + s.id) * 0.027,
        -s.heading,
        Math.sin(t * 1.24 + s.x * 0.1) * 0.045 + Math.min(1, phase) * 0.65,
      );
      b.visible = phase < 2.2;
      const label = this.labels[s.id];
      this.projected.set(s.x, y + 10.25, s.z).project(this.cam);
      label.hidden =
        down ||
        Math.abs(this.projected.x) > 0.95 ||
        Math.abs(this.projected.y) > 0.82 ||
        this.projected.z > 1;
      if (!label.hidden) {
        const text = s.id === id ? (lang === 'zh' ? '你' : 'YOU') : s.name;
        if (label.textContent !== text) label.textContent = text;
        label.style.transform =
          'translate(' +
          ((this.projected.x + 1) * w) / 2 +
          'px,' +
          ((1 - this.projected.y) * h) / 2 +
          'px) translate(-50%,-50%)';
        label.dataset.own = String(s.id === id);
      }
    }
    this.marker.visible = !me.down;
    this.marker.position.set(me.x, waveHeight(me.x, me.z, t) + 0.12, me.z);
    if (g.mode === 'storm') {
      const z = stormZone(t);
      this.zone.visible = true;
      this.zone.position.set(z.x, 0.25, z.z);
      this.zone.scale.setScalar(z.r);
    } else this.zone.visible = false;
    for (const item of g.loot) {
      const p = this.items[item.id];
      p.visible = !item.wait;
      p.position.set(item.x, waveHeight(item.x, item.z, t), item.z);
      p.rotation.set(0, 0.3 + Math.sin(t * 0.5 + item.id) * 0.13, Math.sin(t + item.id) * 0.09);
    }
    this.bullets.count = Math.min(g.shots.length, 96);
    g.shots.slice(0, 96).forEach((p, i) => {
      this.obj.position.set(p.x, 0.8 + Math.sin((Math.PI * p.life) / 1.38) * 1.25, p.z);
      this.obj.scale.set(1, 1, 1.8);
      this.obj.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
      this.obj.updateMatrix();
      this.bullets.setMatrixAt(i, this.obj.matrix);
    });
    this.bullets.instanceMatrix.needsUpdate = true;
    for (const e of g.events)
      if (e.id > this.eventId) {
        this.eventId = e.id;
        this.burst(e);
        sound.effect(e.kind, Math.max(0.04, 1 - dist(me, e) / 65) * (e.ship === id ? 1 : 0.75));
      }
    this.trail += dt;
    if (this.trail > 0.13) {
      this.trail = 0;
      for (const s of g.ships)
        if (!s.down && Math.abs(s.speed) > 1)
          for (const side of [-1, 1]) {
            const sin = Math.sin(s.heading),
              cos = Math.cos(s.heading),
              life = 1.5;
            this.particles.push({
              x: s.x + sin * 4 + side * cos * 0.9,
              z: s.z - cos * 4 + side * sin * 0.9,
              y: 0,
              vx: side * cos * 1.2,
              vy: 0,
              vz: side * sin * 1.2,
              life,
              max: life,
              size: 0.45,
              style: 'wake',
            });
          }
    }
    this.particles = this.particles
      .filter((p) => (p.life -= dt) > 0)
      .slice(-this.fx.instanceMatrix.count);
    this.fx.count = this.particles.length;
    this.particles.forEach((p, i) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.style === 'water') p.vy -= 12 * dt;
      const frac = p.life / p.max,
        k =
          p.size *
          (p.style === 'smoke'
            ? 1 + 1.2 * (1 - frac)
            : p.style === 'wake'
              ? 1 + 2 * (1 - frac)
              : 1) *
          Math.min(1, frac * 3);
      const wake = p.style === 'wake';
      this.obj.position.set(p.x, wake ? waveHeight(p.x, p.z, t) + 0.13 : p.y, p.z);
      this.obj.scale.set(k * (wake ? 2.2 : 1.5), k * (wake ? 0.75 : 1.5), 1);
      if (wake) this.obj.rotation.set(-Math.PI / 2, 0, Math.atan2(p.vz, p.vx));
      else this.obj.quaternion.copy(this.cam.quaternion);
      this.obj.updateMatrix();
      this.fx.setMatrixAt(i, this.obj.matrix);
      this.fx.setColorAt(i, this.color.setHex(tint[p.style]));
    });
    this.fx.instanceMatrix.needsUpdate = true;
    if (this.fx.instanceColor) this.fx.instanceColor.needsUpdate = true;
    this.r.render(this.scene, this.cam);
  }
  dispose() {
    this.puff.dispose();
    this.sea.dispose();
    disposeScene(this.scene);
    this.r.dispose();
    this.r.forceContextLoss();
    this.r.domElement.remove();
    this.labels.forEach((e) => e.remove());
  }
}
