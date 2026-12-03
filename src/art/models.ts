import * as THREE from 'three';

type Point = [number, number, number];
type UV = [number, number];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Point, b: Point, t: number): Point => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const tau = Math.PI * 2;
const wood = '#68432e',
  darkWood = '#42312b',
  tar = '#3a3932',
  brass = '#bf9652';
const colors = new Map<string, THREE.Color>();

// Static details share a vertex-colored mesh, so the ropes and fittings cost one draw.
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  uvs: number[] = [];
  normals: number[] = [];

  tri(a: Point, b: Point, c: Point, color: string, uv?: [UV, UV, UV]) {
    let rgb = colors.get(color);
    if (!rgb) {
      rgb = new THREE.Color(color);
      colors.set(color, rgb);
    }
    this.positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.colors.push(rgb.r, rgb.g, rgb.b);
    if (uv) this.uvs.push(...uv[0], ...uv[1], ...uv[2]);
  }

  quad(a: Point, b: Point, c: Point, d: Point, color: string) {
    this.tri(a, b, d, color);
    this.tri(b, c, d, color);
  }

  rod(a: Point, b: Point, r0: number, r1: number, color: string, sides = 6) {
    const axis = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const side = new THREE.Vector3()
      .crossVectors(
        axis,
        Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0),
      )
      .normalize();
    const other = new THREE.Vector3().crossVectors(axis, side);
    const ring = (p: Point, r: number, i: number): Point => {
      const u = Math.cos((i * tau) / sides) * r,
        v = Math.sin((i * tau) / sides) * r;
      return [
        p[0] + u * side.x + v * other.x,
        p[1] + u * side.y + v * other.y,
        p[2] + u * side.z + v * other.z,
      ];
    };
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const p = ring(a, r0, i),
        q = ring(a, r0, j),
        s = ring(b, r1, i),
        t = ring(b, r1, j);
      this.quad(p, q, t, s, color);
      if (r0 > 0) this.tri(a, q, p, color);
      if (r1 > 0) this.tri(b, s, t, color);
    }
  }

  box(cx: number, cy: number, cz: number, w: number, h: number, l: number, color: string) {
    const p = (i: number, j: number, k: number): Point => [
      cx + (i * w) / 2,
      cy + (j * h) / 2,
      cz + (k * l) / 2,
    ];
    const a = p(-1, -1, -1),
      b = p(1, -1, -1),
      c = p(1, -1, 1),
      d = p(-1, -1, 1);
    const e = p(-1, 1, -1),
      f = p(1, 1, -1),
      g = p(1, 1, 1),
      k = p(-1, 1, 1);
    this.quad(a, b, c, d, color);
    this.quad(e, k, g, f, color);
    this.quad(a, e, f, b, color);
    this.quad(b, f, g, c, color);
    this.quad(c, g, k, d, color);
    this.quad(d, k, e, a, color);
  }

  mesh(material: THREE.Material, name: string) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (this.uvs.length) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    if (this.normals.length)
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    else geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    return mesh;
  }
}

function randomFrom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let paintedTimber: THREE.MeshStandardMaterial | undefined;
function solidMaterial() {
  return (paintedTimber ??= new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.83,
  }));
}

