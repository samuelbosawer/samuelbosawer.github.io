/* Meja kerja 3D interaktif di hero.
   Setelah mengubah file ini, build ulang:
     npm i --no-save three@0.188.0 esbuild
     npx esbuild assets/js/src/desk3d.js --bundle --minify --format=iife --outfile=assets/js/desk3d.min.js */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial,
  ShadowMaterial, PlaneGeometry, CylinderGeometry, TorusGeometry, LatheGeometry,
  ExtrudeGeometry, ShapeGeometry, Shape, Path,
  DirectionalLight, HemisphereLight, CanvasTexture, SRGBColorSpace, PCFShadowMap,
  PMREMGenerator, Raycaster, Vector2, MathUtils, DoubleSide
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const stage = document.getElementById('desk3d');
if (stage) init();

function init() {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    return; // gambar statis tetap tampil
  }
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;
  pmrem.dispose();

  const camera = new PerspectiveCamera(26, 1, 0.1, 60);
  scene.add(new HemisphereLight(0xffffff, 0xc9d0ff, 0.45));
  const sun = new DirectionalLight(0xfff3e2, 1.9);
  sun.position.set(-4, 8, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 5;
  scene.add(sun);

  const mat = (color, roughness = 0.6, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
  const M = {
    desk: mat(0x1b2cc1, 0.55), edge: mat(0x0f1b85, 0.6), alu: mat(0xd5d9e2, 0.35, 0.5),
    dark: mat(0x141b2b, 0.5), black: mat(0x1b1f29, 0.7), glass: mat(0x24367a, 0.08, 0.6),
    orange: mat(0xf76b1c, 0.55), white: mat(0xffffff, 0.6), paper: mat(0xf3eee2, 0.9),
    sky: mat(0x7692ff, 0.6), coffee: mat(0x3a1d0e, 0.25)
  };
  const add = (parent, geo, material, x = 0, y = 0, z = 0) => {
    const m = new Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 4, r);
  const cyl = (a, b, h, s = 48) => new CylinderGeometry(a, b, h, s);

  const world = new Group();
  scene.add(world);
  add(world, box(6, 0.3, 4.2, 0.14), M.desk, 0, -0.15, 0);
  add(world, box(5.7, 0.16, 3.9, 0.07), M.edge, 0, -0.36, 0);
  const ground = new Mesh(new PlaneGeometry(16, 16), new ShadowMaterial({ opacity: 0.13 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.75;
  ground.receiveShadow = true;
  scene.add(ground);

  const items = {};
  const item = (name, x, z, ry) => {
    const g = new Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    g.userData = { name, lift: 0, vel: 0 };
    world.add(g);
    return (items[name] = g);
  };

  /* Laptop */
  const laptop = item('laptop', -0.25, -0.35, 0.12);
  add(laptop, box(2.7, 0.12, 1.75, 0.055), M.alu, 0, 0.07, 0);
  add(laptop, box(2.35, 0.02, 0.8, 0.01), M.dark, 0, 0.128, -0.25);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++)
    add(laptop, box(0.155, 0.03, 0.145, 0.012), M.black, -1.045 + c * 0.19, 0.145, -0.53 + r * 0.187).castShadow = false;
  add(laptop, box(0.8, 0.012, 0.44, 0.006), M.white, 0, 0.13, 0.5);
  const lid = new Group();
  lid.position.set(0, 0.12, -0.86);
  lid.rotation.x = -0.24;
  laptop.add(lid);
  add(lid, box(2.7, 1.75, 0.09, 0.04), M.alu, 0, 0.88, 0);
  add(lid, box(2.6, 1.64, 0.02, 0.01), M.dark, 0, 0.88, 0.043);
  const code = makeScreen();
  const screen = new Mesh(new PlaneGeometry(2.46, 1.5), new MeshBasicMaterial({ map: code.texture, toneMapped: false }));
  screen.position.set(0, 0.89, 0.056);
  lid.add(screen);

  /* Kamera foto */
  const cam = item('camera', 2.05, 0.85, -0.42);
  add(cam, box(1.15, 0.72, 0.42, 0.09), M.black, 0, 0.37, 0);
  add(cam, box(0.46, 0.22, 0.36, 0.05), M.black, 0, 0.8, 0);
  add(cam, box(0.22, 0.6, 0.12, 0.05), M.dark, -0.45, 0.36, 0.2);
  add(cam, cyl(0.075, 0.075, 0.08), M.orange, -0.4, 0.76, 0.05);
  add(cam, cyl(0.11, 0.11, 0.09), M.dark, 0.4, 0.76, 0);
  const barrel = (r, len, z, m) => { add(cam, cyl(r, r, len), m, 0.06, 0.37, z).rotation.x = Math.PI / 2; };
  barrel(0.31, 0.3, 0.32, M.dark);
  barrel(0.315, 0.05, 0.42, M.orange);
  barrel(0.28, 0.24, 0.55, M.black);
  barrel(0.22, 0.02, 0.672, M.glass);
  const flashMat = new MeshStandardMaterial({ color: 0xe9edff, emissive: 0xffffff, emissiveIntensity: 0 });
  add(cam, box(0.3, 0.12, 0.03, 0.012), flashMat, 0, 0.81, 0.18);

  /* Buku */
  const books = item('books', 2.1, -1.1, -0.2);
  [[1.35, M.orange, 0], [1.25, M.white, 0.16], [1.15, M.sky, -0.12]].forEach(([w, cover, ry], i) => {
    const b = new Group();
    b.position.y = i * 0.235;
    b.rotation.y = ry;
    books.add(b);
    add(b, box(w, 0.035, 0.95, 0.015), cover, 0, 0.02, 0);
    add(b, box(w, 0.035, 0.95, 0.015), cover, 0, 0.21, 0);
    add(b, box(0.04, 0.22, 0.95, 0.018), cover, -w / 2 + 0.02, 0.115, 0);
    add(b, box(w - 0.09, 0.16, 0.88, 0.01), M.paper, 0, 0.115, 0);
  });

  /* Kopi */
  const mug = item('mug', -2.25, 0.35, 0.5);
  const profile = [[0, 0], [0.27, 0], [0.31, 0.04], [0.33, 0.62], [0.31, 0.64], [0.28, 0.61], [0.27, 0.08], [0, 0.08]];
  const mugMat = mat(0xffffff, 0.3);
  mugMat.side = DoubleSide;
  add(mug, new LatheGeometry(profile.map(p => new Vector2(p[0], p[1])), 48), mugMat);
  add(mug, cyl(0.285, 0.285, 0.02), M.coffee, 0, 0.52, 0);
  add(mug, new TorusGeometry(0.17, 0.045, 14, 32, Math.PI), mugMat, 0.31, 0.33, 0).rotation.z = -Math.PI / 2;

  /* Kacamata */
  const glasses = item('glasses', -1.0, 1.36, 0.3);
  const lensPath = (Type, w, h, rad) => {
    const p = new Type(), x = w / 2, y = h / 2;
    p.moveTo(-x + rad, -y);
    p.lineTo(x - rad, -y); p.quadraticCurveTo(x, -y, x, -y + rad);
    p.lineTo(x, y - rad); p.quadraticCurveTo(x, y, x - rad, y);
    p.lineTo(-x + rad, y); p.quadraticCurveTo(-x, y, -x, y - rad);
    p.lineTo(-x, -y + rad); p.quadraticCurveTo(-x, -y, -x + rad, -y);
    return p;
  };
  const rim = lensPath(Shape, 0.74, 0.56, 0.2);
  rim.holes.push(lensPath(Path, 0.62, 0.44, 0.15));
  const rimGeo = new ExtrudeGeometry(rim, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 16 });
  const lensGeo = new ShapeGeometry(lensPath(Shape, 0.63, 0.45, 0.15), 16);
  const lensMat = new MeshStandardMaterial({ color: 0xa9e6cf, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.5, side: DoubleSide });
  [-1, 1].forEach(side => {
    add(glasses, rimGeo, M.black, side * 0.43, 0.3, 0.4);
    add(glasses, lensGeo, lensMat, side * 0.43, 0.3, 0.425).castShadow = false;
    add(glasses, box(0.07, 0.09, 0.1, 0.02), M.black, side * 0.82, 0.42, 0.4);
    const arm = add(glasses, box(0.045, 0.07, 0.88, 0.02), M.black, side * 0.83, 0.4, -0.03);
    arm.rotation.x = -0.09;
    const tip = add(glasses, box(0.05, 0.36, 0.075, 0.022), M.black, side * 0.83, 0.2, -0.5);
    tip.rotation.x = 0.28;
  });
  add(glasses, new TorusGeometry(0.075, 0.024, 12, 24, Math.PI), M.black, 0, 0.36, 0.425);
  // area klik: bingkainya tipis, jadi sulit dikenai tanpa ini
  const hit = add(glasses, new RoundedBoxGeometry(1.75, 0.62, 1.05, 1, 0.02), new MeshBasicMaterial({ visible: false }), 0, 0.31, -0.03);
  hit.castShadow = hit.receiveShadow = false;

  /* ---- Interaksi ---- */
  const links = [...document.querySelectorAll('[data-desk]')];
  const BASE_YAW = -0.32, BASE_PITCH = 0.5;
  let yaw = BASE_YAW, pitch = BASE_PITCH, vYaw = 0, active = null, drag = null;
  let px = 0, py = 0, sx = 0, sy = 0, flash = 0;
  let visible = true, raf = 0, last = 0, lastInput = 0;
  const ray = new Raycaster(), ndc = new Vector2();

  const setActive = name => {
    if (active === name) return;
    active = name;
    if (name === 'camera') flash = 1;
    links.forEach(l => l.classList.toggle('is-active', l.dataset.desk === name));
    canvas.style.cursor = name ? 'pointer' : 'grab';
    wake();
  };
  const pick = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObject(world, true).map(h => h.object);
    let o = hits.find(m => m !== hit);
    while (o && !o.userData.name) o = o.parent;
    // area klik lebar kacamata hanya berlaku bila tidak ada benda lain di titik itu
    return o ? o.userData.name : hits.includes(hit) ? 'glasses' : null;
  };

  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    vYaw = 0;
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'mouse') setActive(pick(e));
    drag.name = active || pick(e); // benda tersorot sudah terangkat, jadi jangan dicari ulang saat dilepas
  });
  canvas.addEventListener('pointermove', e => {
    lastInput = performance.now();
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      yaw += dx * 0.008;
      vYaw = motion.matches ? 0 : dx * 0.008;
      if (e.pointerType === 'mouse') pitch = MathUtils.clamp(pitch + dy * 0.005, 0.2, 1.1);
      if (drag.moved > 6) { setActive(null); canvas.style.cursor = 'grabbing'; }
    } else if (e.pointerType === 'mouse') {
      setActive(pick(e));
    }
    wake();
  });
  canvas.addEventListener('pointerup', e => {
    const tap = drag && drag.moved <= 6, name = drag && drag.name;
    drag = null;
    lastInput = performance.now();
    canvas.style.cursor = 'grab';
    if (!tap) return;
    const link = links.find(l => l.dataset.desk === name);
    if (link) link.click();
  });
  canvas.addEventListener('pointercancel', () => { drag = null; setActive(null); });
  canvas.addEventListener('pointerleave', () => { if (!drag) setActive(null); });
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || motion.matches) return;
    px = e.clientX / innerWidth - 0.5;
    py = e.clientY / innerHeight - 0.5;
  }, { passive: true });
  links.forEach(l => {
    const on = () => setActive(l.dataset.desk), off = () => setActive(null);
    l.addEventListener('mouseenter', on);
    l.addEventListener('mouseleave', off);
    l.addEventListener('focus', on);
    l.addEventListener('blur', off);
  });

  /* ---- Render ---- */
  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wake();
  };
  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    const still = motion.matches;
    if (!drag) {
      yaw += vYaw;
      vYaw *= Math.pow(0.04, dt);
      if (!still && now - lastInput > 3500) { // kembali pelan ke sudut awal
        const home = BASE_YAW + Math.round((yaw - BASE_YAW) / (Math.PI * 2)) * Math.PI * 2;
        yaw = MathUtils.damp(yaw, home, 1.2, dt);
        pitch = MathUtils.damp(pitch, BASE_PITCH, 1.2, dt);
      }
    }
    sx = MathUtils.damp(sx, px, 4, dt);
    sy = MathUtils.damp(sy, py, 4, dt);
    world.rotation.y = yaw + sx * 0.3 + (still ? 0 : Math.sin(now / 2600) * 0.05);
    const p = pitch + sy * 0.12, dist = Math.max(13.6, 17.4 / camera.aspect);
    camera.position.set(0, Math.sin(p) * dist, Math.cos(p) * dist);
    camera.lookAt(0, 0.3, 0);

    let moving = false;
    for (const g of Object.values(items)) {
      const u = g.userData, target = u.name === active ? 0.32 : 0;
      if (still) u.lift = target;
      else {
        u.vel += ((target - u.lift) * 130 - u.vel * 13) * dt;
        u.lift += u.vel * dt;
        if (Math.abs(u.vel) > 0.001) moving = true;
      }
      g.position.y = Math.max(0, u.lift);
    }
    flash = still ? 0 : Math.max(0, flash - dt * 2.2);
    flashMat.emissiveIntensity = flash * 6;
    code.update(now, still);
    renderer.render(scene, camera);
    if (!still || moving) wake();
  }
  function wake() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  motion.addEventListener('change', wake);
  canvas.addEventListener('webglcontextlost', () => stage.classList.remove('is-ready'));

  resize();
  stage.appendChild(canvas);
  canvas.style.cursor = 'grab';
  frame(performance.now());
  stage.classList.add('is-ready');
}

