// The Reckoning Books — 4D logo intro (deterministic timeline: renderAt(t))
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const Q = new URLSearchParams(location.search);
const RENDER = Q.has('render');
const PORT = Q.has('v'); const W = PORT ? 1080 : 1920, H = PORT ? 1920 : 1080; const TXS = PORT ? .76 : 1;
const TOTAL = 9.0;   // master timeline
const WARPS = { reg: [[0, 0], [3.0, 2.6], [6.0, 5.4], [9.0, 7.5]], short: [[0, 0], [3.0, 1.55], [5.6, 3.45], [9.0, 4.7]] };
const WP = WARPS[Q.get('cut') || (Q.has('v') ? 'short' : 'reg')] || WARPS.reg; const TOUT = WP[WP.length - 1][1];
const toM = to => { for (let i = 0; i < WP.length - 1; i++) { const [m0, o0] = WP[i], [m1, o1] = WP[i + 1]; if (to <= o1 || i === WP.length - 2) return m0 + (m1 - m0) * clamp((to - o0) / (o1 - o0)); } return TOTAL; };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, d) => clamp((t - a) / d);
const lerp = (a, b, k) => a + (b - a) * k;
const eIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eO = x => 1 - Math.pow(1 - x, 3);
const eI = x => x * x * x;
const eBack = x => { const c1 = 1.5, c3 = c1 + 1; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const bump = (t, a, d) => (t < a || t > a + d) ? 0 : Math.sin(Math.PI * (t - a) / d);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- renderer
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: RENDER, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.9;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.insertBefore(renderer.domElement, stage.firstChild);
stage.style.width = W + 'px'; stage.style.height = H + 'px'; renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = H + 'px';
function fit() { const s = Math.min(innerWidth / W, innerHeight / H); stage.style.transformOrigin = 'center'; stage.style.transform = `translate(-50%,-50%) scale(${s})`; }
fit(); addEventListener('resize', fit);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02040a);
const camera = new THREE.PerspectiveCamera(PORT ? 50 : 38, W / H, 0.1, 400);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.fog = new THREE.FogExp2(0x02040a, 0.012);