const clothMaterials = new Map<boolean, THREE.MeshStandardMaterial>();
function clothMaterial(marked: boolean) {
  const saved = clothMaterials.get(marked);
  if (saved) return saved;
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    side: THREE.FrontSide,
  });
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const { width: w, height: h } = canvas;
      const grain = randomFrom(712);
      const shade = ctx.createLinearGradient(0, 0, w * 0.22, h);
      shade.addColorStop(0, '#eee4cb');
      shade.addColorStop(0.28, '#fff9e6');
      shade.addColorStop(0.72, '#f9efd5');
      shade.addColorStop(1, '#e8d8b4');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2900; i++) {
        ctx.fillStyle = grain() > 0.5 ? 'rgba(103,72,38,0.072)' : 'rgba(255,255,250,0.35)';
        ctx.fillRect(grain() * w, grain() * h, 0.6 + grain() * 2.4, 0.6);
      }
      for (let i = 0; i < 9; i++) {
        const u = (i + 0.52) / 9;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(200,165,109,.08)' : 'rgba(255,255,255,.055)';
        ctx.fillRect(u * w, 0, w / 9, h);
        ctx.strokeStyle = 'rgba(122,96,65,.31)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(u * w, 0);
        ctx.quadraticCurveTo(u * w + 3, h * 0.65, u * w, h);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,251,.55)';
        ctx.fillRect(u * w + 2, 0, 1.4, h);
      }
      ctx.strokeStyle = 'rgba(129,106,72,.26)';
      ctx.lineWidth = 1.1;
      for (const y of [0.08, 0.15, 0.94, 0.976]) {
        ctx.beginPath();
        ctx.moveTo(0, y * h);
        ctx.quadraticCurveTo(w / 2, y * h + 6, w, y * h);
        ctx.stroke();
      }
      for (let i = 1; i < 14; i++) {
        const x = (w * i) / 14;
        ctx.beginPath();
        ctx.moveTo(x, h * 0.15 + 3);
        ctx.lineTo(x - 1.3, h * 0.18 + 4);
        ctx.stroke();
      }
      if (marked) {
        const cx = w * 0.4,
          cy = h * 0.52;
        ctx.fillStyle = '#4b5143';
        ctx.strokeStyle = '#997746';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy - 26, 10, -0.48 * Math.PI, 1.48 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 1.5, cy - 42);
        ctx.lineTo(cx - 6.2, cy - 24);
        ctx.lineTo(cx + 0.2, cy - 24);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 3, cy - 35);
        ctx.lineTo(cx + 8.2, cy - 25);
        ctx.lineTo(cx + 2.2, cy - 25);
        ctx.fill();
        ctx.font = 'italic 600 46px Georgia, "Times New Roman", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Styling', cx, cy + 7);
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(cx - 36, cy + 32);
        ctx.lineTo(cx + 36, cy + 32);
        ctx.stroke();
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      mat.map = texture;
    }
  }
  clothMaterials.set(marked, mat);
  return mat;
}

// Emit the reverse with its own UVs so the sailmaker's mark reads from either broadside.
function clothPatch(
  batch: Batch,
  sample: (u: number, v: number) => Point,
  nx: number,
  ny: number,
  color: string,
) {
  const normals: Point[][] = [];
  for (let j = 0; j <= ny; j++) {
    const row: Point[] = [];
    const v = Math.max(0.0005, Math.min(0.9995, j / ny));
    for (let i = 0; i <= nx; i++) {
      const u = Math.max(0.0005, Math.min(0.9995, i / nx));
      const l = sample(u - 0.0005, v),
        r = sample(u + 0.0005, v),
        b = sample(u, v - 0.0005),
        t = sample(u, v + 0.0005);
      const horizontal = new THREE.Vector3(r[0] - l[0], r[1] - l[1], r[2] - l[2]);
      const normal = horizontal
        .cross(new THREE.Vector3(t[0] - b[0], t[1] - b[1], t[2] - b[2]))
        .normalize();
      row.push([normal.x, normal.y, normal.z]);
    }
    normals.push(row);
  }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const u = i / nx,
        v = j / ny,
        U = (i + 1) / nx,
        V = (j + 1) / ny;
      const a = sample(u, v),
        b = sample(U, v),
        c = sample(U, V),
        d = sample(u, V);
      batch.tri(a, b, d, color, [
        [u, v],
        [U, v],
        [u, V],
      ]);
      batch.tri(b, c, d, color, [
        [U, v],
        [U, V],
        [u, V],
      ]);
      batch.tri(d, b, a, color, [
        [1 - u, V],
        [1 - U, v],
        [1 - u, v],
      ]);
      batch.tri(d, c, b, color, [
        [1 - u, V],
        [1 - U, V],
        [1 - U, v],
      ]);
      const A = normals[j][i],
        B = normals[j][i + 1],
        C = normals[j + 1][i + 1],
        D = normals[j + 1][i];
      batch.normals.push(...A, ...B, ...D, ...B, ...C, ...D);
      for (const n of [D, B, A, D, C, B]) batch.normals.push(-n[0], -n[1], -n[2]);
    }
}

