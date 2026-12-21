/* 島嶼大亨 — 3D 場景：島嶼、建築、棋子、特效、骰子、鏡頭、點選 */
(function (IT) {
  'use strict';
  const T = THREE, V = IT.View = {}, D = IT.D, M = IT.Models, Sc = IT.Scn, TS = 2, PI = Math.PI, TSC = 1.2;   // TSC：棋子（人物與車）在場景裡的放大倍率
  const TOP = 0.45;                       // 草地與道路的高度
  let cv, renderer, scene, camera, sun, hemi, sky, sea, waves, map = null, world = null, W = 1, H = 1, now = 0;
  let tiles = [], rims = [], lots = [], occl = [], targets = [], hl = [], parts = [], coins = [], ticks = [], bubbles = [], spirits = [];
  let marker = null, ring = null, propObjs = { rocks: [], nets: [], mines: [], sig: '' };
  const tok = {}, ray = new T.Raycaster(), ndc = new T.Vector2();
  const cam = { x: 0, z: 0, tx: 0, tz: 0, d: 30, td: 30, yaw: 0, tyaw: 0, pitch: 0.92 };
  let zoomPref = 23, snap = false, free = false, followId = -1, demo = false, pick = null, todK = -1, todT = 0.3, turnKey = '', turnT0 = 0, glow = null, todName = '', fw = null;
  let diceScene, diceCam, dice = null;
  const state = () => IT.G && IT.G.S;
  const pcol = (st, o) => D.CHARS[st.players[o].ci].color;
  const stdMat = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: 0.85 }, o));
  const canvasTex = Sc.canvasTex, rr = Sc.rr, glyph = Sc.glyph, col = Sc.col;

  /* ---------- 貼圖 ---------- */
  function tileTex(t) {
    const big = t.kind === 'big' || t.kind === 'ext', key = 'tile' + (t.kind === 'sp' ? t.t : big ? 'big' : 'lot' + t.d);
    return canvasTex(key, 256, 256, (k) => {
      k.fillStyle = '#f4e8cc'; k.fillRect(0, 0, 256, 256); k.lineWidth = 12; k.strokeStyle = '#cdbb90'; k.strokeRect(6, 6, 244, 244);
      if (t.kind === 'sp') { const m = D.TILE[t.t]; k.beginPath(); k.arc(128, 128, 92, 0, PI * 2); k.fillStyle = m.c; k.fill(); k.lineWidth = 10; k.strokeStyle = '#fff'; k.stroke(); if (!IT.Icon.draw(k, t.t, 128, 128, 128, '#fff', m.c)) glyph(k, m.g, 128, 128, 108); }
      else {
        const c = big ? '#f2a71b' : D.DCOLORS[t.d % 12]; rr(k, 32, 32, 192, 192, 28); k.fillStyle = c; k.fill(); rr(k, 56, 56, 144, 144, 16); k.fillStyle = 'rgba(255,255,255,.28)'; k.fill();
        if (big) IT.Icon.draw(k, 'big', 128, 128, 118, '#fff', c);   // 大型用地：一排大樓
        else { k.fillStyle = 'rgba(255,255,255,.75)'; k.beginPath(); k.moveTo(128, 76); k.lineTo(178, 122); k.lineTo(164, 122); k.lineTo(164, 172); k.lineTo(92, 172); k.lineTo(92, 122); k.lineTo(78, 122); k.closePath(); k.fill(); }
      }
    });
  }
  function sealTex(id, g, c) {
    return canvasTex('seal' + id + c, 128, 128, (k) => { k.beginPath(); k.arc(64, 64, 54, 0, PI * 2); k.fillStyle = c; k.fill(); k.lineWidth = 8; k.strokeStyle = '#fff'; k.stroke(); if (!IT.Icon.draw(k, id, 64, 64, 70, '#fff', c)) glyph(k, g, 64, 64, 64); });
  }
  function skyTex() {
    return canvasTex('sky', 16, 256, (k) => { const g = k.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#2f95d6'); g.addColorStop(0.36, '#7fcdee'); g.addColorStop(0.5, '#dff5f6'); g.addColorStop(1, '#dff5f6'); k.fillStyle = g; k.fillRect(0, 0, 16, 256); });
  }
  function waveTex() {
    const t = canvasTex('wave', 256, 256, (k) => { k.strokeStyle = 'rgba(255,255,255,.55)'; k.lineWidth = 3; k.lineCap = 'round'; for (let i = 0; i < 14; i++) { const x = (i * 97) % 220 + 10, y = (i * 53) % 230 + 12; k.beginPath(); k.moveTo(x - 16, y); k.quadraticCurveTo(x, y - 9, x + 16, y); k.stroke(); } });
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(26, 26); return t;
  }
  function sprite(tex, s) { const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthWrite: false })); sp.scale.set(s, s, 1); return sp; }

  /* ---------- 大量重複的物件用 InstancedMesh 一次畫完 ---------- */
  function Batch(geo, mat) { this.geo = geo; this.mat = mat; this.items = []; }
  Batch.prototype.add = function (x, y, z, sx, sy, sz, color, ry, rz) { this.items.push([x, y, z, sx, sy, sz, color, ry || 0, rz || 0]); };
  Batch.prototype.build = function (par, cast) {
    const n = this.items.length; if (!n) return;
    const im = new T.InstancedMesh(this.geo, this.mat, n), o = new T.Object3D(), c = new T.Color();
    this.items.forEach((it, i) => { o.position.set(it[0], it[1], it[2]); o.scale.set(it[3], it[4], it[5]); o.rotation.set(0, it[7], it[8]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(it[6])); });
    im.castShadow = cast; im.receiveShadow = true; par.add(im);
  };
  const uBox = Sc.geo.uBox, uIco = Sc.geo.uIco, uCyl = new T.CylinderGeometry(1, 1, 1, 8), uRock = new T.DodecahedronGeometry(1, 0), uConeF = new T.ConeGeometry(1, 1, 7);
  const whiteMat = stdMat({ color: '#ffffff' }), flatMat = stdMat({ color: '#ffffff', flatShading: true }), waterMat = stdMat({ color: '#ffffff', roughness: 0.18, metalness: 0.1 });
  const coinGeo = new T.CylinderGeometry(0.15, 0.15, 0.045, 12), coinMat = new T.MeshStandardMaterial({ color: '#ffd23a', roughness: 0.3, metalness: 0.5, emissive: '#7a5200', emissiveIntensity: 0.5 });

  /* ---------- 初始化 ---------- */
  V.init = function (canvas) {
    cv = canvas;
    try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { V.failed = true; return; }
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); scene.fog = new T.Fog('#bfe9f0', 130, 380);
    camera = new T.PerspectiveCamera(32, 1, 1, 900);
    sky = new T.Mesh(new T.SphereGeometry(600, 24, 12), new T.MeshBasicMaterial({ map: skyTex(), side: T.BackSide, fog: false, depthWrite: false })); scene.add(sky);
    hemi = new T.HemisphereLight('#ffffff', '#7a9a78', 1.75); scene.add(hemi);
    sun = new T.DirectionalLight('#fff3d6', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun); scene.add(sun.target);
    sea = new T.Mesh(new T.PlaneGeometry(1200, 1200), new T.MeshStandardMaterial({ color: '#2aa2c0', roughness: 0.3, metalness: 0.1 })); sea.rotation.x = -PI / 2; sea.position.y = -0.3; sea.receiveShadow = true; scene.add(sea);
    waves = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshBasicMaterial({ map: waveTex(), transparent: true, opacity: 0.5, depthWrite: false })); waves.rotation.x = -PI / 2; waves.position.y = -0.28; scene.add(waves);
    glow = new T.PointLight('#ffd9a0', 0, 11, 1.4); scene.add(glow);   // 晚上跟著目前玩家的暖光
    marker = new T.Mesh(new T.ConeGeometry(0.28, 0.5, 4), new T.MeshStandardMaterial({ color: '#ffd21f', emissive: '#a86400', emissiveIntensity: 0.6 })); marker.rotation.x = PI; marker.visible = false; scene.add(marker);
    ring = new T.Mesh(new T.RingGeometry(0.62, 0.8, 32), new T.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.85, depthWrite: false })); ring.rotation.x = -PI / 2; ring.visible = false; scene.add(ring);
    diceScene = new T.Scene(); diceScene.add(new T.HemisphereLight('#ffffff', '#9a8a7a', 2.2)); const dl = new T.DirectionalLight('#ffffff', 2); dl.position.set(3, 6, 8); diceScene.add(dl);
    diceCam = new T.PerspectiveCamera(30, 1, 0.1, 60); diceCam.position.set(0, 0, 25);
    resize(); window.addEventListener('resize', resize); input(); requestAnimationFrame(loop);
  };
  function resize() {
    W = cv.clientWidth || window.innerWidth; H = cv.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix(); diceCam.aspect = W / H; diceCam.updateProjectionMatrix();
  }
  const fitDist = () => Math.max(map.cols, map.rows) * TS * (W / H < 1.2 ? 2.1 : 1.3);
  function center() { cam.tx = (map.cols - 1) * TS / 2; cam.tz = (map.rows - 1) * TS / 2; }

  /* ---------- 建立島嶼 ---------- */
  function clearWorld() {
    if (world) scene.remove(world);
    for (const k in tok) { scene.remove(tok[k].g); delete tok[k]; }
    hl.forEach(o => scene.remove(o)); hl = []; parts.forEach(p => scene.remove(p.m)); parts = []; coins.forEach(c => scene.remove(c.m)); coins = [];
    spirits.forEach(s => scene.remove(s.g)); spirits = []; bubbles.forEach(b => b.el.remove()); bubbles = [];
    propObjs = { rocks: [], nets: [], mines: [], sig: '' }; tiles = []; rims = []; lots = []; occl = []; targets = []; ticks = []; pick = null; free = false; followId = -1; fw = null;
  }
  V.setMap = function (m) {
    if (V.failed) { map = m; return; }
    clearWorld();
    map = m; world = new T.Group(); scene.add(world);
    const at = m.at, B = (g, mt) => new Batch(g, mt);
    const ground = B(uBox, whiteMat), water = B(uBox, waterMat), shal = B(uBox, waterMat), trunk = B(uCyl, whiteMat), leaf = B(uIco, flatMat), pine = B(uConeF, flatMat), rock = B(uRock, flatMat), pad = B(uCyl, whiteMat);
    const pineTree = (x, top, z, s) => { trunk.add(x, top + 0.2 * s, z, 0.07 * s, 0.4 * s, 0.07 * s, '#6b4a2e'); [0, 1, 2].forEach(k => pine.add(x, top + (0.55 + k * 0.36) * s, z, (0.42 - k * 0.1) * s, 0.55 * s, (0.42 - k * 0.1) * s, k % 2 ? '#2f7a55' : '#2a6b4c')); };
    const ponds = [];
    m.cells.forEach(q => {
      if (!q.land) return;
      const x = q.x * TS, z = q.y * TS, pond = q.deco === 'water', hill = q.deco === 'hill', sand = q.sand && q.path < 0 && q.lot < 0 && q.site < 0;
      const top = pond ? 0.05 : sand ? 0.3 : TOP + (hill ? 0.8 : q.h); q.top = top;
      const v = q.v, gc = q.path >= 0 ? '#e6d8b6' : pond ? '#cdb98a' : sand ? (v < 0.5 ? '#f3e2b0' : '#eedca4') : hill ? (q.h >= 2 ? '#7f9a6c' : '#74b85a') : q.h ? '#7abf5a' : ['#8fd06c', '#87ca65', '#7fc35f'][Math.floor(v * 3) % 3];
      ground.add(x, (top - 1) / 2, z, TS, top + 1, TS, gc);
      const jx = (v * 7 % 1 - 0.5) * 0.7, jz = (v * 13 % 1 - 0.5) * 0.7, s = 0.8 + v * 0.5;
      if (pond) {
        water.add(x, 0.125, z, TS, 0.15, TS, v < 0.5 ? '#58c2dd' : '#50bbd8'); ponds.push(q);
        if (q.lily) { pad.add(x + jx, 0.21, z + jz, 0.24, 0.02, 0.24, '#5fae57', v * 6); pad.add(x + jx + 0.4, 0.21, z + jz - 0.3, 0.16, 0.02, 0.16, '#6fbf62', v * 3); leaf.add(x + jx + 0.05, 0.27, z + jz, 0.07, 0.06, 0.07, '#ff9ac0'); }
      } else if (hill) {
        if (q.h >= 2) { const mh = 2.3 + q.h * 0.5 + v * 0.9, mr = 1.25 + v * 0.25; pine.add(x + jx * 0.3, top + mh / 2 - 0.05, z + jz * 0.3, mr, mh, mr, v < 0.5 ? '#8d9482' : '#9a9d8c', v * 5); pine.add(x + jx * 0.3, top + mh * 0.82, z + jz * 0.3, mr * 0.37, mh * 0.36, mr * 0.37, '#ffffff', v * 5); rock.add(x + 0.8, top + 0.2, z - 0.75, 0.3, 0.24, 0.28, '#9aa0a6', v * 6); }
        else { pineTree(x + jx, top, z + jz, 0.9 + v * 0.5); if (v > 0.5) pineTree(x - jx, top, z - jz * 0.8, 0.7 + v * 0.3); }
      } else if (q.deco === 'tree') {
        trunk.add(x + jx, top + 0.4 * s, z + jz, 0.1 * s, 0.8 * s, 0.1 * s, '#7a5a3c');
        leaf.add(x + jx, top + 1.15 * s, z + jz, 0.58 * s, 0.52 * s, 0.58 * s, '#3c964c', v * 6);
        leaf.add(x + jx - 0.22 * s, top + 0.85 * s, z + jz + 0.18 * s, 0.4 * s, 0.36 * s, 0.4 * s, '#4aa858', v * 3);
        leaf.add(x + jx + 0.2 * s, top + 1.5 * s, z + jz - 0.1 * s, 0.34 * s, 0.32 * s, 0.34 * s, '#62bd68', v * 9);
      } else if (q.deco === 'pine') pineTree(x + jx, top, z + jz, 0.85 + v * 0.5);
      else if (q.deco === 'palm') {
        trunk.add(x + jx, top + 0.45, z + jz, 0.08, 0.9, 0.08, '#8a6a48', 0, 0.12); trunk.add(x + jx - 0.1, top + 1.25, z + jz, 0.07, 0.8, 0.07, '#8a6a48', 0, 0.02);
        for (let i = 0; i < 6; i++) { const a = i * PI / 3 + v * 3; leaf.add(x + jx - 0.1 + Math.cos(a) * 0.5, top + 1.6, z + jz - Math.sin(a) * 0.5, 0.6, 0.05, 0.17, i % 2 ? '#3fa35a' : '#4db868', a, -0.35); }
        if (v > 0.6) leaf.add(x + jx - 0.05, top + 1.52, z + jz + 0.1, 0.09, 0.09, 0.09, '#8a5a34');
      } else if (q.deco === 'bush') { leaf.add(x + jx - 0.2, top + 0.22, z + jz, 0.36, 0.28, 0.36, '#4aa858', v * 5); leaf.add(x + jx + 0.2, top + 0.26, z + jz + 0.1, 0.4, 0.32, 0.4, '#3c964c', v * 8); }
      else if (q.deco === 'rock') rock.add(x + jx, top + 0.16, z + jz, 0.34, 0.24, 0.3, '#9aa0a6', v * 6);
      else if (q.deco === 'flower') for (let i = 0; i < 6; i++) leaf.add(x + ((v * 97 + i * 37) % 1.4) - 0.7, top + 0.07, z + ((v * 53 + i * 29) % 1.4) - 0.7, 0.07, 0.07, 0.07, ['#ff7aa8', '#ffd84a', '#ffffff'][i % 3]);
    });
    // 島的周圍兩圈淺灘
    const landAt = (i, j) => { const c = at(i, j); return !!c && c.land; };
    for (let j = -3; j < m.rows + 3; j++) for (let i = -3; i < m.cols + 3; i++) {
      if (landAt(i, j)) continue; let d = 9;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (landAt(i + dx, j + dy)) d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dy)));
      if (d === 1) shal.add(i * TS, -0.2, j * TS, TS, 0.16, TS, '#a5e8ee'); else if (d === 2) shal.add(i * TS, -0.25, j * TS, TS, 0.09, TS, '#62cde2');
    }
    ground.build(world, false); water.build(world, false); shal.build(world, false); pad.build(world, false); trunk.build(world, true); leaf.build(world, true); pine.build(world, true); rock.build(world, true);

    const side = stdMat({ color: '#d8c79c' }), slab = new T.BoxGeometry(TS * 0.94, 0.12, TS * 0.94), rimG = new T.BoxGeometry(TS, 0.1, TS), padG = new T.BoxGeometry(TS * 0.92, 0.08, TS * 0.92);
    m.path.forEach(t => {
      const top = stdMat({ map: tileTex(t) }), ms = new T.Mesh(slab, [side, side, top, side, side, side]);
      ms.position.set(t.x * TS, TOP + 0.06, t.y * TS); ms.receiveShadow = true; ms.userData.idx = t.i; world.add(ms); tiles[t.i] = ms; targets.push(ms);
      if (t.i % 3 === 1) { const l = Sc.lamp(); l.position.set(t.x * TS + (t.i % 2 ? 0.98 : -0.98), TOP, t.y * TS + (t.i % 4 < 2 ? 0.98 : -0.98)); world.add(l); }
      if (t.kind === 'sp') {
        if (!t.site) return;
        const pd = new T.Mesh(padG, stdMat({ color: '#e9dfc4' })); pd.position.set(t.site.x * TS, TOP + 0.04, t.site.y * TS); pd.receiveShadow = true; pd.userData.idx = t.i; world.add(pd); targets.push(pd);
        const lm = Sc.landmark(t.t); lm.position.set(t.site.x * TS, TOP + 0.08, t.site.y * TS); lm.rotation.y = Math.atan2(t.x - t.site.x, t.y - t.site.y); world.add(lm);
        occl.push({ g: lm, duck: 1, grow: 1 }); if (lm.userData.tick) ticks.push(lm.userData.tick);
        return;
      }
      const rim = new T.Mesh(rimG, stdMat({ color: '#ffffff' })); rim.position.set(t.x * TS, TOP + 0.045, t.y * TS); rim.visible = false; world.add(rim); rims[t.i] = rim;
      if (t.kind === 'ext') return;   // 大型用地的第二格路：地基和建築都算在主格
      const ar = t.area, sc = ar ? (ar.w === 2 && ar.h === 2 ? 1.9 : 1.12) : 1;   // 大型用地占好幾格：地基放大、建築也放大
      const pd = new T.Mesh(ar ? new T.BoxGeometry(ar.w * TS - 0.16, 0.08, ar.h * TS - 0.16) : padG, stdMat({ color: '#b9dc94' })); pd.position.set(t.lot.x * TS, TOP + 0.04, t.lot.y * TS); pd.receiveShadow = true; pd.userData.idx = t.i; world.add(pd); targets.push(pd);
      if (ar) { const curb = new T.Mesh(new T.BoxGeometry(ar.w * TS - 0.02, 0.07, ar.h * TS - 0.02), stdMat({ color: '#d9a441' })); curb.position.set(t.lot.x * TS, TOP + 0.03, t.lot.y * TS); curb.receiveShadow = true; world.add(curb); }
      const g = new T.Group(); g.position.set(t.lot.x * TS, TOP + 0.08, t.lot.y * TS); g.rotation.y = ar ? Math.atan2(-ar.dx, -ar.dy) : Math.atan2(t.x - t.lot.x, t.y - t.lot.y); g.scale.setScalar(sc); world.add(g);
      lots[t.i] = { pad: pd, g, sc, sig: '', key: -1, duck: 1, grow: 1 }; occl.push(lots[t.i]);
    });
    // 湖上的小船與鴨子
    const lake = ponds.filter(q => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(d => { const c = at(q.x + d[0], q.y + d[1]); return c && c.deco === 'water'; }));
    lake.filter((q, i) => i % 5 === 0).slice(0, 4).forEach((q, n) => {
      const g = new T.Group(), A = Sc.add; g.position.set(q.x * TS, 0.2, q.y * TS); world.add(g);
      if (n % 2 === 0) { A(g, uBox, col('#8a5a34'), 0, 0.08, 0, 0.42, 0.16, 1.0); A(g, uBox, col('#c89a62'), 0, 0.15, 0, 0.34, 0.04, 0.84); A(g, uBox, col('#6b4a2e'), 0, 0.18, 0.1, 0.4, 0.04, 0.12); ticks.push(t => { g.rotation.y = Math.sin(t / 4000 + n) * 0.6; g.position.y = 0.2 + Math.sin(t / 800 + n) * 0.02; }); }
      else {
        const ds = [0, 1, 2].map(k => { const d = new T.Group(); A(d, Sc.geo.uSph, col('#ffffff'), 0, 0.07, 0, 0.11, 0.09, 0.16); A(d, Sc.geo.uSph, col('#ffffff'), 0, 0.2, 0.1, 0.07); A(d, Sc.geo.uCone, col('#f2a23a'), 0, 0.19, 0.2, 0.03, 0.08, 0.03, 0, PI / 2); g.add(d); return d; });
        ticks.push(t => ds.forEach((d, k) => { const a = t / 5000 + k * 0.5 + n; d.position.set(Math.cos(a) * (0.5 - k * 0.1), Math.sin(t / 500 + k) * 0.01, Math.sin(a) * (0.5 - k * 0.1)); d.rotation.y = -a; }));
      }
    });
    center(); cam.x = cam.tx; cam.z = cam.tz; cam.d = cam.td = fitDist(); cam.yaw = cam.tyaw = 0;
    ticks.push(Sc.ambient(world, cam.tx, cam.tz, Math.max(m.cols, m.rows) * TS / 2));
    sun.target.position.set(cam.tx, 0, cam.tz);
    const sc = sun.shadow.camera, r = Math.max(m.cols, m.rows) * TS * 0.78; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
    sea.position.set(cam.tx, -0.3, cam.tz); waves.position.set(cam.tx, -0.28, cam.tz); sky.position.set(cam.tx, 0, cam.tz);
    todK = -1;
  };

  /* ---------- 建築 ---------- */
  function shortPrice(n) { return n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n); }
  function buildLot(t, l, st, o) {
    const g = o.g; while (g.children.length) g.remove(g.children[0]);
    if (l.o < 0) { o.pad.material.color.set(t.area ? '#e6d9ae' : '#b9dc94'); Sc.forSale(g, shortPrice(IT.G.price(t.i)), t.kind === 'big' ? '#d98f1f' : D.DCOLORS[t.d % 12]); return; }
    const own = pcol(st, l.o); o.pad.material.color.set(IT.Art.shade(own, 0.45));
    if (l.lv === 0 || (t.kind === 'big' && !l.fac)) { Sc.claimed(g, own); return; }
    if (t.kind === 'big') { const f = D.FAC[l.fac], h = Sc.facility(g, l.fac, l.lv, own), sp = sprite(sealTex(l.fac, f.g, f.c), 0.7); sp.position.set(0, h + 0.5, 0); g.add(sp); }
    else if (l.shop) Sc.shop(g, own); else Sc.house(g, l.lv, own);
    if (l.boost > 0) [-1, 1].forEach(s => { Sc.add(g, Sc.geo.uCyl, col('#3b2a20'), s * 0.78, 0.55, 0.8, 0.012, 1.1, 0.012); Sc.add(g, Sc.geo.uSph, M.mat('#e8343a', 'glow'), s * 0.78, 1.05, 0.8, 0.14, 0.18, 0.14).castShadow = false; });
  }
  function syncState(st) {
    map.path.forEach(t => {
      if (t.kind === 'sp') return;
      if (t.kind === 'ext') { const l = st.lots[t.of]; rims[t.i].visible = l.o >= 0; if (l.o >= 0) rims[t.i].material.color.set(pcol(st, l.o)); return; }
      const l = st.lots[t.i], o = lots[t.i], sig = l.o + '|' + l.lv + '|' + l.fac + '|' + (l.shop ? 's' : '') + '|' + (l.boost > 0) + '|' + (l.o < 0 ? IT.G.price(t.i) : st.players[l.o].ci);
      if (sig === o.sig) return;
      const key = l.o < 0 ? -1 : l.o * 10 + l.lv;
      if (o.sig && key !== o.key && key >= 0) { o.grow = 0; dust(t.lot.x * TS, TOP + 0.3, t.lot.y * TS, 6, 0.6); }   // 新蓋好的房子彈出來
      o.sig = sig; o.key = key; buildLot(t, l, st, o);
      rims[t.i].visible = l.o >= 0; if (l.o >= 0) rims[t.i].material.color.set(pcol(st, l.o));
    });
    const mn = st.mines || [], sig = st.rocks.join(',') + '/' + st.nets.join(',') + '/' + mn.join(',');
    if (sig !== propObjs.sig) {
      propObjs.rocks.concat(propObjs.nets, propObjs.mines).forEach(o => world.remove(o)); propObjs = { rocks: [], nets: [], mines: [], sig };
      mn.forEach(i => {
        const t = map.path[i], g = new T.Group(), a = new T.Mesh(uCyl, M.mat('#3b4047')), b = new T.Mesh(uCyl, M.mat('#59606b', 'shiny')), led = new T.Mesh(uIco, M.mat('#ff3b30', 'glow'));
        a.scale.set(0.46, 0.14, 0.46); a.position.y = 0.07; a.castShadow = true; b.scale.set(0.24, 0.1, 0.24); b.position.y = 0.18; led.scale.setScalar(0.085); led.position.y = 0.27;
        for (let k = 0; k < 4; k++) { const s = new T.Mesh(uCyl, M.mat('#59606b', 'shiny')); s.scale.set(0.035, 0.12, 0.035); s.position.set(Math.cos(k * PI / 2 + 0.6) * 0.34, 0.16, Math.sin(k * PI / 2 + 0.6) * 0.34); g.add(s); }
        g.add(a, b, led); g.userData.led = led; g.position.set(t.x * TS, TOP + 0.13, t.y * TS); world.add(g); propObjs.mines.push(g);
      });
      st.rocks.forEach(i => { const t = map.path[i], m = new T.Mesh(uRock, flatMat.clone()); m.material.color.set('#8c8f96'); m.position.set(t.x * TS, TOP + 0.5, t.y * TS); m.scale.set(0.6, 0.48, 0.55); m.castShadow = true; world.add(m); propObjs.rocks.push(m); });
      st.nets.forEach(i => { const t = map.path[i], m = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 0.06, 6, 1, true), new T.MeshStandardMaterial({ color: '#6b4e34', wireframe: true })); m.position.set(t.x * TS, TOP + 0.2, t.y * TS); world.add(m); const n = new T.Mesh(new T.CircleGeometry(0.8, 6), new T.MeshBasicMaterial({ color: '#6b4e34', wireframe: true })); n.rotation.x = -PI / 2; n.position.set(t.x * TS, TOP + 0.21, t.y * TS); world.add(n); propObjs.nets.push(m, n); });
    }
    propObjs.mines.forEach(g => g.userData.led.scale.setScalar(Math.sin(now / 170) > 0 ? 0.1 : 0.05));
    // 在路上遊蕩的島靈
    while (spirits.length > st.spirits.length) scene.remove(spirits.pop().g);
    st.spirits.forEach((s, n) => {
      let sp = spirits[n];
      if (!sp || sp.id !== s.id) { if (sp) scene.remove(sp.g); const g = M.makeSpirit(s.id); g.scale.setScalar(1.25); scene.add(g); sp = spirits[n] = { id: s.id, g, x: map.path[s.pos].x * TS, z: map.path[s.pos].y * TS }; }
      const t = map.path[s.pos]; sp.x += (t.x * TS - sp.x) * 0.06; sp.z += (t.y * TS - sp.z) * 0.06;
      sp.g.position.set(sp.x, TOP + 1.25 + Math.sin(now / 400 + n * 2) * 0.16, sp.z); sp.g.rotation.y = Math.sin(now / 1500 + n) * 0.8 + cam.yaw;
      flap(sp.g);
    });
  }
  function flap(g) { const w = g.userData.wings; if (w && w.length) { const f = Math.sin(now / 70) * 0.7; w[0].rotation.z = -f; w[1].rotation.z = f; } }

  /* ---------- 棋子 ---------- */
  function bombMesh() {
    const g = new T.Group(), b = new T.Mesh(new T.SphereGeometry(0.18, 16, 12), M.mat('#26282e', 'shiny')), c = new T.Mesh(uCyl, M.mat('#8a8f99', 'shiny')), f = new T.Mesh(uCyl, M.mat('#c9a36a')), sp = new T.Mesh(uIco, M.mat('#ffb21f', 'glow'));
    c.scale.set(0.06, 0.06, 0.06); c.position.y = 0.19; f.scale.set(0.014, 0.12, 0.014); f.position.set(0.03, 0.27, 0); f.rotation.z = -0.5; sp.position.set(0.062, 0.33, 0); sp.scale.setScalar(0.04);
    g.add(b, c, f, sp); g.userData.sp = sp; return g;
  }
  function ensureTok(pid) {
    if (tok[pid]) return tok[pid];
    const st = state(), p = st.players[pid], g = new T.Group(), body = M.makeChar(D.CHARS[p.ci], 'normal');
    g.add(body); scene.add(g);
    g.scale.setScalar(TSC);
    return tok[pid] = { g, body, veh: null, vtype: 'walk', pet: null, bomb: null, bid: '', x: 0, z: 0, ox: 0, oz: 0, a: null, em: null, yaw: 0, tyaw: 0 };
  }
  V.place = function (pid, idx) { if (V.failed) return; const t = map.path[idx], o = ensureTok(pid); o.x = t.x * TS; o.z = t.y * TS; o.a = null; o.g.position.set(o.x + o.ox, TOP + 0.12, o.z + o.oz); };
  V.removeToken = function (pid) { if (tok[pid]) { scene.remove(tok[pid].g); delete tok[pid]; } };
  V.hopTo = function (pid, idx) {
    const G = IT.G, o = tok[pid], t = map.path[idx];
    if (!o || V.failed || G.speed() >= 99) { V.place(pid, idx); return G.sleep(0); }
    const dur = (o.vtype === 'car' ? 120 : o.vtype === 'scooter' ? 150 : 290) / G.speed();
    return G.guard(new Promise(res => { o.a = { x0: o.x, z0: o.z, x1: t.x * TS, z1: t.y * TS, t0: now, dur, res }; o.tyaw = Math.atan2(t.x * TS - o.x, t.y * TS - o.z); }));
  };
  V.emote = function (pid, mood) {
    const o = tok[pid]; if (!o || V.failed || IT.G.speed() >= 99 || !mood || mood === 'normal') return;
    o.em = { kind: mood, t0: now, dur: mood === 'happy' ? 1100 : 1500 }; M.setMood(o.body, mood);
  };
  function syncTokens(st) {
    st.players.forEach(p => {
      const o = tok[p.id]; if (!o) return;
      if (p.out) { V.removeToken(p.id); return; }
      const vt = p.veh || 'walk';
      if (vt !== o.vtype) {
        if (o.veh) o.g.remove(o.veh); o.veh = null; o.vtype = vt;
        if (vt !== 'walk') { o.veh = M.makeVehicle(vt, D.CHARS[p.ci].color); o.g.add(o.veh); dust(o.x, TOP + 0.4, o.z, 8, 0.6); }
      }
      const bid = p.spirit ? p.spirit.id : '';
      if (bid !== o.bid) { o.bid = bid; if (o.pet) o.g.remove(o.pet); o.pet = null; if (bid) { o.pet = M.makeSpirit(bid); o.pet.scale.setScalar(0.85); o.g.add(o.pet); } }
      if (o.pet) { o.pet.position.set(0.8, 2.0 + Math.sin(now / 350 + p.id) * 0.1, -0.15); o.pet.rotation.y = Math.sin(now / 900) * 0.4; flap(o.pet); }
      if (!!p.bomb !== !!o.bomb) { if (o.bomb) { o.g.remove(o.bomb); o.bomb = null; } else { o.bomb = bombMesh(); o.g.add(o.bomb); } }
      if (o.bomb) { o.bomb.position.set(-0.62, 2.2 + Math.sin(now / 260 + p.id) * 0.08, 0.1); o.bomb.rotation.z = Math.sin(now / 90) * 0.1 * (p.bomb <= 1 ? 2.2 : 1); o.bomb.userData.sp.scale.setScalar(0.03 + Math.random() * 0.03); }
      // 同一格有多人時錯開站位
      let tx = 0, tz = 0;
      if (!o.a) { const same = st.players.filter(q => !q.out && q.pos === p.pos && tok[q.id] && !tok[q.id].a), n = same.length, k = same.indexOf(p); if (n > 1 && k >= 0) { const a = k / n * PI * 2 + PI / 4; tx = Math.cos(a) * 0.62; tz = Math.sin(a) * 0.62; } }
      o.ox += (tx - o.ox) * 0.15; o.oz += (tz - o.oz) * 0.15;
      let y = TOP + 0.12, k = 0, dist = 0, moving = false;
      if (o.a) {
        const a = o.a; k = Math.max(0, Math.min(1, (now - a.t0) / a.dur));
        const nx = a.x0 + (a.x1 - a.x0) * k, nz = a.z0 + (a.z1 - a.z0) * k; dist = Math.hypot(nx - o.x, nz - o.z); o.x = nx; o.z = nz; moving = true;
        if (k >= 1) { o.a = null; if (vt === 'walk') dust(o.x, TOP + 0.16, o.z, 2, 0.25); a.res(); }
      }
      let em = null;
      if (o.em) {
        const ek = (now - o.em.t0) / o.em.dur;
        if (ek >= 1) { o.em = null; M.setMood(o.body, 'normal'); }
        else { em = { kind: o.em.kind, k: ek }; if (em.kind === 'happy' && vt === 'walk') y += Math.abs(Math.sin(ek * PI * 3)) * 0.42 * (1 - ek * 0.5); }
      }
      let dy = o.tyaw - o.yaw; while (dy > PI) dy -= PI * 2; while (dy < -PI) dy += PI * 2; o.yaw += dy * 0.25;
      const steer = Math.max(-0.5, Math.min(0.5, dy * 1.3));
      M.pose(o.body, { mode: moving ? 'run' : 'stand', k, t: now / 1000, seed: p.id * 1.7, veh: o.veh ? o.veh.userData : null, steer, moving, em });
      if (o.veh) M.drive(o.veh, steer, dist / TSC);
      o.g.position.set(o.x + o.ox, y, o.z + o.oz); o.g.rotation.y = o.yaw;
    });
    const c = st.players[st.cur], o = c && tok[c.id];
    marker.visible = ring.visible = !!o && !st.over;
    if (marker.visible) {
      marker.position.set(o.g.position.x, o.g.position.y + (o.vtype === 'car' ? 3.0 : 3.45) + Math.sin(now / 200) * 0.12, o.g.position.z); marker.rotation.y = now / 500;
      ring.position.set(o.g.position.x, TOP + 0.135, o.g.position.z); ring.rotation.z = now / 900; const s = 1 + Math.sin(now / 250) * 0.08 + (o.vtype === 'car' ? 0.5 : o.vtype === 'scooter' ? 0.2 : 0); ring.scale.set(s, s, 1);
    }
  }

  /* ---------- 鏡頭 ---------- */
  V.demo = function (on) { demo = on; if (!on && map) { cam.td = zoomPref; cam.tyaw = 0; } };
  V.follow = function (pid) { followId = pid; free = false; cam.td = zoomPref; };
  V.overview = function () { free = true; center(); cam.td = fitDist(); };
  V.lookAt = function (cx, cy) { free = true; cam.tx = cx * TS; cam.tz = cy * TS; cam.td = Math.min(cam.td, zoomPref * 1.3); };
  V.zoom = function (f) { cam.td = Math.max(9, Math.min(120, cam.td * f)); };
  V.rotate = function (dir) { cam.tyaw += dir * PI / 4; };
  V.snap = function () { snap = true; };
  V.yaw = () => cam.yaw;
  function screenOf(x, y, z) { const v = new T.Vector3(x, y, z).project(camera); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, ok: v.z < 1 }; }

  /* ---------- 特效 ---------- */
  const quiet = () => V.failed || IT.G.speed() >= 99 || !map;
  V.float = function (text, idx, color) {
    if (quiet()) return;
    const t = map.path[idx], s = screenOf(t.x * TS, TOP + 2.6, t.y * TS), el = document.createElement('div');
    el.className = 'floatfx'; el.textContent = text; el.style.left = s.x + 'px'; el.style.top = (s.y - document.querySelectorAll('.floatfx').length * 22) + 'px'; el.style.color = color;
    document.body.appendChild(el); setTimeout(() => el.remove(), 1500);
  };
  function spark(x, y, z, color, vx, vy, vz, life, grav, size) {
    const m = new T.Mesh(uBox, M.mat(color, 'glow')); m.scale.setScalar(size || 0.12); m.position.set(x, y, z); scene.add(m);
    parts.push({ m, vx, vy, vz, life, max: life, g: grav });
  }
  function dust(x, y, z, n, sp) {
    if (quiet()) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, m = new T.Mesh(uIco, col('#f1e6cf', 'flat')); m.scale.setScalar(0.09 + Math.random() * 0.06); m.position.set(x, y, z); scene.add(m); parts.push({ m, vx: Math.cos(a) * 0.035 * (sp * 2), vy: 0.02 + Math.random() * 0.02, vz: Math.sin(a) * 0.035 * (sp * 2), life: 26, max: 26, g: 0.0006, shrink: 1 }); }
  }
  V.burst = function (idx) {
    if (quiet()) return;
    const t = map.path[idx], l = t.lot || t;
    for (let i = 0; i < 18; i++) spark(l.x * TS, TOP + 1, l.y * TS, ['#ffd21f', '#ffffff', '#ff6f4e'][i % 3], (Math.random() - 0.5) * 0.16, 0.12 + Math.random() * 0.14, (Math.random() - 0.5) * 0.16, 40, 0.012);
  };
  /* 爆炸：火花、黑煙、塵土，加一下全畫面閃光 */
  V.boom = function (idx) {
    if (quiet()) return;
    const t = map.path[idx], x = t.x * TS, z = t.y * TS;
    for (let i = 0; i < 40; i++) { const a = Math.random() * PI * 2, s = 0.05 + Math.random() * 0.22; spark(x, TOP + 0.7, z, ['#ff8a1f', '#ffd21f', '#ff4a2e', '#3a3a3a', '#ffffff'][i % 5], Math.cos(a) * s, 0.1 + Math.random() * 0.3, Math.sin(a) * s, 50, 0.012, 0.07 + Math.random() * 0.11); }
    dust(x, TOP + 0.4, z, 16, 1.8);
    const f = document.createElement('div'); f.className = 'boomfx'; document.body.appendChild(f); setTimeout(() => f.remove(), 520);
  };
  /* 金幣：from、to 是玩家編號；to 為 null 表示繳給銀行（往上飛走），from 為 null 表示從天而降 */
  V.coins = function (from, to) {
    if (quiet()) return;
    const a = tok[from], b = tok[to]; if (!a && !b) return;
    const up = new T.Vector3(0, 3.6, 0), pa = a ? a.g.position.clone().add(new T.Vector3(0, 1.3, 0)) : b.g.position.clone().add(up), pb = b ? b.g.position.clone().add(new T.Vector3(0, 1.3, 0)) : a.g.position.clone().add(up);
    const n = a && b ? 8 : 5, sp = IT.G.speed();
    for (let i = 0; i < n; i++) { const m = new T.Mesh(coinGeo, coinMat); m.visible = false; scene.add(m); coins.push({ m, a: pa, b: pb, t0: now + i * 70 / sp, dur: (a && b ? 620 : 480) / sp, arc: a && b ? 1.6 + pa.distanceTo(pb) * 0.12 : 0.2, ox: (Math.random() - 0.5) * 0.5, oz: (Math.random() - 0.5) * 0.5 }); }
  };
  V.fireworks = function (on) { fw = on && !V.failed ? { next: 0 } : null; };
  /* 地圖上、棋子頭頂的對話泡泡 */
  V.say = function (pid, text, mood) {
    if (quiet() || !tok[pid]) return;
    bubbles = bubbles.filter(b => { if (b.pid === pid) { b.el.remove(); return false; } return true; });
    const el = document.createElement('div'); el.className = 'mapbub'; el.textContent = text; document.body.appendChild(el);
    bubbles.push({ el, pid, until: now + 2400 }); V.emote(pid, mood);
  };

  /* ---------- 選格 ---------- */
  V.pickTile = function (okFn) {
    const ok = new Set(), lit = new Set(); map.path.forEach(t => { if (okFn(t.i)) { ok.add(t.i); lit.add(t.i); } });
    map.path.forEach(t => { if (t.kind === 'ext' && ok.has(t.of)) lit.add(t.i); });   // 大型用地兩格一起亮，點哪格都行
    if (!V.failed) {
      V.overview();
      const g = new T.PlaneGeometry(TS, TS), mt = new T.MeshBasicMaterial({ color: '#fff200', transparent: true, opacity: 0.5, depthWrite: false });
      lit.forEach(i => { const t = map.path[i], m = new T.Mesh(g, mt); m.rotation.x = -PI / 2; m.position.set(t.x * TS, TOP + 0.14, t.y * TS); scene.add(m); hl.push(m); });
    }
    return new Promise(res => { pick = { ok, res }; });
  };
  V.pickOptions = () => pick ? Array.from(pick.ok) : [];
  V.resolvePick = function (v) { if (!pick) return; const r = pick.res; pick = null; hl.forEach(o => scene.remove(o)); hl = []; r(v); };
  V.onTile = null;

  function input() {
    let down = null, drag = false;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, tx: cam.tx, tz: cam.tz, yaw: cam.tyaw, rot: e.button === 2 || e.shiftKey }; drag = false; });
    window.addEventListener('pointermove', e => {
      if (!down || demo) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!drag && Math.hypot(dx, dy) > 5) { drag = true; if (!down.rot) free = true; }
      if (!drag) return;
      if (down.rot) { cam.tyaw = cam.yaw = down.yaw - dx * 0.006; return; }
      const wpp = 2 * cam.d * Math.tan(camera.fov * PI / 360) / H, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), fy = dy / Math.sin(cam.pitch);
      cam.tx = cam.x = down.tx - (dx * c + fy * s) * wpp; cam.tz = cam.z = down.tz + (dx * s - fy * c) * wpp;
    });
    window.addEventListener('pointerup', e => { if (down && !drag && e.target === cv && e.button === 0) click(e.clientX, e.clientY); down = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); if (!demo) { V.zoom(e.deltaY < 0 ? 0.88 : 1.13); zoomPref = Math.min(60, cam.td); } }, { passive: false });
    window.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || demo) return; if (e.code === 'KeyQ') V.rotate(-1); else if (e.code === 'KeyE') V.rotate(1); });
  }
  function click(px, py) {
    if (!map || demo || V.failed) return;
    const r = cv.getBoundingClientRect(); ndc.set((px - r.left) / W * 2 - 1, -(py - r.top) / H * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(targets, false)[0]; let idx = hit ? hit.object.userData.idx : -1;
    if (pick && idx >= 0 && !pick.ok.has(idx) && map.path[idx].kind === 'ext') idx = map.path[idx].of;
    if (pick) { if (idx >= 0 && pick.ok.has(idx)) V.resolvePick(idx); }
    else if (idx >= 0 && V.onTile) V.onTile(idx);
  }

  /* ---------- 3D 骰子 ---------- */
  const FACE = [3, 4, 1, 6, 2, 5];   // BoxGeometry 六個面依序是 +x -x +y -y +z -z
  function pipTex(v) {
    return canvasTex('pip' + v, 128, 128, (k) => {
      k.fillStyle = '#fffaf0'; k.fillRect(0, 0, 128, 128); k.lineWidth = 8; k.strokeStyle = '#e3d6bd'; k.strokeRect(4, 4, 120, 120);
      const on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[v];
      on.forEach(i => { k.beginPath(); k.arc(30 + (i % 3) * 34, 30 + Math.floor(i / 3) * 34, v === 1 ? 17 : 12, 0, PI * 2); k.fillStyle = v === 1 ? '#e8343a' : '#3b2a20'; k.fill(); });
    });
  }
  function faceQuat(v) {
    const e = { 2: [0, 0], 5: [0, PI], 3: [0, -PI / 2], 4: [0, PI / 2], 1: [PI / 2, 0], 6: [-PI / 2, 0] }[v];
    const tilt = new T.Quaternion().setFromEuler(new T.Euler(0.2, -0.2, 0));
    return tilt.multiply(new T.Quaternion().setFromEuler(new T.Euler(e[0], e[1], 0)));
  }
  V.rollDice = function (vals) {
    const G = IT.G;
    if (V.failed || G.speed() >= 99) return G.sleep(0);
    if (dice) dice.list.forEach(d => diceScene.remove(d.m));
    const mats = FACE.map(v => new T.MeshStandardMaterial({ map: pipTex(v), roughness: 0.4 })), geo = new T.BoxGeometry(1.7, 1.7, 1.7), n = vals.length;
    const list = vals.map((v, i) => { const m = new T.Mesh(geo, mats); m.position.set((i - (n - 1) / 2) * 2.6, 1.2, 0); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); diceScene.add(m); return { m, v, ax: new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), q0: null, ph: Math.random() * 3 }; });
    return G.guard(new Promise(res => { dice = { list, t0: now, spd: G.speed(), res, done: false }; }));
  };
  function updateDice() {
    if (!dice) return;
    const t = (now - dice.t0) / 1000 * dice.spd;
    dice.list.forEach(d => {
      if (t < 0.75) { d.m.rotateOnAxis(d.ax, 0.42); d.m.position.y = 1.2 + Math.abs(Math.sin(t * 11 + d.ph)) * (1 - t / 0.75) * 1.5; }
      else { if (!d.q0) d.q0 = d.m.quaternion.clone(); const k = Math.min(1, (t - 0.75) / 0.25); d.m.quaternion.slerpQuaternions(d.q0, faceQuat(d.v), k * k * (3 - 2 * k)); d.m.position.y = 1.2; }
    });
    if (t >= 1.15 && !dice.done) { dice.done = true; dice.res(); }
    if (t >= 2.4 && !V.diceHold) { dice.list.forEach(d => diceScene.remove(d.m)); dice = null; }
  }

  /* ---------- 日夜：每個遊戲日走完一輪。u = 0 日出、0.30 正午、0.62 夕陽、0.71 太陽下山換月亮、0.80–0.94 深夜、1 回到日出 ----------
     欄位：u、太陽光、天光、地面反光、天光強度、天空、霧、海、浪花、燈火（0–1） */
  const C = (a) => new T.Color(a), SET = 0.71, MOON = C('#a9c0ff');
  const TOD = [
    [0.00, '#ffb07a', '#ffd9c8', '#8a8696', 1.30, '#ffc4a6', '#f2cdbd', '#3b8fb0', '#ffe6d8', 0.55],
    [0.09, '#ffe6bd', '#ffffff', '#7a9a78', 1.65, '#ffffff', '#bfe9f0', '#2aa2c0', '#ffffff', 0],
    [0.30, '#fff3d6', '#ffffff', '#7a9a78', 1.75, '#ffffff', '#bfe9f0', '#2aa2c0', '#ffffff', 0],
    [0.50, '#ffe9c2', '#fff4e6', '#7a9a78', 1.70, '#fff0e0', '#cfe9e6', '#2a9cbc', '#ffffff', 0],
    [0.62, '#ff9a55', '#ffd0b0', '#7d7888', 1.45, '#ffa884', '#f4c0a4', '#2b7fa8', '#ffd9c0', 0.5],
    [0.71, '#ff7e5a', '#c4b0dc', '#5a5c84', 1.50, '#6a5a9c', '#6f6a98', '#234f86', '#a9a0d0', 0.95],
    [0.80, '#a9c0ff', '#8496e0', '#2e3c62', 0.92, '#141c3c', '#1c2748', '#17325e', '#5a78b8', 1],
    [0.94, '#a9c0ff', '#8496e0', '#2e3c62', 0.92, '#141c3c', '#1c2748', '#17325e', '#5a78b8', 1]
  ].map(r => r.map(v => typeof v === 'string' ? C(v) : v));
  TOD.push(TOD[0].slice()); TOD[TOD.length - 1][0] = 1;
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const NAMES = [[0.06, '🌅 清晨'], [0.24, '☀ 上午'], [0.37, '☀ 中午'], [0.56, '☀ 下午'], [SET, '🌇 黃昏'], [0.97, '🌙 夜晚'], [1.01, '🌅 清晨']];
  V.lampK = 0;
  function applyTod(u) {
    let n = 0; while (n < TOD.length - 2 && u >= TOD[n + 1][0]) n++;
    const a = TOD[n], b = TOD[n + 1], k = (u - a[0]) / (b[0] - a[0]), day = u < SET, lampK = a[9] + (b[9] - a[9]) * k;
    if (day) sun.color.copy(a[1]).lerp(b[1], k); else sun.color.copy(MOON);
    sun.intensity = day ? 2.5 * ss(0, 0.08, u) * (1 - ss(0.6, SET, u)) : 0.95 * ss(SET, 0.8, u) * (1 - ss(0.95, 1, u));
    hemi.color.copy(a[2]).lerp(b[2], k); hemi.groundColor.copy(a[3]).lerp(b[3], k); hemi.intensity = a[4] + (b[4] - a[4]) * k;
    sky.material.color.copy(a[5]).lerp(b[5], k); scene.fog.color.copy(a[6]).lerp(b[6], k); sea.material.color.copy(a[7]).lerp(b[7], k); waves.material.color.copy(a[8]).lerp(b[8], k);
    // 太陽從東邊（畫面右邊）升起、劃過頭頂、從西邊落下，影子的方向和長短跟著變；入夜後換成月亮
    const cx = (map.cols - 1) * TS / 2, cz = (map.rows - 1) * TS / 2;
    if (day) { const an = u / SET * PI; sun.position.set(cx + Math.cos(an) * 62, Math.max(13, Math.sin(an) * 62), cz + 24); }
    else { const m = (u - SET) / (1 - SET); sun.position.set(cx + (0.5 - m) * 56, 54, cz + 20); }
    V.lampK = lampK; Sc.setNight(lampK); M.setNight(lampK);
    let nm = ''; for (let i = 0; i < NAMES.length; i++) if (u < NAMES[i][0]) { nm = NAMES[i][1]; break; }
    if (nm !== todName) { todName = nm; const el = document.getElementById('tod'); if (el) el.textContent = nm; }
  }

  /* ---------- 迴圈 ---------- */
  const backOut = k => { const c = 1.9, x = k - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
  let skipN = 0;
  function loop(ts) { requestAnimationFrame(loop); if (!V.manual) frame(ts); }
  V.step = ts => frame(ts);   // 測試用：不靠瀏覽器畫格，手動推進一格
  function frame(ts) {
    const dt = Math.min(100, ts - now || 16); now = ts; if (!map || V.failed) return;
    const f = dt / 16.7, e1 = snap ? 1 : 1 - Math.pow(0.9, f), e2 = snap ? 1 : 1 - Math.pow(0.88, f);
    const st = state();
    if (st) { syncState(st); syncTokens(st); }
    // 擋在棋子前面的建築先壓低，才看得到人；新蓋的房子彈出來
    const cx = Math.sin(cam.yaw), cz = Math.cos(cam.yaw), ts2 = demo ? [] : Object.keys(tok).map(k => tok[k]);
    occl.forEach(o => {
      let k = 1; const p = o.g.position, b = o.sc || 1;
      for (let n = 0; n < ts2.length; n++) { const dx = p.x - ts2[n].x, dz = p.z - ts2[n].z, d = dx * cx + dz * cz; if (d > 0.8 && d < 4.6 * b && Math.abs(dx * cz - dz * cx) < 1.7 * b) { k = 0.2; break; } }
      o.duck += (k - o.duck) * (snap ? 1 : 0.18);
      if (o.grow < 1) o.grow = Math.min(1, o.grow + dt / 520);
      const s = o.grow < 1 ? backOut(o.grow) : 1; o.g.scale.set(b * (0.55 + 0.45 * s), b * Math.max(0.02, o.duck * s), b * (0.55 + 0.45 * s));
    });
    ticks.forEach(fn => fn(now));
    // 日夜：一天裡每位玩家各占一段時間，輪到的人回合進行中時間也繼續往前走
    if (V.forceTod != null) todT = V.forceTod;
    else if (demo) todT = (0.12 + now / 80000) % 1;
    else if (st && !st.over) {
      const al = st.players.filter(p => !p.out), i = al.findIndex(p => p.id === st.cur), key = st.day + '/' + st.cur;
      if (key !== turnKey) { turnKey = key; turnT0 = now; }
      if (al.length && i >= 0) todT = (i + Math.min(0.9, (now - turnT0) / 24000)) / al.length;
    }
    const td = ((todT - todK) % 1 + 1.5) % 1 - 0.5, nk = todK < 0 || snap ? todT : (todK + td * (1 - Math.pow(0.985, f)) + 1) % 1;   // 繞一圈接回早上時走近的那一邊
    if (todK < 0 || Math.abs(nk - todK) > 0.0002) { todK = nk; applyTod(nk); }
    const go = st && !st.over && !demo ? tok[st.players[st.cur] && st.players[st.cur].id] : null;
    glow.intensity = go ? 9 * V.lampK : 0; if (go) glow.position.set(go.g.position.x, go.g.position.y + 2.6, go.g.position.z + 0.6);
    // 鏡頭
    if (demo) { center(); cam.tyaw += 0.0016 * f; cam.td = fitDist() * 0.82; }
    else if (!free && followId >= 0 && tok[followId]) { cam.tx = tok[followId].x; cam.tz = tok[followId].z; }
    cam.x += (cam.tx - cam.x) * e1; cam.z += (cam.tz - cam.z) * e1; cam.d += (cam.td - cam.d) * e1; cam.yaw += (cam.tyaw - cam.yaw) * e2; snap = false;
    const cp = Math.cos(cam.pitch) * cam.d;
    camera.position.set(cam.x + cp * Math.sin(cam.yaw), Math.sin(cam.pitch) * cam.d, cam.z + cp * Math.cos(cam.yaw)); camera.lookAt(cam.x, 0.6, cam.z);
    sky.position.set(cam.x, 0, cam.z);
    waves.material.map.offset.set(now / 60000, now / 90000);
    hl.forEach(o => { o.material.opacity = 0.35 + Math.sin(now / 160) * 0.2; });
    // 粒子、金幣、煙火
    parts.forEach(p => { p.m.position.x += p.vx * f; p.m.position.y += p.vy * f; p.m.position.z += p.vz * f; p.vy -= p.g * f; p.life -= f; if (p.shrink) p.m.scale.multiplyScalar(Math.max(0.5, 1 - 0.05 * f)); else p.m.rotation.x += 0.2 * f; if (p.life <= 0) scene.remove(p.m); else if (p.life < 10 && !p.shrink) p.m.scale.setScalar(0.012 * p.life); });
    parts = parts.filter(p => p.life > 0);
    coins.forEach(c => {
      const k = (now - c.t0) / c.dur; if (k < 0) return; if (k >= 1) { scene.remove(c.m); c.done = true; return; }
      c.m.visible = true; const e = k * k * (3 - 2 * k), s = 1 - k;
      c.m.position.set(c.a.x + (c.b.x - c.a.x) * e + c.ox * Math.sin(k * PI), c.a.y + (c.b.y - c.a.y) * e + Math.sin(k * PI) * c.arc, c.a.z + (c.b.z - c.a.z) * e + c.oz * Math.sin(k * PI));
      c.m.rotation.set(now / 90, now / 130, 0); c.m.scale.setScalar(0.6 + 0.6 * Math.sin(k * PI) + 0.2 * s);
    });
    coins = coins.filter(c => !c.done);
    if (fw && now > fw.next) {
      fw.next = now + 320 + Math.random() * 520;
      const x = (map.cols - 1) * TS / 2 + (Math.random() - 0.5) * map.cols * TS * 0.8, y = 7 + Math.random() * 6, z = (map.rows - 1) * TS / 2 + (Math.random() - 0.5) * map.rows * TS * 0.8, c = ['#ff5a4e', '#ffd21f', '#6fe0ff', '#b98cff', '#7dff9a', '#ff9ad2'][Math.floor(Math.random() * 6)];
      for (let i = 0; i < 30; i++) { const a = Math.random() * PI * 2, b = Math.acos(Math.random() * 2 - 1), v = 0.11 + Math.random() * 0.05; spark(x, y, z, c, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v, 50 + Math.random() * 14, 0.0028, 0.16); }
    }
    updateDice();
    if (V.manual && (++skipN % 40)) return;   // 測試推進時大多數格不實際繪圖
    renderer.autoClear = true; renderer.render(scene, camera);
    if (dice) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(diceScene, diceCam); }
    // 棋子頭頂的泡泡跟著畫面移動
    bubbles = bubbles.filter(b => {
      const o = tok[b.pid]; if (!o || now > b.until) { b.el.remove(); return false; }
      const s = screenOf(o.g.position.x, o.g.position.y + (o.vtype === 'walk' ? 2.7 : 3.05), o.g.position.z); b.el.style.left = s.x + 'px'; b.el.style.top = s.y + 'px'; b.el.style.display = s.ok ? '' : 'none'; return true;
    });
  }

  /* 開局畫面用的平面縮圖 */
  V.thumb = function (canvas, m) {
    const k = canvas.getContext('2d'), w = canvas.width, h = canvas.height, HW = 40, HH = 20, wx = (x, y) => (x - y) * HW, wy = (x, y) => (x + y) * HH;
    const g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#48bfd0'); g.addColorStop(1, '#1f7fa3'); k.fillStyle = g; k.fillRect(0, 0, w, h);
    const X0 = -m.rows * HW, X1 = m.cols * HW, Y1 = (m.cols + m.rows) * HH, s = Math.min(w / (X1 - X0), h / Y1) * 1.12;
    k.save(); k.translate(w / 2 - (X0 + X1) / 2 * s, (h - Y1 * s) / 2); k.scale(s, s);
    m.cells.filter(q => q.land).sort((a, b) => (a.x + a.y) - (b.x + b.y)).forEach(q => {
      const x = wx(q.x, q.y), y = wy(q.x, q.y); let c;
      if (q.path >= 0) { const t = m.path[q.path]; c = t.kind === 'sp' ? D.TILE[t.t].c : t.kind === 'lot' ? D.DCOLORS[t.d % 12] : '#f2a71b'; }
      else c = q.deco === 'water' ? '#5fc6dc' : q.deco === 'hill' ? (q.h >= 2 ? '#a9ac9c' : '#5fa552') : q.sand ? '#f4e3b3' : '#8ccf6a';
      k.beginPath(); k.moveTo(x, y - HH * 1.03); k.lineTo(x + HW * 1.03, y); k.lineTo(x, y + HH * 1.03); k.lineTo(x - HW * 1.03, y); k.closePath(); k.fillStyle = c; k.fill();
      if (q.path >= 0) { k.lineWidth = 3; k.strokeStyle = '#fff7e6'; k.stroke(); }
    });
    k.restore();
  };
})(window.IT);