const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(1); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.85, 0.6, 1.12);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uV: { value: 0.38 }, uCA: { value: 0.004 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uT,uV,uCA;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 d=vUv-.5;float ca=dot(d,d)*uCA;vec3 c;c.r=texture2D(tDiffuse,vUv+d*ca).r;c.g=texture2D(tDiffuse,vUv).g;c.b=texture2D(tDiffuse,vUv-d*ca).b;
  float v=smoothstep(.95,.22,length(d*vec2(1.,.8)));c*=mix(1.-uV,1.,v);c+=(h(vUv*vec2(1920.,1080.)+uT)-.5)*0.02;gl_FragColor=vec4(c,1.);}`
});
composer.addPass(finish);

function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return [c, c.getContext('2d')]; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function glowTex() { const [c, x] = cv(256, 256); const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.2, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); }
const GLOW = glowTex();
function glowSprite(color, k, s) { const m = new THREE.SpriteMaterial({ map: GLOW, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }); const sp = new THREE.Sprite(m); sp.scale.setScalar(s); return sp; }

// ---------------------------------------------------------------- brand gradient (orange -> green)
function brandCanvas(n = 1024) {
  const [c, x] = cv(n, n);
  const g = x.createLinearGradient(0, 0, n, n); g.addColorStop(0, '#ff9a12'); g.addColorStop(.38, '#e9a516'); g.addColorStop(.52, '#b9b51c'); g.addColorStop(.7, '#59b52c'); g.addColorStop(1, '#2f9a22');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  let r = x.createRadialGradient(n * .2, n * .16, 0, n * .2, n * .16, n * .55); r.addColorStop(0, 'rgba(255,214,120,.38)'); r.addColorStop(1, 'rgba(255,226,140,0)'); x.fillStyle = r; x.fillRect(0, 0, n, n);
  r = x.createRadialGradient(n * .85, n * .85, 0, n * .85, n * .85, n * .5); r.addColorStop(0, 'rgba(20,90,20,.45)'); r.addColorStop(1, 'rgba(20,90,20,0)'); x.fillStyle = r; x.fillRect(0, 0, n, n);
  r = x.createRadialGradient(n * .3, n * .72, 0, n * .3, n * .72, n * .4); r.addColorStop(0, 'rgba(120,200,40,.35)'); r.addColorStop(1, 'rgba(120,200,40,0)'); x.fillStyle = r; x.fillRect(0, 0, n, n);
  return [c, x];
}
const [BC, BX] = brandCanvas();
const brandAt = (u, v) => { const d = BX.getImageData(Math.floor(clamp(u) * 1023), Math.floor(clamp(1 - v) * 1023), 1, 1).data; return new THREE.Color(d[0] / 255, d[1] / 255, d[2] / 255).convertSRGBToLinear(); };

// ---------------------------------------------------------------- world
const TS = 2.6, TD = 0.5, TY = 0.85;            // tile size, depth, centre y
const FLOOR = -2.75;
const root = new THREE.Group(); scene.add(root);

// background nebula + stardust
function nebula(color, x, y, z, s, k) { const sp = glowSprite(color, k, s); sp.position.set(x, y, z); scene.add(sp); return sp; }
const neb = [nebula('#ff9a1f', -16, 5, -45, 46, .22), nebula('#39c43a', 17, -2, -48, 50, .2), nebula('#2a6bff', 2, 12, -60, 60, .14)];
const starN = 1800, starG = new THREE.BufferGeometry(); { const p = new Float32Array(starN * 3), s = new Float32Array(starN);
  for (let i = 0; i < starN; i++) { const a = hash(i) * 6.283, r = 18 + hash(i + 9) * 70; p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = (hash(i + 3) - .35) * 60; p[i * 3 + 2] = -25 - hash(i + 7) * 90; s[i] = hash(i + 11); }
  starG.setAttribute('position', new THREE.BufferAttribute(p, 3)); starG.setAttribute('seed', new THREE.BufferAttribute(s, 1)); }
const starM = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'attribute float seed;uniform float uT;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(1.5+seed*2.5)*(60./-mv.z);vA=.35+.65*(.5+.5*sin(uT*(1.+seed*3.)+seed*40.));}',
  fragmentShader: 'uniform float uA;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(vec3(.75,.85,1.)*1.2,a*vA*uA);}' });
scene.add(new THREE.Points(starG, starM));

// floor: dark glossy disc with grid, semi-transparent over a mirrored copy of the logo
const [FC, FX] = cv(2048, 2048);
{ const g = FX.createRadialGradient(1024, 1024, 0, 1024, 1024, 1024); g.addColorStop(0, 'rgba(14,20,36,1)'); g.addColorStop(.6, 'rgba(6,9,18,1)'); g.addColorStop(1, 'rgba(2,4,10,1)'); FX.fillStyle = g; FX.fillRect(0, 0, 2048, 2048);
  FX.strokeStyle = 'rgba(80,140,255,.10)'; FX.lineWidth = 2; for (let i = 0; i <= 2048; i += 64) { FX.beginPath(); FX.moveTo(i, 0); FX.lineTo(i, 2048); FX.stroke(); FX.beginPath(); FX.moveTo(0, i); FX.lineTo(2048, i); FX.stroke(); }
  const v = FX.createRadialGradient(1024, 1024, 300, 1024, 1024, 1024); v.addColorStop(0, 'rgba(2,4,10,0)'); v.addColorStop(1, 'rgba(2,4,10,1)'); FX.fillStyle = v; FX.fillRect(0, 0, 2048, 2048); }
const floorMat = new THREE.MeshBasicMaterial({ map: tex(FC), transparent: true, opacity: .84, color: 0x9aa6c0 });
const floor = new THREE.Mesh(new THREE.CircleGeometry(34, 96), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; floor.renderOrder = -1; scene.add(floor);

// tile + letters
const brandTex = tex(BC);
const tileMat = new THREE.MeshPhysicalMaterial({ map: brandTex, color: 0xe6e6e6, emissive: 0xffffff, emissiveMap: brandTex, emissiveIntensity: .02, roughness: .38, metalness: .0, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: .35, transparent: true, side: THREE.DoubleSide });
const letterMat = new THREE.MeshPhysicalMaterial({ color: 0xd8d8d8, emissive: 0xffffff, emissiveIntensity: .0, envMapIntensity: .4, roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, transparent: true, side: THREE.DoubleSide });
const logo = new THREE.Group(); root.add(logo);
const tile = new THREE.Mesh(new RoundedBoxGeometry(TS, TS, TD, 8, 0.36), tileMat); logo.add(tile);
let letters = null;
// shine sweep across the front
const [MC, MX] = cv(512, 512); MX.fillStyle = '#fff'; rr(MX, 4, 4, 504, 504, 72); MX.fill();
const shineMat = new THREE.ShaderMaterial({ uniforms: { uMask: { value: new THREE.CanvasTexture(MC) }, uP: { value: -1 }, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D uMask;uniform float uP,uA;varying vec2 vUv;void main(){float m=texture2D(uMask,vUv).r;float d=(vUv.x*.8+vUv.y*.6)-uP;float b=exp(-d*d*90.)+.12*exp(-d*d*12.);gl_FragColor=vec4(vec3(1.,.97,.9)*1.05,m*b*uA*.8);}' });
const shine = new THREE.Mesh(new THREE.PlaneGeometry(TS, TS), shineMat); shine.position.z = TD / 2 + 0.3; logo.add(shine);
// rim glow behind the tile
const halo = glowSprite('#ffa52a', .4, 6.5); halo.position.set(0, 0, -0.6); logo.add(halo);
const halo2 = glowSprite('#5fe04a', .5, 6); halo2.position.set(.9, -.7, -0.7); logo.add(halo2);
// mirrored reflection
const mirror = new THREE.Group(); scene.add(mirror);

// god-ray beam behind
const [RC, RX] = cv(64, 512); { const g = RX.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); RX.fillStyle = g; RX.fillRect(0, 0, 64, 512);
  const h = RX.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); RX.globalCompositeOperation = 'destination-out'; RX.fillStyle = h; RX.fillRect(0, 0, 64, 512); }
const beamMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(RC), color: new THREE.Color('#ffcf6b').multiplyScalar(1.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const beams = []; for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + i * .5, 22), beamMat.clone()); b.position.set((i - 2) * 1.6, 4, -5 - i); b.rotation.z = (i - 2) * .12; scene.add(b); beams.push(b); }

// shockwave + morse rings (on the vertical plane at the logo, and on the floor)
function ring(r, w, color, k) { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); return m; }
const shock = ring(1, .035, '#ffd36a', 3); shock.rotation.x = -Math.PI / 2; shock.position.y = FLOOR + .01; scene.add(shock);
const shock2 = ring(1, .02, '#6be34a', 3); shock2.rotation.x = -Math.PI / 2; shock2.position.y = FLOOR + .012; scene.add(shock2);
const pulseRings = []; for (let i = 0; i < 7; i++) { const r = ring(1, .03, i % 2 ? '#7cff6a' : '#ffc23a', 3.5); r.position.set(0, TY, 0); scene.add(r); pulseRings.push(r); }
const core = glowSprite('#fff2c4', 2.4, 1.0); core.position.set(0, TY, 0); scene.add(core);
const coreBig = glowSprite('#ffb12a', .9, 4); coreBig.position.set(0, TY, -.2); scene.add(coreBig);

// anamorphic flare streak
const [AC, AX] = cv(1024, 64); { const g = AX.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); AX.fillStyle = g; AX.fillRect(0, 0, 1024, 64);
  const v = AX.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); AX.globalCompositeOperation = 'destination-out'; AX.fillStyle = v; AX.fillRect(0, 0, 1024, 64); }
const flareMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(AC), color: new THREE.Color('#ffd9a0').multiplyScalar(2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });
const flare = new THREE.Mesh(new THREE.PlaneGeometry(16, .16), flareMat); flare.renderOrder = 10; scene.add(flare);
const flare2 = new THREE.Mesh(new THREE.PlaneGeometry(9, .05), flareMat.clone()); flare2.material.color = new THREE.Color('#9fe8ff').multiplyScalar(2); flare2.renderOrder = 10; scene.add(flare2);
// Morse: R = .-.  B = -...
const DOT = .12, DASH = .34, GAP = .11;
const MORSE = []; { let t = .45; for (const s of ['.', '-', '.']) { const d = s === '.' ? DOT : DASH; MORSE.push([t, d, 'R']); t += d + GAP; } t += .3; for (const s of ['-', '.', '.', '.']) { const d = s === '.' ? DOT : DASH; MORSE.push([t, d, 'B']); t += d + GAP; } }
const beepAt = t => { let v = 0; for (const [a, d] of MORSE) v = Math.max(v, clamp((t - a) / .02) * clamp((a + d - t) / .05) , v); return v; };

// particles
const PN = 9000;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pA = new Float32Array(PN), pS = new Float32Array(PN);
const P = [];   // per particle data
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
pGeo.setAttribute('alpha', new THREE.BufferAttribute(pA, 1)); pGeo.setAttribute('size', new THREE.BufferAttribute(pS, 1));
const pMat = new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  vertexShader: 'attribute float alpha,size;varying float vA;varying vec3 vC;uniform float uK;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=size*(1000./-mv.z);vA=alpha;vC=color*uK;}',
  fragmentShader: 'varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);a=a*a;gl_FragColor=vec4(vC,a*vA);}' });
const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);

function sampleTargets() {
  // draw the logo silhouette (tile + letters) and sample points
  const n = 400; const [c, x] = cv(n, n); x.fillStyle = '#f00'; rr(x, 0, 0, n, n, n * .14); x.fill();
  x.fillStyle = '#0f0'; x.font = `800 ${n * .44}px InterD`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('RB', n / 2, n * .53);
  const d = x.getImageData(0, 0, n, n).data; const face = [], let_ = [], edge = [];
  for (let y = 0; y < n; y += 2) for (let X = 0; X < n; X += 2) { const i = (y * n + X) * 4; if (d[i + 3] < 128) continue; const u = X / n, v = 1 - y / n; if (d[i + 1] > 128) let_.push([u, v]); else face.push([u, v]); }
  for (let k = 0; k < 900; k++) { const a = k / 900 * 6.283; const s = Math.sign(Math.cos(a)), q = Math.sign(Math.sin(a)); const ca = Math.cos(a), sa = Math.sin(a); const m = Math.max(Math.abs(ca), Math.abs(sa)); edge.push([.5 + ca / m * .49, .5 + sa / m * .49]); }
  return { face, let_, edge };
}

// 3D text (per-character planes)
const chars = [];
let tagline = null, divider = null;
function buildText() {
  const str = 'The Reckoning Books'; const fs = 200, ch = 260; const [mc, mx] = cv(10, 10); mx.font = `800 ${fs}px InterD`;
  const total = mx.measureText(str).width; const S = 5.4 / total; let acc = 0;
  for (let i = 0; i < str.length; i++) {
    const w = mx.measureText(str[i]).width; const adv = mx.measureText(str.slice(0, i + 1)).width - mx.measureText(str.slice(0, i)).width;
    if (str[i] !== ' ') {
      const [c, x] = cv(w + 40, ch); x.font = `800 ${fs}px InterD`; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.shadowColor = 'rgba(255,220,150,.35)'; x.shadowBlur = 10; x.fillText(str[i], 20, ch * .54);
      const m = new THREE.Mesh(new THREE.PlaneGeometry((w + 40) * S, ch * S), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, color: 0xf4f6ff }));
      const g = new THREE.Group(); g.add(m); m.position.y = ch * S * .0; g.userData = { x: (acc + w / 2) * S - total * S / 2, i };
      root.add(g); chars.push(g);
    }
    acc += adv;
  }
  // tagline
  { const fs2 = 84; const [c, x] = cv(1800, 140); x.font = `700 ${fs2}px InterD`; x.textBaseline = 'middle';
    const a = 'Your accounts. ', b = 'Finally clear.'; const wa = x.measureText(a).width, wb = x.measureText(b).width; const x0 = (1800 - wa - wb) / 2;
    x.fillStyle = '#c9d3ea'; x.fillText(a, x0, 72); const g = x.createLinearGradient(x0 + wa, 0, x0 + wa + wb, 0); g.addColorStop(0, '#ffbe3d'); g.addColorStop(1, '#6fd84a'); x.fillStyle = g; x.fillText(b, x0 + wa, 72);
    tagline = new THREE.Mesh(new THREE.PlaneGeometry(1800 * .0034, 140 * .0034), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); root.add(tagline); }
  { const [c, x] = cv(1024, 8); const g = x.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, 'rgba(255,190,60,0)'); g.addColorStop(.25, 'rgba(255,190,60,1)'); g.addColorStop(.75, 'rgba(110,216,74,1)'); g.addColorStop(1, 'rgba(110,216,74,0)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 8);
    divider = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .022), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: false })); root.add(divider); }
}
const TXY = -1.25, TGY = -2.02, DVY = -1.66;

// key light that sweeps
const key = new THREE.PointLight(0xfff0d0, 40, 30, 2); scene.add(key);
const fill = new THREE.PointLight(0x7ab8ff, 14, 30, 2); fill.position.set(-5, 2, 4); scene.add(fill);
scene.add(new THREE.AmbientLight(0x404a66, .5));

async function init() {
  await document.fonts.load('800 200px InterD'); await document.fonts.load('700 84px InterD'); await document.fonts.ready;
  const font = await new Promise(r => new FontLoader().load('fonts/inter_xb.typeface.json', r));
  const tg = new TextGeometry('RB', { font, size: 1, depth: .2, curveSegments: 10, bevelEnabled: true, bevelThickness: .03, bevelSize: .016, bevelSegments: 4 });
  tg.computeBoundingBox(); const bb = tg.boundingBox; const sw = 1.46 / (bb.max.x - bb.min.x);
  tg.translate(-(bb.max.x + bb.min.x) / 2, -(bb.max.y + bb.min.y) / 2, 0);
  letters = new THREE.Mesh(tg, letterMat); letters.scale.set(sw, sw, 1); letters.position.set(0, -.04, TD / 2 - .02); logo.add(letters);
  // reflection clones
  const mt = tile.clone(), ml = letters.clone(); mt.renderOrder = -2; ml.renderOrder = -2; const mg = new THREE.Group(); mg.add(mt, ml); mirror.add(mg); mirror.userData.g = mg;
  buildText();
  // particles
  const T = sampleTargets();
  for (let i = 0; i < PN; i++) {
    const kind = hash(i * 3.1) < .5 ? 0 : (hash(i * 5.7) < .8 ? 1 : 2);
    const list = kind === 0 ? T.face : kind === 1 ? T.let_ : T.edge; const [u, v] = list[Math.floor(hash(i * 1.7 + .3) * list.length)];
    const tx = (u - .5) * TS, ty = (v - .5) * TS, tz = kind === 1 ? TD / 2 + .2 : TD / 2 + .01 + (hash(i) - .5) * .02;
    const col = kind === 1 ? new THREE.Color(1, 1, 1) : brandAt(u, v).multiplyScalar(1.15);
    const accent = hash(i * 9.1) < .18; if (accent && kind !== 1) col.lerp(new THREE.Color('#9fe8ff'), .5);
    const rr0 = 2.0 + Math.pow(hash(i * 2.3), .8) * 10;
    P.push({ tx, ty, tz, r: rr0, zj: hash(i * 5.3) - .5, a0: Math.floor(hash(i * 4.1) * 3) * 2.094 + rr0 * .42 + (hash(i * 3.3) - .5) * .7, w: (.9 + hash(i * 6.1) * 1.4) * (hash(i * 8.8) < .5 ? 1 : 1), z0: -70 - hash(i * 7.3) * 60, sp: 26 + hash(i * 3.9) * 16, d: hash(i * 2.9), size: kind === 1 ? .03 + hash(i) * .02 : .025 + hash(i * 1.3) * .03, burst: hash(i * 6.6) < .55 });
    pCol[i * 3] = col.r * 3.4; pCol[i * 3 + 1] = col.g * 3.4; pCol[i * 3 + 2] = col.b * 3.4;
  }
  pGeo.attributes.color.needsUpdate = true;
}

// ---------------------------------------------------------------- camera path
const CAM = [ // t, px,py,pz, lx,ly,lz, roll
  [0.0, 0, .6, 15.5, 0, .7, 0, .12],
  [1.4, .4, .9, 13.0, 0, .8, 0, .05],
  [2.95, 2.9, 1.4, 9.4, 0, .8, 0, -.03],
  [4.4, -1.2, .7, 8.6, 0, .3, 0, 0],
  [5.6, .9, .25, 8.7, 0, -.15, 0, 0],
  [9.0, -.5, .35, 9.1, 0, -.2, 0, 0]];
const _p = new THREE.Vector3(), _l = new THREE.Vector3();
function camAt(t) {
  let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
  const A = CAM[i], B = CAM[i + 1]; const k = eIO(seg(t, A[0], B[0] - A[0]));
  _p.set(lerp(A[1], B[1], k), lerp(A[2], B[2], k), lerp(A[3], B[3], k)); _l.set(lerp(A[4], B[4], k), lerp(A[5], B[5], k), lerp(A[6], B[6], k));
  if (PORT) { _p.sub(_l).multiplyScalar(1.18).add(_l); }
  camera.position.copy(_p); camera.up.set(Math.sin(lerp(A[7], B[7], k)), Math.cos(lerp(A[7], B[7], k)), 0); camera.lookAt(_l);
}

// ---------------------------------------------------------------- timeline
const T_FORM = 3.0;   // logo becomes solid
function renderM(t) {
  finish.uniforms.uT.value = t * 60 % 1000;
  camAt(t);
  // shake at impact
  const sh = bump(t, T_FORM, .45) * .05; camera.position.x += Math.sin(t * 90) * sh; camera.position.y += Math.cos(t * 77) * sh;
  starM.uniforms.uT.value = t; starM.uniforms.uA.value = clamp(t / 1.2);
  neb.forEach((n, k) => { n.material.opacity = clamp(t / 2) * (0.75 + .25 * Math.sin(t * .6 + k)); n.position.x += 0; });

  // Morse beeps -> core flashes and rings
  const bp = beepAt(t);
  const coreOn = 1 - seg(t, T_FORM - .1, .4);
  core.material.opacity = (0.25 + bp * 1.0) * coreOn * clamp(t / .3); core.scale.setScalar(1 + bp * 1.8 + seg(t, 2.6, .4) * 2);
  coreBig.material.opacity = (0.15 + bp * .6) * coreOn * clamp(t / .3); coreBig.scale.setScalar(4 + bp * 3);
  pulseRings.forEach((r, k) => { const m = MORSE[k]; if (!m) { r.visible = false; return; } const lt = t - m[0]; r.visible = lt > 0 && lt < 1.4; if (!r.visible) return; const e = eO(clamp(lt / 1.3)); r.scale.setScalar(.2 + e * (m[1] > .2 ? 4.2 : 3)); r.material.opacity = (1 - e) * .9; r.lookAt(camera.position); });

  // flare
  { const fa = bp * .55 * coreOn + bump(t, T_FORM - .15, .9) * 1.0 + bump(t, 4.15, .9) * .18; flare.position.set(0, TY, 1.2); flare.quaternion.copy(camera.quaternion); flare2.position.copy(flare.position); flare2.quaternion.copy(camera.quaternion);
    flare.material.opacity = fa; flare2.material.opacity = fa * .8; flare.scale.set((PORT ? .7 : 1) * (.8 + bump(t, T_FORM - .15, .9) * .6), 1 + bp * .5, 1); flare2.scale.set(PORT ? .7 : 1, 1, 1); }
  // particles
  const burstK = seg(t, T_FORM, 1.6), fadeP = 1 - seg(t, T_FORM + .05, .9);
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; const tt = t;
    // vortex: spiral tunnel rushing toward the logo
    const shrink = lerp(1, .5, eIO(seg(tt, 0, 2.2))); const rad = p.r * shrink;
    const ang = p.a0 + tt * p.w * (0.5 + 2.2 / rad) + tt * tt * .12;
    const z = p.zj * (1.2 + rad * .25) + Math.sin(tt * 1.7 + p.d * 9) * .3;
    let x = Math.cos(ang) * rad, y = Math.sin(ang) * rad * (PORT ? 1.45 : .72) + TY, zz = z;
    // converge into the logo
    const c0 = 1.25 + p.d * .95; const k = eIO(seg(t, c0, 1.25));
    const sw = (1 - k) * 2.2; const sa = ang * .5 + k * 2;
    const tx = p.tx + Math.cos(sa) * sw, ty = p.ty + TY + Math.sin(sa) * sw, tz = p.tz + (1 - k) * 3;
    x = lerp(x, tx, k); y = lerp(y, ty, k); zz = lerp(zz, tz, k);
    // logo rotation at formation applies to points too (match tile)
    let a = clamp((tt - p.d * .5) / .5) * (.55 + .45 * Math.sin(tt * 4 + p.d * 30) ** 2);
    a = lerp(a, 1, k);
    if (t > T_FORM) {
      if (p.burst) { const e = eO(burstK); const dx = p.tx, dy = p.ty; const L = Math.hypot(dx, dy) + .001; x += dx / L * e * (3 + p.d * 5); y += dy / L * e * (2.4 + p.d * 4); zz += e * (1.5 + p.d * 3); a *= (1 - burstK) * 1.2; }
      else a *= fadeP;
    }
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = zz; pA[i] = clamp(a) * (t < .15 ? t / .15 : 1); pS[i] = p.size * (1 + bp * .6) * (t > T_FORM && p.burst ? 1.3 : 1);
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.alpha.needsUpdate = true; pGeo.attributes.size.needsUpdate = true;
  pMat.uniforms.uK.value = 1 + bp * .8 + bump(t, T_FORM - .3, .6) * .6;

  // the solid logo
  const form = seg(t, T_FORM - .12, .32);
  logo.visible = form > 0;
  const rotK = eBack(seg(t, T_FORM - .1, 1.7));
  const fl = seg(t, 4.6, 1);
  logo.position.set(0, TY + Math.sin(t * 1.4) * .04 * fl, 0);
  logo.rotation.set(lerp(.22, 0, rotK) + Math.sin(t * .9) * .025 * fl, lerp(-Math.PI * .9, 0, rotK) + Math.sin(t * .7) * .07 * fl, lerp(-.12, 0, rotK));
  logo.scale.setScalar(lerp(.86, 1, eBack(seg(t, T_FORM - .12, .7))) * (PORT ? 1.12 : 1));
  tileMat.opacity = form; letterMat.opacity = clamp(form * 1.2);
  tileMat.emissiveIntensity = .02 + bump(t, T_FORM - .12, .8) * .7; letterMat.emissiveIntensity = 0 + bump(t, T_FORM - .12, .8) * .8;
  halo.material.opacity = form * (.16 + bump(t, T_FORM, 1.2) * .35 + .05 * Math.sin(t * 2)); halo2.material.opacity = form * .25;
  // shine sweeps
  const s1 = seg(t, 4.15, .9), s2 = seg(t, 7.3, .9);
  shineMat.uniforms.uA.value = (s1 > 0 && s1 < 1) ? 1 : (s2 > 0 && s2 < 1 ? .8 : 0); shineMat.uniforms.uP.value = s2 > 0 ? lerp(-.3, 1.7, eIO(s2)) : lerp(-.3, 1.7, eIO(s1));
  // key light orbit
  key.position.set(Math.cos(t * .7) * 4, 2.5 + Math.sin(t * .5), 5 + Math.sin(t * .7) * 1.5); key.intensity = 11 * (.4 + .6 * form);
  // reflection
  const mg = mirror.userData.g; if (mg) { mg.visible = logo.visible && !PORT; mg.children[0].material = tileMat; mg.children[1].material = letterMat;
    mirror.position.set(0, 2 * FLOOR - logo.position.y, 0); mirror.scale.set(1, -1, 1); mg.rotation.copy(logo.rotation); mg.scale.copy(logo.scale); mg.position.set(0, 0, 0);
    mg.children[1].position.copy(letters.position); mg.children[1].scale.copy(letters.scale); }
  // beams + shockwave
  beams.forEach((b, k) => { b.material.opacity = form * (.05 + .05 * Math.sin(t * .8 + k * 1.7)) + bump(t, T_FORM, 1.4) * .12; });
  const sk = seg(t, T_FORM, 1.6); shock.visible = sk > 0 && sk < 1; shock.scale.setScalar(.5 + eO(sk) * 14); shock.material.opacity = (1 - sk) * .9;
  const sk2 = seg(t, T_FORM + .12, 1.9); shock2.visible = sk2 > 0 && sk2 < 1; shock2.scale.setScalar(.5 + eO(sk2) * 10); shock2.material.opacity = (1 - sk2) * .8;
  floorMat.opacity = PORT ? .95 : .86;

  // wordmark letters rise in
  chars.forEach(g => { const { x, i } = g.userData; const k = seg(t, 4.05 + i * .045, .7); const e = eO(k);
    g.position.set(x * TXS, TXY - (1 - e) * .5, (1 - e) * 1.2); g.scale.setScalar(TXS); g.rotation.set((1 - e) * -1.3, 0, 0); g.children[0].material.opacity = clamp(k * 1.6); });
  const dv = seg(t, 4.9, .8); divider.position.set(0, DVY, 0); divider.scale.set(Math.max(.001, eIO(dv)) * TXS, 1, 1); divider.material.opacity = dv;
  const tg = seg(t, 5.25, .9); tagline.position.set(0, TGY - (1 - eO(tg)) * .25, 0); tagline.material.opacity = eO(tg); tagline.scale.setScalar(PORT ? .92 : 1);

  // overlays
  document.getElementById('flash').style.opacity = (bump(t, T_FORM - .08, .45) * .22).toFixed(3);
  document.getElementById('fade').style.opacity = (t < .3 ? 1 - t / .3 : seg(t, TOTAL - .55, .5)).toFixed(3);
  bloom.strength = .75 + bump(t, T_FORM - .1, .9) * .35 + bp * .25;
  composer.render();
}
const renderAt = to => renderM(toM(to)); window.renderAt = renderAt; window.TOTAL = TOUT; window.__WARP = WP; window.__SFX = [];

init().then(() => {
  window.__ready = true;
  if (RENDER) return;
  let t = +(Q.get('t') || 0), playing = !Q.has('paused'), last = performance.now();
  const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (playing) { t += dt; if (t >= TOUT) { t = TOUT; playing = false; } } renderAt(t); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  addEventListener('keydown', e => { if (e.code === 'Space') { if (t >= TOUT) t = 0; playing = !playing; e.preventDefault(); } else if (e.key === 'r' || e.key === 'R') { t = 0; playing = true; } else if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } });
  addEventListener('click', () => { if (t >= TOUT) t = 0; playing = !playing; });
});