const stations = [
  // Distance from center, beam at rail, height of deck above water.
  [-5.08, 1.08, 2.04],
  [-4.68, 1.43, 1.95],
  [-3.8, 1.65, 1.73],
  [-2.45, 1.73, 1.52],
  [-0.75, 1.74, 1.45],
  [1.05, 1.68, 1.44],
  [2.55, 1.49, 1.49],
  [3.72, 1.15, 1.6],
  [4.62, 0.72, 1.78],
  [5.35, 0.29, 1.95],
  [5.57, 0.035, 2.03],
];
function station(z: number) {
  const k = stations.findIndex((s) => s[0] >= z);
  if (k <= 0) return k < 0 ? stations[stations.length - 1] : stations[0];
  const a = stations[k - 1],
    b = stations[k],
    t = (z - a[0]) / (b[0] - a[0]);
  return [z, mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

export function createShip(accent = '#a34c39', detailed = true): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Three-masted frigate';
  const body = new Batch(),
    plain = new Batch(),
    badge = new Batch();
  const rope = (a: Point, b: Point, r = 0.016, c = tar) => body.rod(a, b, r, r, c, 3);
  const timber = (a: Point, b: Point, r: number, s: number, c = wood) =>
    body.rod(a, b, r, s, c, detailed ? 8 : 5);
  const hullPoint = (st: number[], height: number, width: number, side: number, off = 0): Point => [
    side * (st[1] * width + off),
    mix(-0.93, st[2], height),
    st[0],
  ];
  const rings: [number, number, string][] = [
    [0, 0.035, '#463329'],
    [0.12, 0.42, '#785640'],
    [0.22, 0.69, '#815740'],
    [0.31, 0.84, '#926749'],
    [0.4, 0.93, '#624535'],
    [0.47, 0.978, '#4c392d'],
    [0.53, 1.005, '#4e4034'],
    [0.6, 1.022, '#3c3630'],
    [0.63, 1.027, '#bb965e'],
    [0.665, 1.03, '#493b2f'],
    [0.695, 1.03, '#977546'],
    [0.775, 1.02, '#ac8958'],
    [0.805, 1.018, '#ceb477'],
    [0.825, 1.014, '#3f3c31'],
    [0.895, 1.006, '#343a33'],
    [0.952, 1, '#394035'],
    [0.974, 1, '#a68651'],
    [1, 0.997, '#4c3b2c'],
  ];
  for (const side of [-1, 1]) {
    for (let i = 0; i < stations.length - 1; i++) {
      const a = stations[i],
        b = stations[i + 1];
      for (let j = 0; j < rings.length - 1; j++) {
        const lo = rings[j],
          hi = rings[j + 1];
        body.quad(
          hullPoint(a, lo[0], lo[1], side),
          hullPoint(b, lo[0], lo[1], side),
          hullPoint(b, hi[0], hi[1], side),
          hullPoint(a, hi[0], hi[1], side),
          lo[2],
        );
      }
      for (const [h, w, r, color] of [
        [0.602, 1.025, 0.026, brass],
        [0.825, 1.018, 0.024, '#e1b870'],
        [1, 0.999, 0.046, wood],
      ] as const) {
        timber(hullPoint(a, h, w, side), hullPoint(b, h, w, side), r, r, color);
      }
    }
  }
  for (const st of [stations[0], stations[stations.length - 1]]) {
    for (let j = 0; j < rings.length - 1; j++) {
      const [h, w, c] = rings[j],
        [H, W] = rings[j + 1];
      body.quad(
        hullPoint(st, h, w, -1),
        hullPoint(st, h, w, 1),
        hullPoint(st, H, W, 1),
        hullPoint(st, H, W, -1),
        c,
      );
    }
  }
  const planks = ['#9c7650', '#b3895e', '#bc9164', '#ad8255', '#c39869', '#a97d51', '#b88b5c'];
  const nPlanks = detailed ? 17 : 9;
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i],
      b = stations[i + 1];
    for (let j = 0; j < nPlanks; j++) {
      const u = (j / nPlanks) * 2 - 1,
        v = ((j + 1) / nPlanks) * 2 - 1;
      const surface = (s: number[], k: number): Point => [
        s[1] * 0.99 * k,
        s[2] + 0.025 * (1 - Math.abs(k)),
        s[0],
      ];
      body.quad(
        surface(a, u),
        surface(b, u),
        surface(b, v),
        surface(a, v),
        planks[(j * 5 + Math.floor((i + (j % 3)) / 3)) % planks.length],
      );
    }
  }
  // The ochre gun strake, individual gunports and their hollow brass-rimmed muzzles.
  for (const side of [-1, 1]) {
    for (let n = 0; n < 8; n++) {
      const z = -4 + n * 1.015,
        [, w, h] = station(z),
        cx = side * w * 1.025,
        cy = mix(-0.93, h, 0.745);
      body.box(cx, cy, z, 0.09, 0.34, 0.4, '#322d26');
      body.box(cx + side * 0.045, cy + 0.205, z, 0.17, 0.048, 0.43, wood);
      const breech: Point = [cx - side * 0.065, cy - 0.012, z],
        muzzle: Point = [cx + side * 0.245, cy + 0.005, z];
      body.rod(breech, muzzle, 0.099, 0.085, '#554d3c', 6);
      body.rod(
        [muzzle[0] - side * 0.055, muzzle[1], z],
        [muzzle[0] + side * 0.015, muzzle[1], z],
        0.097,
        0.097,
        brass,
        7,
      );
      body.rod(
        [muzzle[0] + side * 0.016, muzzle[1], z],
        [muzzle[0] + side * 0.022, muzzle[1], z],
        0.066,
        0.066,
        '#262b29',
        7,
      );
    }
    let last: Point | undefined;
    for (let i = 0; i <= 17; i++) {
      const z = mix(-4.99, 5.48, i / 17),
        [, w, h] = station(z),
        base: Point = [side * w * 0.98, h, z],
        high: Point = [side * w * 0.985, h + 0.3, z];
      timber(base, high, 0.034, 0.027, darkWood);
      if (last) timber(last, high, 0.027, 0.027, brass);
      last = high;
    }
  }
  const stern = stations[0],
    windowY = 1.46,
    sternZ = stern[0] - 0.032;
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.35;
    body.box(x, windowY, sternZ, 0.29, 0.32, 0.045, brass);
    body.box(x, windowY, sternZ - 0.028, 0.227, 0.237, 0.025, '#455a56');
    body.box(x, windowY, sternZ - 0.045, 0.026, 0.24, 0.01, '#c8a567');
    body.box(x, windowY + 0.012, sternZ - 0.045, 0.23, 0.025, 0.01, '#c8a567');
  }
  for (const y of [1.19, 1.72, 1.92])
    timber([-1, y, sternZ - 0.03], [1, y, sternZ - 0.03], 0.036, 0.036, brass);
  timber([0, -0.65, -5.14], [0, 0.83, -5.27], 0.115, 0.15, darkWood);
  for (const side of [-1, 1]) {
    for (const z of [-4.86, -4.57, -4.28]) {
      const [, w, h] = station(z);
      const x = side * w * 1.014,
        y = h - 0.28;
      body.box(x, y, z, 0.052, 0.24, 0.208, brass);
      body.box(x + side * 0.031, y, z, 0.023, 0.173, 0.151, '#455b56');
      body.box(x + side * 0.044, y, z, 0.012, 0.178, 0.021, '#c5a25f');
    }
  }
  for (const z of [-2.05, 0.8]) {
    const h = station(z)[2] + 0.065;
    body.box(0, h, z, 0.87, 0.11, 0.75, '#563e2c');
    body.box(0, h + 0.064, z, 0.76, 0.02, 0.64, '#362e26');
    if (detailed)
      for (let i = -2; i <= 2; i++) {
        body.box(i * 0.13, h + 0.083, z, 0.025, 0.025, 0.61, '#9e8056');
        body.box(0, h + 0.084, z + i * 0.11, 0.73, 0.026, 0.025, '#9e8056');
      }
  }
  if (detailed) {
    // A clinker dinghy lashed beside the midships grate.
    const x = 0.81,
      z = 0.54,
      y = station(z)[2] + 0.15;
    const boatStations = [
      [-0.82, 0.05],
      [-0.6, 0.25],
      [-0.12, 0.32],
      [0.34, 0.27],
      [0.65, 0.17],
      [0.83, 0.015],
    ];
    for (let k = 0; k < boatStations.length - 1; k++) {
      const [a, aw] = boatStations[k],
        [b, bw] = boatStations[k + 1];
      for (const side of [-1, 1]) {
        const topA: Point = [x + side * aw, y + 0.16, z + a],
          topB: Point = [x + side * bw, y + 0.16, z + b];
        body.quad(
          [x + side * aw * 0.27, y - 0.05, z + a],
          [x + side * bw * 0.27, y - 0.05, z + b],
          topB,
          topA,
          '#825538',
        );
        timber(topA, topB, 0.025, 0.025, '#dac292');
      }
    }
    for (const d of [-0.4, 0, 0.39]) body.box(x, y + 0.115, z + d, 0.5, 0.035, 0.105, '#ccaa76');
    for (const d of [-0.33, 0.36])
      rope([x - 0.3, y + 0.21, z + d], [x + 0.3, y + 0.21, z + d], 0.015, '#63553b');
  }
  // Quarterdeck helm and capstan.
  if (detailed) {
    const z = -3.93,
      y = station(z)[2] + 0.61;
    timber([0, y - 0.6, z], [0, y, z], 0.08, 0.05);
    for (let k = 0; k < 10; k++) {
      const a = (k * tau) / 10,
        b = ((k + 1) * tau) / 10;
      const rim = (theta: number, r: number): Point => [
        Math.cos(theta) * r,
        y + Math.sin(theta) * r,
        z,
      ];
      timber(rim(a, 0.24), rim(b, 0.24), 0.028, 0.028);
      timber([0, y, z], rim(a, 0.32), 0.015, 0.025, brass);
    }
  }
  const bowHeel: Point = [0, 1.93, 4.58],
    bowTip: Point = [0, 3.08, 7.28];
  timber(bowHeel, bowTip, 0.135, 0.042);
  for (const s of [-1, 1]) {
    rope([s * 0.76, 0.95, 4.55], bowTip, 0.023);
    timber([s * 0.42, 1.72, 5.05], [s * 0.09, 2, 5.79], 0.043, 0.032, brass);
    timber([s * 0.31, 1.4, 5.08], [s * 0.07, 1.73, 5.73], 0.035, 0.024, brass);
    timber([s * 0.22, 1.58, 5.34], [s * 0.23, 1.89, 5.36], 0.024, 0.019, brass);
  }
  rope([0, 0.25, 5.32], [0, 2.75, 6.65], 0.027);
  const masts = [
    {
      z: 2.53,
      top: 8.08,
      platform: 4.69,
      sails: [
        [4.73, 2.43, 4.7],
        [6.26, 4.83, 3.88],
        [7.32, 6.33, 2.82],
        [7.92, 7.37, 1.82],
      ],
    },
    {
      z: -0.31,
      top: 9.0,
      platform: 5.06,
      sails: [
        [5.1, 2.57, 5.34],
        [6.84, 5.19, 4.26],
        [8.01, 6.9, 3.13],
        [8.77, 8.08, 2.14],
      ],
    },
    {
      z: -3.12,
      top: 7.17,
      platform: 4.4,
      sails: [
        [5.84, 4.47, 3.35],
        [6.86, 5.9, 2.46],
      ],
    },
  ];
  const mastAt = (z: number, y: number): Point => [0, y, z - 0.042 * (y - 1.55)];
  for (const [m, mast] of masts.entries()) {
    const { z, top, platform } = mast,
      deck = station(z)[2];
    timber(mastAt(z, deck - 0.08), mastAt(z, platform + 0.21), 0.138, 0.104, '#795434');
    timber(mastAt(z, platform), mastAt(z, top), 0.09, 0.038, '#987144');
    for (let h = deck + 0.29; h < platform; h += 0.58) {
      timber(
        mastAt(z, h),
        mastAt(z, h + 0.052),
        0.135 - (h - deck) * 0.007,
        0.134 - (h - deck) * 0.007,
        tar,
      );
    }
    body.rod(mastAt(z, platform - 0.14), mastAt(z, platform), 0.21, 0.37, darkWood, 8);
    body.rod(mastAt(z, platform), mastAt(z, platform + 0.055), 0.37, 0.37, brass, 8);
    const hand = mastAt(z, platform - 0.03);
    for (const side of [-1, 1]) {
      const span = m === 2 ? 0.91 : 1.18,
        starts: Point[] = [],
        count = detailed ? 5 : 3;
      for (let k = 0; k < count; k++) {
        const pos = z - 0.79 + (span * k) / (count - 1),
          [, w, h] = station(pos);
        const foot: Point = [side * (w + 0.06), h + 0.04, pos];
        starts.push(foot);
        rope(foot, hand, m === 2 ? 0.013 : 0.018);
        if (detailed) body.rod([foot[0], foot[1] - 0.22, pos], foot, 0.029, 0.04, '#785b38', 4);
      }
      if (detailed) {
        for (let k = 1; k <= 10; k++) {
          const f = k / 12;
          rope(between(starts[0], hand, f), between(starts[count - 1], hand, f), 0.008, '#665a46');
        }
      }
      rope([side * 0.26, platform, mastAt(z, platform)[2]], mastAt(z, top - 0.38), 0.013);
    }
    const angle = 0.56 + (m === 2 ? 0.1 : 0);
    for (const [level, [upper, lower, width]] of mast.sails.entries()) {
      const half = width * 0.5,
        cs = Math.cos(angle),
        sn = Math.sin(angle);
      const yard = (x: number): Point => [x * cs, upper, mastAt(z, upper)[2] + x * sn + 0.11];
      timber(
        yard(-half * 1.055),
        yard(half * 1.055),
        level === 0 ? 0.057 : 0.042,
        level === 0 ? 0.057 : 0.042,
        darkWood,
      );
      const sample = (u: number, v: number): Point => {
        const a = 2 * u - 1,
          arc = 1 - a * a;
        const along = a * half * mix(0.83, 1, v);
        const billow = arc * (0.14 + width * 0.088) * Math.sin((1 - v) * 2.12);
        const curl =
          (Math.sin(Math.PI * u * 4 + 0.4) * 0.028 + Math.sin(Math.PI * u * 10) * 0.01) * (1 - v);
        return [
          cs * along - sn * billow,
          mix(lower, upper - 0.024, v) + arc * 0.27 * (1 - v),
          mastAt(z, mix(lower, upper, v))[2] + sn * along + cs * billow + 0.13 + curl,
        ];
      };
      clothPatch(
        m === 1 && level === 1 ? badge : plain,
        sample,
        detailed ? 10 : 6,
        detailed ? 6 : 4,
        level === 0 ? '#fffdf1' : '#ffffff',
      );
      if (detailed)
        for (const side of [0, 1]) {
          rope(sample(side, 0), yard((side ? 1 : -1) * half * 1.045), 0.013, '#9b805a');
        }
      for (const sign of [-1, 1]) {
        const end = yard(sign * half);
        rope(mastAt(z, Math.min(top + 0.02, upper + 0.7)), end, 0.012);
        if (level === 0) {
          const bz = z - (m === 2 ? 0.77 : 1.38),
            [, w, h] = station(bz);
          rope(end, [w * sign, h + 0.13, bz], 0.015);
        }
      }
    }
  }
  // Stays hold the spars and the two overlapping headsails in front of the foremast.
  rope(bowTip, mastAt(2.53, 7.27), 0.024);
  rope([0, 2.61, 6.26], mastAt(2.53, 5.99), 0.024);
  rope(mastAt(2.53, 5.91), mastAt(-0.31, 8.62), 0.02);
  rope(mastAt(2.53, 3.95), mastAt(-0.31, 7.13), 0.018);
  rope(mastAt(-0.31, 4.85), mastAt(-3.12, 6.96), 0.021);
  rope([0, 2.05, -4.84], mastAt(-3.12, 6.96), 0.016);
  const foreTriangle = (foot: Point, clew: Point, head: Point) => {
    const sample = (u: number, v: number): Point => {
      const p = between(between(foot, clew, u), head, v);
      p[0] -= 0.26 * Math.sin(Math.PI * u) * (1 - v) * (0.35 + Math.sin(Math.PI * v));
      p[1] -= 0.13 * Math.sin(Math.PI * u) * (1 - v);
      return p;
    };
    clothPatch(plain, sample, detailed ? 7 : 4, detailed ? 5 : 3, '#fff9e8');
    rope(foot, head, 0.014, '#917b55');
  };
  foreTriangle([-0.02, 2.98, 7.0], [-0.34, 3.56, 4.41], mastAt(2.53, 7.02));
  foreTriangle([0.02, 2.67, 6.12], [-0.28, 2.87, 3.63], mastAt(2.53, 5.83));
  // The mizzen driver and its two spars carry aft of the square sails.
  const throat: Point = [0, 4.55, -3.3],
    peak: Point = [-0.42, 5.48, -5.1];
  const tack: Point = [0, 2.55, -3.16],
    clew: Point = [-0.54, 2.65, -5.54];
  clothPatch(
    plain,
    (u, v) => {
      const p = between(between(tack, clew, u), between(throat, peak, u), v);
      p[0] -= 0.3 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      return p;
    },
    detailed ? 8 : 5,
    detailed ? 5 : 3,
    '#fff8e8',
  );
  timber(tack, [-0.6, 2.66, -5.76], 0.043, 0.035);
  timber(throat, [-0.45, 5.56, -5.24], 0.045, 0.031);
  rope(peak, mastAt(-3.12, 6.85), 0.018);
  const pennant = (base: Point, length: number, h: number, color: string) => {
    const point = (t: number, v: number): Point => [
      base[0] - 0.12 * t + Math.sin(t * 7) * 0.09 * t,
      base[1] - 0.13 * t - v * h * (1 - 0.77 * t) + Math.sin(t * 6) * 0.06,
      base[2] - length * t,
    ];
    for (let k = 0; k < 6; k++)
      body.quad(
        point(k / 6, 0),
        point((k + 1) / 6, 0),
        point((k + 1) / 6, 1),
        point(k / 6, 1),
        color,
      );
  };
  pennant(mastAt(-0.31, 9.01), 1.29, 0.25, accent);
  pennant(mastAt(2.53, 8.09), 0.81, 0.19, '#c09a50');
  pennant(mastAt(-3.12, 7.18), 0.77, 0.2, accent);
  const jack: Point = [0, 3.48, -5.34];
  timber([0, 2.0, -4.91], jack, 0.045, 0.025);
  // The stern ensign is wider and flies lower than a masthead streamer.
  const flagPoint = (t: number, v: number): Point => [
    jack[0] + 0.25 * t + Math.sin(t * 8) * 0.1 * t,
    jack[1] - 0.19 * t - 0.49 * v + 0.1 * Math.sin(t * 5),
    jack[2] - t * 0.99,
  ];
  for (let k = 0; k < 6; k++)
    for (let j = 0; j < 3; j++) {
      const a = k / 6,
        b = (k + 1) / 6,
        c = j / 3,
        d = (j + 1) / 3;
      body.quad(
        flagPoint(a, c),
        flagPoint(b, c),
        flagPoint(b, d),
        flagPoint(a, d),
        k === 0 ? '#d2a353' : j === 1 ? '#f2dfae' : accent,
      );
    }
  group.add(
    body.mesh(solidMaterial(), 'Hull, spars and rigging'),
    plain.mesh(clothMaterial(false), 'Canvas'),
    badge.mesh(clothMaterial(true), 'Styling sail'),
  );
  return group;
}

