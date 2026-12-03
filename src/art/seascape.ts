import * as THREE from 'three';

// Time is measured in seconds. These swells are also used by the water vertex shader.
const swells = [
  [0.155, 0.118, 0.95, 0.23],
  [-0.28, 0.215, -1.22, 0.12],
  [0.079, -0.164, 0.69, 0.105],
] as const;

export function waveHeight(x: number, z: number, t: number): number {
  let h = 0;
  for (const [kx, kz, speed, amplitude] of swells)
    h += amplitude * Math.sin(kx * x + kz * z + speed * t);
  return h;
}

function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function grainMap() {
  const size = 128;
  const bytes = new Uint8Array(size * size * 4);
  const rand = randomSource(11271);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 1] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(bytes, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// A panorama of irregular cumulus banks. Layering the banks in a texture keeps the sky one draw call.
function cloudMap(low: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = low ? 2048 : 4096;
  canvas.height = low ? 256 : 512;
  const ctx = canvas.getContext('2d')!;
  const rand = randomSource(56321);
  const W = canvas.width,
    H = canvas.height;

  function bank(u: number, elevation: number, width: number, height: number, opacity: number) {
    const w = width * W,
      h = height * H;
    const lobes: { x: number; y: number; rx: number; ry: number; light: number }[] = [];
    const count = 10 + Math.floor(rand() * 6);
    const summit = rand() * 0.45 - 0.22;
    const shoulder = 0.16 + 0.17 * rand();
    for (let i = 0; i <= count; i++) {
      const k = i / count - 0.5;
      const taper = Math.pow(Math.max(0, 1 - Math.pow(2 * k, 2)), 0.7);
      const hill = Math.exp(-Math.pow((k - summit) / shoulder, 2));
      const lift = taper * (0.21 + 0.9 * hill) * (0.76 + 0.28 * rand());
      lobes.push({
        x: (k + (rand() - 0.5) * 0.03) * w,
        y: h * (0.07 - lift * (0.35 + 0.15 * rand())),
        rx: w * (0.047 + 0.053 * rand() + 0.025 * taper),
        ry: h * (0.06 + lift * (0.32 + 0.24 * rand())),
        light: 0.35 + 0.3 * rand(),
      });
    }
    for (const l of lobes.slice(1, -1).filter((_, i) => i % 2 === 0)) {
      lobes.push({
        x: l.x + l.rx * (rand() * 1.4 - 0.7),
        y: l.y - l.ry * 0.58,
        rx: l.rx * (0.42 + 0.22 * rand()),
        ry: l.ry * (0.34 + 0.34 * rand()),
        light: l.light,
      });
    }
    const terraces = Array.from({ length: 4 }, () => ({
      x: (rand() - 0.5) * w * 0.58,
      y: h * (0.06 - rand() * 0.34),
      width: w * (0.08 + 0.18 * rand()),
      height: h * (0.025 + 0.06 * rand()),
    }));
    for (const offset of [-1, 0, 1]) {
      const cx = (u + offset) * W;
      if (cx + w * 0.64 < 0 || cx - w * 0.64 > W) continue;
      ctx.save();
      ctx.translate(cx, (1 - elevation) * H);
      ctx.globalAlpha = opacity;
      const shape = new Path2D();
      for (const l of lobes) {
        shape.moveTo(l.x + l.rx, l.y);
        shape.ellipse(l.x, l.y, l.rx, l.ry, 0, 0, Math.PI * 2);
      }
      shape.moveTo(w * 0.49, 0);
      shape.ellipse(0, 0, w * 0.49, h * 0.11, 0, 0, Math.PI * 2);
      const shade = ctx.createLinearGradient(0, -h, 0, h * 0.24);
      shade.addColorStop(0, '#fff1cb');
      shade.addColorStop(0.28, '#f7ead0');
      shade.addColorStop(0.56, '#e3dfc9');
      shade.addColorStop(0.8, '#bdc9bf');
      shade.addColorStop(1, '#a4b9b6');
      ctx.fillStyle = shade;
      ctx.fill(shape);
      ctx.clip(shape);
      for (const l of lobes) {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.scale(l.rx, l.ry);
        const light = ctx.createRadialGradient(-0.3, -0.83, 0, -0.28, -0.65, 1.47);
        light.addColorStop(0, 'rgba(255,245,216,0.68)');
        light.addColorStop(l.light, 'rgba(248,233,203,0.26)');
        light.addColorStop(1, 'rgba(160,185,181,0)');
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(125,155,158,0.18)';
      for (const terrace of terraces) {
        ctx.beginPath();
        ctx.ellipse(terrace.x, terrace.y, terrace.width, terrace.height, -0.025, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  for (let i = 0; i < 20; i++)
    bank(
      (i + rand() * 0.65) / 20,
      0.35 + rand() * 0.46,
      0.03 + rand() * 0.058,
      0.025 + rand() * 0.045,
      0.21 + rand() * 0.14,
    );
  for (let i = 0; i < 19; i++)
    bank(
      (i + rand() * 0.55) / 19,
      0.018 + rand() * 0.055,
      0.036 + rand() * 0.044,
      0.025 + rand() * 0.067,
      0.54,
    );
  for (let i = 0; i < 12; i++)
    bank(
      (i + 0.27 + rand() * 0.33) / 12,
      0.1 + rand() * 0.14,
      0.03 + rand() * 0.044,
      0.069 + rand() * 0.15,
      0.87,
    );

  for (const bearing of [0.119, 0.312, 0.537, 0.751, 0.903]) {
    const elevation = 0.08 + rand() * 0.043;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(
        (bearing + i * 0.0019 + rand() * 0.0006) * W,
        (1 - elevation - i * 0.0021 + rand() * 0.014) * H,
      );
      const span = (0.00048 + rand() * 0.00038) * W;
      ctx.scale(span, span);
      ctx.rotate((rand() - 0.5) * 0.56);
      ctx.fillStyle = 'rgba(53,80,82,0.74)';
      ctx.beginPath();
      ctx.moveTo(-1, -0.16);
      ctx.quadraticCurveTo(-0.46, -0.41, 0, 0.06);
      ctx.quadraticCurveTo(0.43, -0.52, 1, -0.47);
      ctx.quadraticCurveTo(0.44, -0.31, 0.06, 0.25);
      ctx.quadraticCurveTo(-0.45, -0.18, -1, -0.16);
      ctx.fill();
      ctx.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.premultiplyAlpha = true;
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

const viewPalette = `
  const vec3 sun = vec3(-0.4137, 0.1134, -0.9033);
  vec3 outputLinear(vec3 c) {
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
  }
  vec3 horizon(float alignment, float storm) {
    vec3 fair = mix(vec3(.66,.78,.75), vec3(.96,.84,.61), pow(max(0.,alignment), 5.));
    return mix(fair, vec3(.39,.54,.56), storm * .88);
  }
`;

const skyVertex = `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
    gl_Position = p.xyww;
  }
`;

const skyFragment = `
  uniform float uTime, uStorm;
  uniform sampler2D uClouds, uGrain;
  varying vec3 vDir;
  ${viewPalette}
  void main() {
    vec3 dir = normalize(vDir);
    float alignment = dot(normalize(dir.xz + .00001), normalize(sun.xz));
    float alt = max(0., dir.y);
    vec3 haze = horizon(alignment, uStorm);
    vec3 blue = mix(vec3(.305,.565,.655), vec3(.17,.30,.38), uStorm * .94);
    vec3 sky = mix(haze, blue, 1. - exp(-alt * 3.9));
    float ray = max(dot(dir,sun), 0.);
    sky += (1. - uStorm) * (vec3(.13,.071,.019) * pow(ray, 24.) + vec3(.11,.09,.061) * pow(ray, 260.));
    sky = mix(sky, vec3(1.,.95,.77), (1. - uStorm) * smoothstep(.99968,.99985,ray));
    float u = atan(dir.z,dir.x) / 6.2831853 + .5 + uTime * .000094;
    float v = asin(clamp(dir.y, -1., 1.)) / .82;
    vec4 cloud = texture2D(uClouds, vec2(u,v));
    cloud.rgb /= max(cloud.a,.001);
    vec3 overcast = mix(vec3(.34,.46,.50),vec3(.69,.74,.72),smoothstep(.53,.97,cloud.r));
    vec3 cloudColor = mix(cloud.rgb, overcast, uStorm * .93);
    cloudColor += vec3(.028,.013,-.012) * pow(max(0.,alignment), 2.) * (1. - uStorm);
    float cloudOpacity = cloud.a * smoothstep(-.013,.017,v) * (1. - smoothstep(.88,1.,v));
    sky = mix(sky, cloudColor, cloudOpacity);
    if (dir.y < 0.) {
      vec3 distantSea = mix(vec3(.44,.63,.65), haze, .55);
      sky = mix(haze, distantSea, smoothstep(0.,.017,-dir.y));
    }
    float grain = texture2D(uGrain,gl_FragCoord.xy / 128.).r - .5;
    gl_FragColor = vec4(outputLinear(clamp(sky + grain * .006, 0., 1.)), 1.);
    #include <colorspace_fragment>
  }
`;

const waveGLSL = swells
  .map(
    ([kx, kz, speed, amplitude]) =>
      `{ vec2 k = vec2(${kx},${kz}); float a = dot(k, p) + ${speed} * t;
     answer += ${amplitude} * vec3(sin(a), k * cos(a)); }`,
  )
  .join('\n');

const oceanVertex = `
  uniform float uTime;
  varying vec3 vWorld;
  varying vec2 vSlope;
  void main() {
    vec3 base = (modelMatrix * vec4(position,1.)).xyz;
    vec2 p = base.xz;
    float t = uTime;
    vec3 answer = vec3(0.);
    ${waveGLSL}
    vWorld = base + vec3(0.,answer.x,0.);
    vSlope = answer.yz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
  }
`;

const oceanFragment = `
  uniform float uTime, uStorm;
  uniform sampler2D uGrain;
  varying vec3 vWorld;
  varying vec2 vSlope;
  ${viewPalette}
  vec3 noise(vec2 p) { return texture2D(uGrain,(p + .5) / 128.).rgb; }
  void main(){
    vec2 p = vWorld.xz;
    vec3 toEye = cameraPosition - vWorld;
    float dist = length(toEye);
    vec3 eye = toEye / max(dist, .001);
    float close = 1. - smoothstep(39., 170., dist);
    float mid = 1. - smoothstep(100., 410., dist);
    float t = uTime;
    vec3 windPatch = noise(p * vec2(.058,.11) + vec2(t * .044,0.));
    vec3 coarse = noise(p * vec2(.15,.34) + vec2(0., t * .064));
    vec3 brush = noise(p * vec2(.38,1.23) - vec2(.11*t,.16*t));
    vec3 chisel = noise(p * vec2(1.35,3.14) + vec2(.19*t,-.31*t));
    float ripplePhase = dot(p,vec2(.43,1.28)) + .74*sin(p.x*.23 + p.y*.049 + t*.40) + 2.1*coarse.r - t*1.22;
    float chopPhase = dot(p,vec2(-.77,2.68)) + 2.5*brush.g + 1.3*coarse.b + .93*t;
    vec2 fine = vec2(.021,.058)*cos(ripplePhase)*mid + vec2(-.013,.042)*cos(chopPhase)*close;
    fine += ((brush.rb - .5) * vec2(.042,.070) + (chisel.rg-.5)*vec2(.026,.052)) * close;
    vec2 slope = vSlope * (1. + uStorm * .30) + fine * (1. + uStorm * .75);
    vec3 normal = normalize(vec3(-slope.x,1.,-slope.y));
    float facing = clamp(dot(normal,eye),0.,1.);
    float fresnel = pow(1. - facing, 2.4);
    float alignment = dot(normalize(-eye.xz + .00001),normalize(sun.xz));
    vec3 haze = horizon(alignment, uStorm);
    float lit = clamp(.46 + 2.75*dot(normal.xz,normalize(sun.xz)) + (windPatch.g - .5)*.48 + .19*vWorld.y, 0., 1.);
    vec3 ocean = mix(vec3(.023,.201,.264), vec3(.085,.395,.433), lit);
    float windStreak = (windPatch.r - .5)*.12 + (coarse.b-.5)*.05;
    ocean += vec3(.55,.81,.71) * windStreak;
    ocean = mix(ocean, vec3(.29,.51,.535), fresnel * .55);
    vec3 reflectDir = reflect(-eye,normal);
    float solar = max(dot(reflectDir,sun),0.);
    float rough = mix(.73,1.18,windPatch.b);
    float silk = pow(solar,27.) * .24;
    float glints = pow(solar,170. * rough) * (.27 + .73*smoothstep(.21,.78,brush.r*.48+chisel.b*.52));
    ocean += silk*vec3(.43,.28,.094) * (1.-uStorm*.87);
    ocean = mix(ocean,vec3(.98,.82,.56),glints*.94*(1.-uStorm*.92));
    float band = abs(sin(ripplePhase + coarse.g * .88) - .53);
    float aa = min(.2, fwidth(band));
    float stroke = (1. - smoothstep(.014,.096 + aa,band)) * mid;
    float breaks = smoothstep(.48,.73,brush.b*.30 + coarse.g*.21 + windPatch.r*.17 + chisel.r*.32);
    float ridge = smoothstep(-.05,.27,vWorld.y + .09*(coarse.r-.5) + .09*uStorm);
    float foam = stroke * breaks * ridge * (.60 + .62*uStorm);
    ocean = mix(ocean, mix(vec3(.66,.82,.78),vec3(.78,.86,.84),uStorm), foam);
    float glimmer = (1.-smoothstep(.022,.22 + aa,abs(sin(chopPhase)-.83))) * smoothstep(.51,.81,chisel.g + (brush.b-.5)*.28) * close;
    ocean += glimmer * vec3(.082,.111,.101) + (chisel.b-.5) * vec3(.011,.021,.020) * close;
    vec3 moody = ocean * vec3(.65,.76,.84) + vec3(.018,.022,.030);
    ocean = mix(ocean,moody,uStorm*.84);
    vec3 distantSea = mix(vec3(.44,.63,.65),haze,.55);
    float air = 1.-exp(-max(dist-14.,0.)*.0045);
    ocean = mix(ocean,distantSea,air);
    gl_FragColor = vec4(outputLinear(clamp(ocean,0.,1.)),1.);
    #include <colorspace_fragment>
  }
`;

export function createSeascape(scene: THREE.Scene, low: boolean) {
  const grain = grainMap();
  const clouds = cloudMap(low);
  const shared = {
    uTime: { value: 0 },
    uStorm: { value: 0 },
    uGrain: { value: grain },
  };
  const sky = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uClouds: { value: clouds } },
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  sky.name = 'Painted sky';
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  const divisions = low ? 80 : 152;
  const plane = new THREE.PlaneGeometry(2, 2, divisions, divisions).rotateX(-Math.PI / 2);
  const points = plane.getAttribute('position');
  // Closely spaced vertices near the player, coarse tiles out to the horizon.
  const spread = (n: number) => n * (42 + 1480 * n * n);
  for (let i = 0; i < points.count; i++)
    points.setXYZ(i, spread(points.getX(i)), 0, spread(points.getZ(i)));
  const water = new THREE.Mesh(
    plane,
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: oceanVertex,
      fragmentShader: oceanFragment,
      toneMapped: false,
    }),
  );
  water.name = 'Wind-swept sea';
  water.frustumCulled = false;
  water.renderOrder = -900;
  scene.add(sky, water);
  const position = new THREE.Vector3();
  return {
    update(time: number, storm: number, camera: THREE.Camera) {
      shared.uTime.value = time;
      shared.uStorm.value = THREE.MathUtils.clamp(storm, 0, 1);
      camera.getWorldPosition(position);
      water.position.set(Math.round(position.x), 0, Math.round(position.z));
    },
    dispose() {
      scene.remove(sky, water);
      sky.geometry.dispose();
      sky.material.dispose();
      water.geometry.dispose();
      water.material.dispose();
      clouds.dispose();
      grain.dispose();
    },
  };
}
