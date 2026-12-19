/* PROJECT//HUB v4 — the 3D world.
   A liquid-chrome iridescent core, orbit rings, chrome shards and a bokeh particle field,
   rendered with bloom + film grain. Scroll moves the camera through the sections. */

const fire = (name, detail) => dispatchEvent(new CustomEvent(name, { detail }));
const tick = () => new Promise(r => requestAnimationFrame(() => r()));

(async () => {
  const canvas = document.getElementById('world');
  const site = document.getElementById('site');
  if (!canvas) return fire('world:fail');

  let THREE, EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass;
  try {
    fire('world:progress', .1);
    THREE = await import('three');
    fire('world:progress', .35);
    [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'),
      import('three/addons/postprocessing/OutputPass.js')
    ]);
    fire('world:progress', .55);
  } catch (err) {
    console.warn('[world] could not load three.js', err);
    return fire('world:fail');
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  } catch (err) {
    console.warn('[world] WebGL unavailable', err);
    canvas.remove();
    return fire('world:fail');
  }
  // Render resolution. Starts modest and drops automatically if frames get slow (see adaptive quality below).
  const MAX_DPR = Math.min(devicePixelRatio || 1, mobile ? 1.1 : 1.25);
  let DPR = MAX_DPR;
  renderer.setPixelRatio(DPR);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const BG = new THREE.Color(0x030607);
  scene.background = BG;
  scene.fog = new THREE.FogExp2(0x030607, 0.035);

  const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 120);
  camera.position.set(0, 0, 9);

  /* ---------- custom studio environment (teal / lime / white light panels) ---------- */
  {
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x010203);
    const panel = (hex, k, pos, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(0x3ff3d0, 5, [-6, 4, 3], 7, 3);
    panel(0xc5fa55, 3, [6, -2, -3], 3, 7);
    panel(0xffffff, 8, [0, 7, -1], 9, 1.2);
    panel(0x59d8ff, 4, [3, 2, 7], 2.5, 2.5);
    panel(0xffffff, 1.5, [-4, -5, -5], 6, 6);
    panel(0x7a5cff, 2.2, [-7, -1, -4], 3, 5);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(env, 0.025).texture;
    pmrem.dispose();
  }
  fire('world:progress', .65);
  await tick();

  /* ---------- noise (Ashima simplex 3D) ---------- */
  const NOISE = /* glsl */`
  vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
  vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
  float snoise(vec3 v){
    const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
    vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
    vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
    i=mod289(i);
    vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
    float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
    vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
    vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
    p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
    vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
    return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
  }`;

  /* ---------- the core: liquid chrome blob ---------- */
  const coreU = { uTime: { value: 0 }, uAmp: { value: .12 }, uFreq: { value: .85 }, uPulse: { value: 0 }, uPulseDir: { value: new THREE.Vector3(0, 0, 1) } };
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x10181a, metalness: 1, roughness: .07,
    iridescence: 1, iridescenceIOR: 1.75, iridescenceThicknessRange: [120, 780],
    envMapIntensity: 2.1
  });
  coreMat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, coreU);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uAmp, uFreq, uPulse; uniform vec3 uPulseDir;
        ${NOISE}
        float disp(vec3 p){
          vec3 q = p * uFreq;
          float n = snoise(q + vec3(uTime * .22, uTime * .17, -uTime * .12));
          n += .28 * snoise(q * 1.9 - vec3(uTime * .35));
          float ripple = sin(dot(normalize(p), uPulseDir) * 9.0 - uTime * 7.0) * uPulse * .12;
          return n * (uAmp + uPulse * .22) + ripple;
        }
        vec3 dpos(vec3 p){ return p + normalize(p) * disp(p); }`)
      .replace('#include <beginnormal_vertex>', `
        vec3 nrmBase = normalize(position);
        vec3 upv = abs(nrmBase.y) > .99 ? vec3(1.,0.,0.) : vec3(0.,1.,0.);
        vec3 tng = normalize(cross(upv, nrmBase));
        vec3 btn = normalize(cross(nrmBase, tng));
        float eps = .012;
        vec3 dp0 = dpos(position);
        vec3 dp1 = dpos(position + tng * eps);
        vec3 dp2 = dpos(position + btn * eps);
        vec3 objectNormal = normalize(cross(dp1 - dp0, dp2 - dp0));
        if (dot(objectNormal, nrmBase) < 0.) objectNormal = -objectNormal;
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3( tangent.xyz );
        #endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed = dp0;');
  };
  const core = new THREE.Group();
  scene.add(core);
  const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, mobile ? 22 : 36), coreMat);
  core.add(blob);

  // inner glow halo (camera-facing)
  const haloMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0x3ff3d0) }, uColor2: { value: new THREE.Color(0xc5fa55) }, uTime: { value: 0 }, uPower: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor, uColor2; uniform float uTime, uPower;
      void main(){ vec2 p = vUv - .5; float d = length(p);
        float a = atan(p.y, p.x);
        float g = smoothstep(.5, .0, d); g = pow(g, 3.2);
        float rays = .5 + .5 * sin(a * 6. + uTime * .3) * sin(a * 3. - uTime * .2);
        vec3 c = mix(uColor, uColor2, .25 + .25 * sin(a + uTime * .2));
        gl_FragColor = vec4(c * g * (.32 + .16 * rays) * uPower, 1.); }`
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), haloMat);
  halo.renderOrder = -1;
  core.add(halo);

  // orbit rings
  const ringGroup = new THREE.Group(); core.add(ringGroup);
  const makeRing = (r, tube, hex, k, tilt) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 360), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.rotation.set(...tilt); ringGroup.add(m); return m;
  };
  const ringA = makeRing(2.05, .006, 0x3ff3d0, 2.6, [1.25, .2, 0]);
  const ringB = makeRing(2.45, .004, 0xc5fa55, 1.8, [1.75, -.5, .3]);
  const ringC = makeRing(2.9, .003, 0xffffff, .7, [1.4, .9, -.2]);
  // tick marks around ring A (a "dial" of dots)
  {
    const n = 120, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pos.set([Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dots = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(0x3ff3d0).multiplyScalar(1.5), size: .025, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false }));
    dots.rotation.copy(ringA.rotation); ringGroup.add(dots);
  }

  // chrome shards orbiting the core
  const SHARDS = mobile ? 26 : 54;
  const shardMat = new THREE.MeshPhysicalMaterial({ color: 0x1a2224, metalness: 1, roughness: .15, iridescence: .8, iridescenceIOR: 1.6, envMapIntensity: 2.2 });
  const shards = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), shardMat, SHARDS);
  const shardData = Array.from({ length: SHARDS }, () => ({
    r: 2.4 + Math.random() * 2.6, a: Math.random() * Math.PI * 2, s: .25 + Math.random() * .55,
    y: (Math.random() - .5) * 2.4, tilt: (Math.random() - .5) * .9, size: .025 + Math.random() * .07, spin: Math.random() * 3
  }));
  core.add(shards);
  const dummy = new THREE.Object3D();

  fire('world:progress', .78);
  await tick();

  /* ---------- bokeh particle field ---------- */
  const COUNT = mobile ? 700 : 1500;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(COUNT * 3), pScale = new Float32Array(COUNT), pSeed = new Float32Array(COUNT), pCol = new Float32Array(COUNT * 3);
  const palette = [new THREE.Color(0x3ff3d0), new THREE.Color(0xc5fa55), new THREE.Color(0xd8fff2), new THREE.Color(0x59d8ff), new THREE.Color(0x9fe870)];
  for (let i = 0; i < COUNT; i++) {
    const r = 3 + Math.pow(Math.random(), .7) * 24, th = Math.random() * Math.PI * 2;
    pPos.set([Math.cos(th) * r, (Math.random() - .5) * 40, Math.sin(th) * r - 4], i * 3);
    pScale[i] = Math.random() < .06 ? 2.2 + Math.random() * 2 : .4 + Math.random() * .9;
    pSeed[i] = Math.random();
    const c = palette[(Math.random() * palette.length) | 0];
    pCol.set([c.r, c.g, c.b], i * 3);
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aScale', new THREE.BufferAttribute(pScale, 1));
  pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
  pGeo.setAttribute('aColor', new THREE.BufferAttribute(pCol, 3));
  const pU = { uTime: { value: 0 }, uPixel: { value: DPR }, uPulse: { value: 0 }, uFocus: { value: 9 }, uCenter: { value: new THREE.Vector3() } };
  const particles = new THREE.Points(pGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pU,
    vertexShader: /* glsl */`
      attribute float aScale, aSeed; attribute vec3 aColor;
      uniform float uTime, uPixel, uPulse, uFocus; uniform vec3 uCenter;
      varying vec3 vColor; varying float vAlpha, vBokeh;
      void main(){
        vec3 p = position;
        float t = uTime * .12 + aSeed * 6.2831;
        p.y = mod(position.y + uTime * (.08 + aSeed * .18) + 20., 40.) - 20.;
        p.x += sin(t * 1.3 + p.y * .25) * .6;
        p.z += cos(t + p.x * .15) * .6;
        vec3 d = p - uCenter; float dl = length(d) + 1e-3;
        p += d / dl * uPulse * 2.6 * exp(-dl * .18);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float depth = -mv.z;
        float coc = abs(depth - uFocus);
        vBokeh = clamp(coc / 9., 0., 1.);
        gl_PointSize = min(aScale * uPixel * (10. + coc * 10.) / max(depth, .5), 44. * uPixel);
        float tw = .55 + .45 * sin(uTime * (.6 + aSeed) + aSeed * 40.);
        vAlpha = tw * smoothstep(48., 8., depth) * smoothstep(.3, 2.5, depth) * (1. - vBokeh * .55);
        vColor = aColor;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vAlpha, vBokeh;
      void main(){
        float d = length(gl_PointCoord - .5);
        if (d > .5) discard;
        float sharp = pow(smoothstep(.5, 0., d), 4.) * 1.6;
        float disc = smoothstep(.5, .44, d) * (.25 + .35 * smoothstep(.25, .48, d));
        float a = mix(sharp, disc, vBokeh) * vAlpha;
        gl_FragColor = vec4(vColor * a, a);
      }`
  }));
  scene.add(particles);

  fire('world:progress', .88);
  await tick();

  /* ---------- post-processing ---------- */
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(DPR);
  composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  // Bloom works at half resolution — it's a blur, nobody can tell, and it's ~4x cheaper.
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), mobile ? .6 : .72, .6, .7);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAberr: { value: .0016 }, uGrain: { value: .055 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse; uniform float uTime, uAberr, uGrain; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 c = vUv - .5; float r = dot(c, c);
        vec2 off = c * r * uAberr * 40.;
        vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
        col += (hash(vUv * 1000. + fract(uTime * 7.)) - .5) * uGrain;
        col *= 1. - r * .9;
        gl_FragColor = vec4(col, 1.);
      }`
  });
  composer.addPass(finish);

  /* ---------- scroll choreography ---------- */
  const STATES = {
    intro:     { x: 0,    y: .3,  z: 0,  s: 1.3,  camZ: 9,   tint: 0,  spin: 0 },
    manifesto: { x: 2.6,  y: 0,   z: -1, s: .85,  camZ: 10,  tint: .3, spin: 1 },
    work:      { x: -3.2, y: .3,  z: -3, s: .7,   camZ: 10,  tint: 1,  spin: 2 },
    next:      { x: 3.0,  y: -.2, z: -2, s: .75,  camZ: 10,  tint: .5, spin: 3 },
    contact:   { x: 0,    y: -1.5, z: -4, s: .8,  camZ: 10,  tint: .1, spin: 4 }
  };
  const KEYS = Object.keys(STATES[ 'intro' ]);
  let stops = [];
  const sections = [...document.querySelectorAll('main>section[data-scene]')];
  function measure() {
    const vh = innerHeight;
    stops = sections.map(s => {
      const top = s.getBoundingClientRect().top + scrollY;
      return { at: Math.max(0, top + Math.min(s.offsetHeight, vh) / 2 - vh / 2), st: STATES[s.dataset.scene] || STATES.intro };
    });
  }
  measure();
  addEventListener('load', measure);
  new ResizeObserver(measure).observe(document.body);
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function targetState() {
    const y = scrollY, out = {};
    if (!stops.length) return { ...STATES.intro };
    let a = stops[0], b = stops[0];
    for (let i = 0; i < stops.length; i++) { if (y >= stops[i].at) { a = stops[i]; b = stops[i + 1] || stops[i]; } }
    const span = Math.max(1, b.at - a.at);
    const t = a === b ? 0 : ease(Math.min(1, Math.max(0, (y - a.at) / span)));
    for (const k of KEYS) out[k] = a.st[k] + (b.st[k] - a.st[k]) * t;
    return out;
  }
  const cur = { ...STATES.intro };

  /* ---------- input ---------- */
  const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
  addEventListener('pointermove', e => { mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); }, { passive: true });
  let pulse = 0, energy = 0, energyT = 0, introT = reduce ? 1 : 0, introRunning = false;
  const tint0 = new THREE.Color(0x3ff3d0), tint1 = new THREE.Color(0xc5fa55), tmpC = new THREE.Color();

  window.HUB_WORLD = {
    pulse(strength = 1, nx = .5, ny = .5) {
      if (reduce) return;
      pulse = Math.min(1.6, pulse + strength);
      coreU.uPulseDir.value.set(nx * 2 - 1, -(ny * 2 - 1), .6).normalize();
    },
    setEnergy(v) { energyT = v; },
    intro() { introT = reduce ? 1 : 0; introRunning = true; }
  };

  /* ---------- resize ---------- */
  function resize() {
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setPixelRatio(DPR); composer.setPixelRatio(DPR);
    renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(w * DPR / 2, h * DPR / 2);
    pU.uPixel.value = DPR;
  }

  /* ---------- adaptive quality: if frames are slow, lower the render resolution ---------- */
  let slowFrames = 0, sampled = 0, sumDt = 0;
  function adapt(dt) {
    sampled++; sumDt += dt;
    if (sampled < 45) return;
    const avg = sumDt / sampled; sampled = 0; sumDt = 0;
    if (avg > 1 / 50) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames >= 2 && DPR > .6) { DPR = Math.max(.6, +(DPR - .15).toFixed(2)); slowFrames = 0; resize(); }
    else if (slowFrames >= 2 && bloom.enabled) { bloom.enabled = false; slowFrames = 0; }
  }
  addEventListener('resize', resize, { passive: true });
  resize(); // applies half-res bloom from the start

  // warm up shaders so the first visible frame doesn't stutter
  try { renderer.compile(scene, camera); } catch { }
  composer.render();
  fire('world:progress', 1);
  await tick();
  document.body.classList.add('world-on');
  window.HUB_WORLD_READY = true;
  fire('world:ready');

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let time = 0, frameNo = 0;
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), .05);
    if (site.classList.contains('is-hidden')) return; // boot intro is on top — don't burn GPU
    time += dt * (reduce ? .15 : 1);
    if (++frameNo > 90) adapt(dt); // skip warm-up frames

    const tgt = targetState();
    const aspect = innerWidth / innerHeight;
    const xScale = aspect < 1 ? .25 : Math.min(1, aspect / 1.6);
    for (const k of KEYS) cur[k] = damp(cur[k], tgt[k], 3.2, dt);

    mouseS.x = damp(mouseS.x, mouse.x, 2.5, dt); mouseS.y = damp(mouseS.y, mouse.y, 2.5, dt);
    pulse = damp(pulse, 0, 2.2, dt);
    energy = damp(energy, energyT, 4, dt);

    // intro: core grows out of nothing
    if (introRunning && introT < 1) introT = Math.min(1, introT + dt / 2.4);
    const ie = introRunning ? 1 - Math.pow(1 - introT, 4) : 1;
    const overshoot = introRunning ? Math.sin(introT * Math.PI) * .12 : 0;

    const mobileLift = aspect < 1 ? .55 : 0;
    core.position.set(cur.x * xScale, cur.y + mobileLift, cur.z);
    const s = cur.s * (aspect < 1 ? Math.max(.42, aspect * .95) : 1) * (ie + overshoot);
    core.scale.setScalar(Math.max(.0001, s));
    blob.rotation.y = time * .12 + mouseS.x * .5 + cur.spin * .6;
    blob.rotation.x = Math.sin(time * .2) * .2 - mouseS.y * .35;
    ringGroup.rotation.y = time * .15 + cur.spin * .3;
    ringGroup.rotation.z = time * .05;
    ringA.rotation.z = time * .25; ringB.rotation.z = -time * .18; ringC.rotation.z = time * .1;
    halo.quaternion.copy(camera.quaternion);

    tmpC.copy(tint0).lerp(tint1, cur.tint);
    haloMat.uniforms.uColor.value.copy(tmpC);
    haloMat.uniforms.uTime.value = time;
    haloMat.uniforms.uPower.value = (.85 + energy * .4 + pulse * .6) * ie;
    ringA.material.color.copy(tmpC).multiplyScalar(2.6 + pulse * 3);

    coreU.uTime.value = time;
    coreU.uAmp.value = .14 + energy * .07 + (1 - ie) * .5;
    coreU.uPulse.value = pulse;

    for (let i = 0; i < SHARDS; i++) {
      const d = shardData[i], a = d.a + time * d.s * .35;
      const r = d.r + pulse * .6;
      dummy.position.set(Math.cos(a) * r, d.y + Math.sin(a * 2 + d.spin) * .3 + Math.sin(a) * d.tilt * r, Math.sin(a) * r);
      dummy.rotation.set(time * d.s + d.spin, time * d.s * 1.3, 0);
      dummy.scale.setScalar(d.size * (1 + pulse * .6));
      dummy.updateMatrix(); shards.setMatrixAt(i, dummy.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;

    pU.uTime.value = time; pU.uPulse.value = pulse; pU.uCenter.value.copy(core.position);
    pU.uFocus.value = cur.camZ - core.position.z;
    particles.rotation.y = time * .015 + mouseS.x * .08;
    particles.position.y = -scrollY * .0025;

    camera.position.x = damp(camera.position.x, mouseS.x * .55, 3, dt);
    camera.position.y = damp(camera.position.y, mouseS.y * .35, 3, dt);
    camera.position.z = cur.camZ;
    camera.lookAt(0, 0, 0);

    finish.uniforms.uTime.value = time;
    finish.uniforms.uAberr.value = .0014 + pulse * .0018;
    bloom.strength = (mobile ? .6 : .72) + pulse * .35 + energy * .12;

    composer.render();
  }
  frame();
})().catch(err => { console.warn('[world]', err); fire('world:fail'); });