export function createIsland(radius: number, seed: number): THREE.Group {
  const group = new THREE.Group(),
    land = new Batch(),
    rand = randomFrom(seed);
  group.name = 'Island';
  const sides = 18,
    phases = [rand() * tau, rand() * tau, rand() * tau],
    tallest = 0.21 + rand() * 0.19;
  const outline = (a: number) =>
    1 +
    0.046 * Math.sin(a * 3 + phases[0]) +
    0.028 * Math.sin(a * 5 + phases[1]) +
    0.018 * Math.sin(a * 2 + phases[2]);
  const maxOutline = Math.max(
    ...Array.from({ length: sides }, (_, i) => outline((i * tau) / sides)),
  );
  const rim = (a: number) => (radius * outline(a)) / maxOutline;
  const levels = [0, 0.19, 0.41, 0.59, 0.72, 0.82, 0.92, 1];
  const point = (a: number, t: number): Point => {
    const r = t * rim(a);
    const inland =
      (1 - t * t) * (0.75 + 0.25 * Math.sin(a * 2 + phases[0] + t * 4) * Math.min(1, t * 4));
    const cliff = 0.53 + 0.18 * Math.cos(a + phases[1]) + 0.075 * Math.sin(a * 3 + phases[2]);
    const y =
      t < 0.82
        ? radius * tallest * inland * Math.max(0.07, Math.min(1, (0.84 - t) / (1 - cliff)))
        : radius * (0.016 - (t - 0.82) * 0.1);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  const turf = ['#526c48', '#60764a', '#627c50', '#506e4f', '#708455', '#647b51'];
  const rock = ['#777763', '#777c6a', '#88866d', '#8d896f', '#969278'];
  const sand = ['#cab88d', '#d6c397', '#d7c799', '#c9b88b', '#d3c198'];
  const choose = (palette: string[]) => palette[Math.floor(rand() * palette.length)];
  for (let j = 1; j < levels.length; j++) {
    const p = j < 4 ? turf : j === 4 ? rock : j === 5 ? rock : sand;
    for (let i = 0; i < sides; i++) {
      const a = (i * tau) / sides,
        b = ((i + 1) * tau) / sides,
        inner = levels[j - 1],
        outer = levels[j];
      const A = point(a, inner),
        B = point(b, inner),
        C = point(b, outer),
        D = point(a, outer);
      if (j > 1) land.tri(A, B, D, choose(p));
      land.tri(B, C, D, choose(p));
    }
  }
  for (let i = 0; i < sides; i++) {
    const a = point((i * tau) / sides, 1),
      b = point(((i + 1) * tau) / sides, 1);
    const base = -Math.max(0.8, radius * 0.08);
    land.quad(a, b, [b[0], base, b[2]], [a[0], base, a[2]], choose(sand));
  }
  const treeBark = ['#807251', '#746b4d', '#71654b'];
  const palmColors = ['#486e4c', '#47744e', '#5c8051', '#66884f', '#53794a'];
  const plantCount = 3 + Math.min(10, Math.round(radius * 0.24));
  for (let n = 0; n < plantCount; n++) {
    const a = rand() * tau,
      t = 0.2 + rand() * 0.45,
      foot = point(a, t);
    foot[1] -= radius * 0.018;
    const h = radius * (0.14 + rand() * 0.16),
      lean = rand() * tau;
    const elbow: Point = [
      foot[0] + Math.cos(lean) * h * 0.12,
      foot[1] + h * 0.58,
      foot[2] + Math.sin(lean) * h * 0.12,
    ];
    const crown: Point = [
      foot[0] + Math.cos(lean) * h * 0.28,
      foot[1] + h,
      foot[2] + Math.sin(lean) * h * 0.28,
    ];
    land.rod(foot, elbow, h * 0.045, h * 0.029, choose(treeBark), 6);
    land.rod(elbow, crown, h * 0.03, h * 0.02, '#897b58', 6);
    const rotation = rand() * tau;
    for (let k = 0; k < 8; k++) {
      const angle = rotation + (k * tau) / 8 + rand() * 0.2,
        len = h * (0.44 + rand() * 0.24),
        col = choose(palmColors);
      const frond = (f: number, sgn: number): Point => {
        const spread = Math.sin(Math.PI * f) * len * 0.12 * sgn;
        return [
          crown[0] + Math.cos(angle) * len * f - Math.sin(angle) * spread,
          crown[1] + len * (0.27 * Math.sin(Math.PI * f) - 0.2 * f) - Math.abs(spread) * 0.21,
          crown[2] + Math.sin(angle) * len * f + Math.cos(angle) * spread,
        ];
      };
      for (let s = 0; s < 4; s++) {
        const v = s / 4,
          V = (s + 1) / 4;
        land.quad(frond(v, -1), frond(V, -1), frond(V, 0), frond(v, 0), col);
        land.quad(frond(v, 0), frond(V, 0), frond(V, 1), frond(v, 1), col);
      }
    }
  }
  // Faceted boulders emerge from the same surface as the beach and the vegetation.
  for (let i = 0; i < 10; i++) {
    const a = rand() * tau,
      t = 0.44 + rand() * 0.41,
      [x, y, z] = point(a, t),
      s = radius * (0.023 + rand() * 0.07),
      twist = rand() * tau;
    const bottom: Point[] = [],
      mid: Point[] = [];
    for (let j = 0; j < 6; j++) {
      const ang = twist + (j * tau) / 6,
        r = s * (0.72 + 0.3 * rand()),
        xx = Math.cos(ang) * r,
        zz = Math.sin(ang) * r * 0.78;
      bottom.push([x + xx, y - s * 0.39, z + zz]);
      mid.push([x + xx * 0.85, y + s * (0.2 + 0.22 * rand()), z + zz * 0.85]);
    }
    const top: Point = [x + s * 0.14, y + s * 0.62, z - s * 0.12];
    for (let j = 0; j < 6; j++) {
      const k = (j + 1) % 6;
      land.quad(bottom[j], bottom[k], mid[k], mid[j], choose(rock));
      land.tri(mid[j], mid[k], top, choose(rock));
    }
  }
  group.add(land.mesh(solidMaterial(), 'Coast, cliffs and palms'));
  return group;
}