/* Layar laptop: kode yang mengetik sendiri */
function makeScreen() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 624;
  const x = c.getContext('2d');
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const W = '#ffffff', B = '#8fa5ff', O = '#ff9a5c', Y = '#f7c948';
  const lines = [
    [['const ', B], ['samuel', W], [' = {', W]],
    [['  kota: ', B], ['"Jayapura"', Y], [',', W]],
    [['  kerja: ', B], ['"Web Developer"', Y], [',', W]],
    [['  mengajar: ', B], ['["Coding"]', Y], [',', W]],
    [['  belajar: ', B], ['"AI Engineering"', Y]],
    [['};', W]],
    [['samuel', W], ['.mulaiProyek', O], ['();', W]]
  ];
  const total = lines.flat().reduce((n, s) => n + s[0].length, 0);
  let shown = '';
  const draw = (n, caret) => {
    x.fillStyle = '#0b1220';
    x.fillRect(0, 0, 1024, 624);
    x.font = '600 47px Consolas, Menlo, "DejaVu Sans Mono", monospace';
    x.textBaseline = 'middle';
    let left = n, cx = 0, cy = 0;
    for (let i = 0; i < lines.length && left > 0; i++) {
      cx = 48; cy = 72 + i * 80;
      for (const [text, color] of lines[i]) {
        const part = text.slice(0, Math.max(0, left));
        x.fillStyle = color;
        x.fillText(part, cx, cy);
        cx += x.measureText(part).width;
        left -= text.length;
      }
    }
    if (caret) { x.fillStyle = O; x.fillRect(cx + 5, cy - 27, 22, 52); }
    texture.needsUpdate = true;
  };
  return {
    texture,
    update(now, still) {
      const t = (now / 1000) % 24; // ketik, tahan, ulang
      const n = still ? total : Math.min(total, 1 + Math.floor(t * 18));
      const caret = !still && (n < total || Math.floor(now / 530) % 2 === 0);
      const key = n + '|' + caret;
      if (key !== shown) { shown = key; draw(n, caret); }
    }
  };
}
