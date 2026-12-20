// The "window glass": a full-screen transparent shader drawn over the map.
// Raindrops cling to and slide down the glass, fog frosts it, snow falls past it,
// the sun flares in the corner and night darkens the pane.
import * as THREE from 'three';

const FRAG = /* glsl */ `
uniform float uTime, uRain, uFog, uSnow, uSun, uNight, uFlash, uCloud;
uniform vec2 uRes;
varying vec2 vUv;

float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= .5; } return v; }

// Beads stuck to the glass: they swell in, sit, and fade. Returns (normal.xy, mask).
vec3 beads(vec2 px, float cell, float t) {
  vec2 g = px / cell, id = floor(g), f = fract(g) - .5;
  vec3 n = h32(id);
  vec2 c = (n.xy - .5) * .6;
  float life = fract(t * .04 + n.z);
  float r = (.10 + .18 * n.x) * smoothstep(0., .08, life) * smoothstep(1., .7, life);
  vec2 d = (f - c) / max(r, 1e-3);
  float m = smoothstep(1., .8, length(d)) * step(.3, n.y);
  return vec3(d * m, m);
}

// Drops running down the glass, wiggling, leaving a wet trail of tiny beads. Returns (normal.xy, mask, trail).
vec4 runners(vec2 px, float colW, float t) {
  float col = floor(px.x / colW);
  vec3 n = h32(vec2(col, 7.3));
  float H = uRes.y * 1.4;
  float y = (1. - fract(t * (.05 + .09 * n.x) + n.y)) * H - .2 * uRes.y;
  float x = (col + .5) * colW + sin(px.y * .018 + n.z * 6.28) * colW * .12 + (n.z - .5) * colW * .35;
  float r = colW * (.09 + .05 * n.z);
  vec2 d = vec2((px.x - x) / r, (px.y - y) / (r * 1.35));
  float m = smoothstep(1., .75, length(d)) * step(.35, n.x + n.z * .5);
  float above = px.y - y;
  float onTrail = step(0., above) * smoothstep(H * .3, 0., above) * step(.35, n.x + n.z * .5);
  float trail = onTrail * smoothstep(r * .45, 0., abs(px.x - x));
  float seg = above / (r * 1.1);
  vec2 tf = vec2((px.x - x) / (r * .4), fract(seg) - .5);
  float td = onTrail * smoothstep(.5, .25, length(tf)) * step(.45, h21(vec2(col, floor(seg))));
  return vec4(d * m + tf * td * .5, max(m, td * .7), trail);
}

float flakes(vec2 px, float size, float speed, float t) {
  vec2 p = px / size;
  p.y += t * speed;
  p.x += sin(t * .6 + p.y * .35) * .35;
  vec2 id = floor(p), f = fract(p) - .5;
  vec3 n = h32(id);
  vec2 c = (n.xy - .5) * .7;
  float r = .05 + .08 * n.z;
  return smoothstep(r, r * .2, length(f - c)) * step(.45, n.z);
}

// Premultiplied "over": paint src on top of dst.
vec4 over(vec4 src, vec4 dst) { return src + dst * (1. - src.a); }

void main() {
  vec2 px = vUv * uRes;
  vec2 uv = vUv;
  float t = uTime;
  float aspect = uRes.x / uRes.y;
  float edge = smoothstep(.2, .8, length((uv - .5) * vec2(1.15, 1.)));

  // Overcast and night tint of the pane.
  float ta = uCloud * .10 + uNight * .30;
  vec3 tc = mix(vec3(.16, .17, .19), vec3(.01, .02, .07), uNight);
  vec4 acc = vec4(tc * ta, ta);

  // Fog / haze: condensation thickest at the edges, slowly drifting.
  if (uFog > 0.) {
    float n = fbm(px / 240. + vec2(t * .012, t * .004));
    float a = uFog * (.26 + .42 * edge) * (.5 + .6 * n) * (1. - .45 * uNight);
    vec3 c = mix(vec3(.86, .87, .88), vec3(.35, .38, .45), uNight);
    acc = over(vec4(c * a, a), acc);
    // Breath marks in the lower corners.
    float breath = uFog * .25 * smoothstep(.45, .0, length((uv - vec2(.1, .08)) * vec2(aspect, 1.)) - .05 * fbm(px / 40.));
    acc = over(vec4(c * breath, breath), acc);
  }

  // Snow: frost creeping in from the frame, flakes falling past the window.
  if (uSnow > 0.) {
    float frost = uSnow * smoothstep(.45, .95, edge + .25 * fbm(px / 55.)) * .75;
    acc = over(vec4(vec3(.92, .95, 1.) * frost, frost), acc);
    float s = flakes(px, 90., .9, t) + flakes(px + 31., 48., .55, t) * .7 + flakes(px + 77., 26., .3, t) * .45;
    s = min(s, 1.) * uSnow * .9;
    acc = over(vec4(vec3(1.) * s, s), acc);
  }

  // Sun: warm flare from the top-right corner, a faint streak and drifting dust.
  if (uSun > 0.) {
    vec2 sp = vec2(.92, .95);
    vec2 q = (uv - sp) * vec2(aspect, 1.);
    float d = length(q);
    float glow = uSun * (.32 * exp(-d * 3.2) + .09 * exp(-d * .8));
    float streak = uSun * .06 * exp(-abs(dot(q, normalize(vec2(.75, -.66)))) * 40.) * exp(-d * 1.2);
    float dust = uSun * .25 * smoothstep(.985, 1., h21(floor(px / 3. + vec2(t * 2., -t * 1.3)))) * exp(-d * 1.5);
    float a = clamp(glow + streak + dust, 0., .6);
    acc = over(vec4(vec3(1., .82, .55) * a, a * .55), acc);
  }

  // Rain on the glass.
  if (uRain > 0.) {
    vec3 b1 = beads(px, 44., t);
    vec3 b2 = beads(px + vec2(17., 31.), 21., t * 1.3);
    vec4 r1 = runners(px, 64., t);
    vec4 r2 = runners(px + vec2(29., 0.), 38., t * 1.15);
    float runAmt = smoothstep(.3, 1., uRain);
    vec2 nrm = b1.xy + b2.xy * .7 + (r1.xy + r2.xy * .8) * runAmt;
    float m = clamp(max(max(b1.z, b2.z * .85), max(r1.z, r2.z * .9) * runAmt), 0., 1.) * uRain;
    vec3 N = normalize(vec3(nrm, 1.1));
    float spec = pow(max(dot(N, normalize(vec3(-.45, .65, 1.))), 0.), 28.);
    float rim = smoothstep(.5, 1., length(nrm));
    float a = m * (.14 + .5 * rim + .55 * spec);
    vec3 c = vec3(.9, .94, 1.) * spec * (1.2 - .6 * uNight) + vec3(.03, .04, .06) * rim;
    acc = over(vec4(c * m, a), acc);
    // Wet trails look slightly clearer/darker than the misted glass around them.
    float tr = (r1.w + r2.w * .7) * runAmt * uRain * .10;
    acc = over(vec4(vec3(.05, .06, .08) * tr, tr), acc);
    // A light mist on the whole pane.
    float mist = uRain * .08 * (.6 + .6 * fbm(px / 300.));
    acc = over(vec4(vec3(.7, .74, .8) * mist, mist), acc);
  }

  // Lightning.
  acc = over(vec4(vec3(.92, .94, 1.) * uFlash, uFlash * .85), acc);

  gl_FragColor = acc;
}`;

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

export function initGlass(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const uniforms = {
    uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
    uRain: { value: 0 }, uFog: { value: 0 }, uSnow: { value: 0 }, uSun: { value: 0 },
    uNight: { value: 0 }, uFlash: { value: 0 }, uCloud: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthTest: false });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  };
  resize();
  window.addEventListener('resize', resize);

  // Effects ease towards their targets so a weather change feels like the sky changing.
  const target = { rain: 0, fog: 0, snow: 0, sun: 0, night: 0, cloud: 0 };
  let storm = 0;
  let enabled = true;
  let nextFlash = 0;
  const clock = new THREE.Clock();

  function frame() {
    requestAnimationFrame(frame);
    if (!enabled) return;
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    uniforms.uTime.value = t;
    for (const k of Object.keys(target)) {
      const u = uniforms['u' + k[0].toUpperCase() + k.slice(1)];
      u.value += (target[k] - u.value) * Math.min(1, dt * 1.2);
    }
    if (storm && t > nextFlash) { uniforms.uFlash.value = 0.55 + Math.random() * 0.35; nextFlash = t + 3 + Math.random() * 7; }
    uniforms.uFlash.value *= Math.pow(0.02, dt); // quick decay, with a natural flicker from the random peak
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  return {
    set(fx) { Object.assign(target, { rain: fx.rain, fog: fx.fog, snow: fx.snow, sun: fx.sun, night: fx.night, cloud: fx.cloud }); storm = fx.storm; },
    setEnabled(on) {
      enabled = on;
      canvas.style.display = on ? '' : 'none';
      if (on) clock.getDelta();
    },
  };
}
