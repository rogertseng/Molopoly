/* 島嶼大亨 — 3D 場景物件：房屋、設施、特殊格子的地標建築、路燈、雲、船、海鷗 */
(function (IT) {
  'use strict';
  const T = THREE, M = IT.Models, PI = Math.PI, Sc = IT.Scn = {};
  const FONT = '"Microsoft JhengHei UI","Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';

  /* ---------- 幾何 ---------- */
  const uBox = new T.BoxGeometry(1, 1, 1), uCyl = new T.CylinderGeometry(1, 1, 1, 14), uCone = new T.ConeGeometry(1, 1, 14), uPyr = new T.ConeGeometry(1, 1, 4);
  const uSph = new T.SphereGeometry(1, 14, 10), uIco = new T.IcosahedronGeometry(1, 1), uDome = new T.SphereGeometry(1, 18, 9, 0, PI * 2, 0, PI / 2);
  const uTor = new T.TorusGeometry(1, 0.35, 8, 16), uOct = new T.OctahedronGeometry(1, 0);
  /* 三角柱（山形屋頂）：底邊 x∈[-.5,.5]、屋脊在 y=1、沿 z 方向延伸 */
  const uPrism = (function () {
    const a = [-.5, 0, .5], b = [.5, 0, .5], c = [0, 1, .5], d = [-.5, 0, -.5], e = [.5, 0, -.5], f = [0, 1, -.5];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([].concat(a, b, c, e, d, f, a, c, f, a, f, d, b, e, f, b, f, c, a, d, e, a, e, b), 3));
    g.computeVertexNormals(); return g;
  })();
  Sc.geo = { uBox, uCyl, uCone, uPyr, uSph, uIco, uDome, uPrism };

  /* ---------- 貼圖 ---------- */
  const texCache = {};
  function canvasTex(key, w, h, draw) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return texCache[key] = t;
  }
  function rr(k, x, y, w, h, r) { k.beginPath(); k.moveTo(x + r, y); k.arcTo(x + w, y, x + w, y + h, r); k.arcTo(x + w, y + h, x, y + h, r); k.arcTo(x, y + h, x, y, r); k.arcTo(x, y, x + w, y, r); k.closePath(); }
  function glyph(k, g, x, y, size, col) { k.font = '900 ' + size + 'px ' + FONT; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = col || '#fff'; k.fillText(g, x, y + size * 0.04); }
  Sc.canvasTex = canvasTex; Sc.rr = rr; Sc.glyph = glyph;
  function signTex(text, col) {
    return canvasTex('sign' + text + col, 128, 64, (k) => { k.fillStyle = col; k.fillRect(0, 0, 128, 64); k.lineWidth = 6; k.strokeStyle = '#3b2a20'; k.strokeRect(3, 3, 122, 58); glyph(k, text, 64, 32, text.length > 2 ? 30 : 36); });
  }
  const WX = [14, 52, 90];
  function wallTex(wall, win) {
    return canvasTex('wall' + wall + win, 128, 64, (k) => {
      k.fillStyle = wall; k.fillRect(0, 0, 128, 64); k.fillStyle = 'rgba(0,0,0,.12)'; k.fillRect(0, 58, 128, 6);
      WX.forEach(x => { k.fillStyle = win; rr(k, x, 14, 24, 32, 3); k.fill(); k.fillStyle = 'rgba(255,255,255,.35)'; k.fillRect(x + 3, 17, 18, 8); });
    });
  }
  function glowTex() {   // 夜裡窗戶發亮的位置（有幾扇是暗的）
    return canvasTex('winglow', 128, 64, (k) => { k.fillStyle = '#000'; k.fillRect(0, 0, 128, 64); k.fillStyle = '#fff'; WX.forEach(x => { rr(k, x, 14, 24, 32, 3); k.fill(); }); });
  }
  function brickTex() {
    return canvasTex('brick', 64, 64, (k) => {
      k.fillStyle = '#c9785a'; k.fillRect(0, 0, 64, 64); k.strokeStyle = '#e8c9b4'; k.lineWidth = 2;
      for (let r = 0; r < 4; r++) { k.beginPath(); k.moveTo(0, r * 16 + 1); k.lineTo(64, r * 16 + 1); k.stroke(); for (let c = 0; c < 3; c++) { const x = c * 32 + (r % 2 ? 16 : 0); k.beginPath(); k.moveTo(x, r * 16); k.lineTo(x, r * 16 + 16); k.stroke(); } }
    });
  }
  function plankTex(base) {
    return canvasTex('plank' + base, 64, 64, (k) => {
      k.fillStyle = base; k.fillRect(0, 0, 64, 64); k.strokeStyle = 'rgba(70,40,15,.35)'; k.lineWidth = 2;
      for (let r = 0; r < 4; r++) { k.beginPath(); k.moveTo(0, r * 16 + 1); k.lineTo(64, r * 16 + 1); k.stroke(); }
      k.fillStyle = 'rgba(70,40,15,.25)'; [[10, 8], [44, 24], [22, 40], [52, 56]].forEach(p => k.fillRect(p[0], p[1], 3, 3));
    });
  }
  function wheelTex() {
    return canvasTex('wheel', 128, 128, (k) => {
      const cs = ['#e8483a', '#f5c542', '#3d9bd9', '#7fc04a', '#b84fae', '#ff8a5c', '#2fb5a8', '#ffffff'];
      cs.forEach((c, i) => { k.beginPath(); k.moveTo(64, 64); k.arc(64, 64, 62, i * PI / 4, (i + 1) * PI / 4); k.closePath(); k.fillStyle = c; k.fill(); });
      k.beginPath(); k.arc(64, 64, 62, 0, PI * 2); k.lineWidth = 5; k.strokeStyle = '#3b2a20'; k.stroke();
      k.beginPath(); k.arc(64, 64, 12, 0, PI * 2); k.fillStyle = '#3b2a20'; k.fill();
    });
  }

  /* ---------- 材質 ---------- */
  const mc = {}, night = [];
  function col(c, kind) {
    const k = c + (kind || ''); if (mc[k]) return mc[k];
    const m = new T.MeshStandardMaterial({ color: c, roughness: kind === 'shiny' ? 0.3 : 0.85, metalness: kind === 'shiny' ? 0.3 : 0, flatShading: kind === 'flat' });
    if (kind === 'glow') { m.emissive = new T.Color(c); m.emissiveIntensity = 0.8; }
    if (kind === 'glass') { m.transparent = true; m.opacity = 0.5; m.roughness = 0.1; }
    return mc[k] = m;
  }
  /* 晚上會亮的材質：day 是白天的亮度，nightV 是入夜後的亮度 */
  function lit(c, glowC, day, nightV) {
    const k = 'lit' + c + glowC + day + nightV; if (mc[k]) return mc[k];
    const m = new T.MeshStandardMaterial({ color: c, roughness: 0.4, emissive: new T.Color(glowC || '#ffcf70'), emissiveIntensity: day || 0 });
    m.userData = { day: day || 0, night: nightV == null ? 1.2 : nightV }; night.push(m); return mc[k] = m;
  }
  const glassM = () => lit('#8fc0e8', '#ffd98a', 0, 1.1);
  function wall(wallC, winC, floors) {
    const k = 'wall' + wallC + winC + floors; if (mc[k]) return mc[k];
    const t = wallTex(wallC, winC).clone(), e = glowTex().clone();
    [t, e].forEach(x => { x.wrapT = T.RepeatWrapping; x.repeat.set(1, floors); x.needsUpdate = true; });
    const m = new T.MeshStandardMaterial({ map: t, roughness: 0.85, emissive: new T.Color('#ffcf70'), emissiveMap: e, emissiveIntensity: 0 });
    m.userData = { day: 0, night: 1.0 }; night.push(m); return mc[k] = m;
  }
  function texMat(key, tex, rx, ry) {
    const k = 'tm' + key + rx + ry; if (mc[k]) return mc[k];
    const t = tex.clone(); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.needsUpdate = true;
    return mc[k] = new T.MeshStandardMaterial({ map: t, roughness: 0.9 });
  }
  const brick = () => texMat('brick', brickTex(), 3, 3), plank = c => texMat('plank' + c, plankTex(c), 1, 2);
  Sc.col = col;
  /* 燈光暈：加亮混色的圓形漸層，白天完全看不到，晚上跟著燈一起亮起來 */
  const glowDot = () => canvasTex('glowdot', 128, 128, (k) => { const g = k.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.5)'); g.addColorStop(0.65, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(0, 0, 128, 128); });
  let poolMat = null, haloMat = null; const poolGeo = new T.CircleGeometry(1, 24);
  const poolM = () => poolMat || (poolMat = new T.MeshBasicMaterial({ map: glowDot(), color: '#ffc878', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, visible: false }));
  const haloM = () => haloMat || (haloMat = new T.SpriteMaterial({ map: glowDot(), color: '#ffd890', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, visible: false }));
  Sc.glowDot = glowDot;
  Sc.setNight = function (k) {
    night.forEach(m => { m.emissiveIntensity = m.userData.day + (m.userData.night - m.userData.day) * k; });
    if (poolMat) { poolMat.opacity = 0.46 * k; poolMat.visible = k > 0.02; }
    if (haloMat) { haloMat.opacity = 0.75 * k; haloMat.visible = k > 0.02; }
  };

  /* ---------- 組裝工具 ---------- */
  function add(g, geo, mat, x, y, z, sx, sy, sz, ry, rx, rz) {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z);
    m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    if (ry || rx || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.castShadow = Math.max(m.scale.x, m.scale.y, m.scale.z) >= 0.3; m.receiveShadow = true; g.add(m); return m;
  }
  function wallBox(g, wallC, winC, floors, x, y, z, sx, sy, sz) {
    const s = wall(wallC, winC, floors), t = col(wallC); return add(g, uBox, [s, s, t, t, s, s], x, y, z, sx, sy, sz);
  }
  function board(g, text, c, x, y, z, w, h, ry) {
    const s = new T.MeshStandardMaterial({ map: signTex(text, c), roughness: 0.8 }), e = col('#7a5a3c');
    return add(g, uBox, [e, e, e, e, s, s], x, y, z, w, h, 0.06, ry);
  }
  const win = (g, x, y, z, w, h, ry) => add(g, uBox, glassM(), x, y, z, w, h, 0.03, ry);
  function awning(g, c, y, z, w, n) { for (let k = 0; k < n; k++) add(g, uBox, col(k % 2 ? '#ffffff' : c), (k - (n - 1) / 2) * w / n, y, z, w / n, 0.05, 0.36, 0, 0.4); }
  Sc.add = add; Sc.board = board;

  /* ---------- 土地上的標示 ---------- */
  Sc.forSale = function (g, text, c) {
    add(g, uCyl, col('#7a5a3c'), 0, 0.4, 0, 0.05, 0.8, 0.05);
    board(g, text, c, 0, 0.95, 0, 1.0, 0.5);
    [[-0.55, 0.5], [0.5, -0.45], [0.6, 0.55]].forEach(p => add(g, uIco, col('#7cc05c', 'flat'), p[0], 0.06, p[1], 0.12, 0.08, 0.12));
  };
  Sc.claimed = function (g, own) {
    add(g, uCyl, col('#7a5a3c'), 0, 0.7, 0, 0.04, 1.4, 0.04); add(g, uSph, col('#f5c542', 'shiny'), 0, 1.43, 0, 0.07);
    add(g, uBox, col(own), 0.32, 1.15, 0, 0.6, 0.38, 0.04);
    const post = col('#fff7e6');
    [-0.8, 0.8].forEach(x => [-0.8, 0.8].forEach(z => add(g, uBox, post, x, 0.16, z, 0.08, 0.32, 0.08)));
    [-0.8, 0.8].forEach(v => { add(g, uBox, post, v, 0.2, 0, 0.04, 0.05, 1.6); if (v < 0) add(g, uBox, post, 0, 0.2, v, 1.6, 0.05, 0.04); });
  };

  /* ---------- 一般土地：五個等級的房屋。回傳屋頂高度 ---------- */
  Sc.house = function (g, lv, own) {
    const O = col(own), wood = col('#6b4a2e');
    if (lv === 1) {                       // 木屋
      add(g, uBox, plank('#c89a62'), 0, 0.3, 0, 1.0, 0.6, 0.9);
      add(g, uPrism, O, 0, 0.6, 0, 1.28, 0.5, 1.1);
      add(g, uBox, wood, 0, 0.2, 0.455, 0.22, 0.4, 0.03);
      win(g, -0.3, 0.36, 0.455, 0.18, 0.18); win(g, 0.3, 0.36, 0.455, 0.18, 0.18);
      add(g, uBox, col('#8a8f96'), 0.3, 0.95, -0.22, 0.14, 0.4, 0.14);
      [[0, 0.07], [0.13, 0.07], [0.065, 0.18]].forEach(p => add(g, uCyl, col('#a9793f'), -0.68, p[1], 0.15 + p[0], 0.06, 0.45, 0.06, 0, 0, PI / 2));
      return 1.15;
    }
    if (lv === 2) {                       // 磚房
      add(g, uBox, brick(), 0, 0.5, 0, 1.15, 1.0, 1.0);
      add(g, uBox, col('#fff7e6'), 0, 0.52, 0, 1.18, 0.05, 1.03);
      add(g, uPrism, O, 0, 1.0, 0, 1.42, 0.55, 1.18);
      add(g, uBox, col('#9c5a44'), 0.34, 1.32, -0.22, 0.17, 0.5, 0.17); add(g, uBox, col('#6b4a2e'), 0.34, 1.58, -0.22, 0.21, 0.05, 0.21);
      add(g, uBox, wood, 0, 0.22, 0.505, 0.24, 0.44, 0.03);
      [-0.37, 0.37].forEach(x => { win(g, x, 0.3, 0.505, 0.2, 0.2); add(g, uBox, col('#e0607a'), x, 0.17, 0.53, 0.24, 0.05, 0.06); });
      [-0.37, 0, 0.37].forEach(x => win(g, x, 0.78, 0.505, 0.2, 0.22));
      [-1, 1].forEach(s => win(g, s * 0.58, 0.72, 0, 0.3, 0.24, PI / 2));
      return 1.6;
    }
    if (lv === 3) {                       // 樓房：一樓店面、樓上住家
      add(g, uBox, col('#efe6d2'), 0, 0.25, 0, 1.35, 0.5, 1.25);
      add(g, uBox, glassM(), 0, 0.25, 0.63, 1.1, 0.34, 0.03);
      awning(g, own, 0.52, 0.76, 1.35, 5);
      wallBox(g, '#f8eedb', '#6b8fb8', 2, 0, 1.02, 0, 1.3, 1.04, 1.2);
      add(g, uBox, O, 0, 1.59, 0, 1.4, 0.1, 1.3);
      add(g, uCyl, col('#9fb4c8'), 0.35, 1.82, -0.3, 0.16, 0.28, 0.16); add(g, uCone, col('#7f94a8'), 0.35, 2.02, -0.3, 0.18, 0.12, 0.18);
      add(g, uBox, O, 0.71, 1.1, 0.3, 0.08, 0.8, 0.3); add(g, uBox, col('#fff7e6'), 0.755, 1.1, 0.3, 0.02, 0.6, 0.18);
      add(g, uBox, col('#c9ced6'), -0.35, 1.7, 0.2, 0.3, 0.14, 0.24);
      return 2.1;
    }
    if (lv === 4) {                       // 大廈
      add(g, uBox, col('#e6dcc8'), 0, 0.25, 0, 1.45, 0.5, 1.4);
      add(g, uBox, glassM(), 0, 0.26, 0.705, 1.0, 0.36, 0.03);
      add(g, uBox, O, 0, 0.52, 0.78, 0.9, 0.06, 0.34);
      wallBox(g, '#f1ede4', '#5f86b5', 5, 0, 1.8, 0, 1.25, 2.6, 1.2);
      [-1, 1].forEach(s => add(g, uBox, O, s * 0.63, 1.8, 0.6, 0.07, 2.6, 0.05));
      add(g, uBox, O, 0, 3.16, 0, 1.36, 0.12, 1.3);
      add(g, uBox, col('#c9ced6'), 0.2, 3.38, -0.15, 0.5, 0.32, 0.5);
      add(g, uCyl, col('#8a8f96'), -0.35, 3.6, 0.25, 0.02, 0.8, 0.02); add(g, uSph, lit('#e8483a', '#ff4030', 0.5, 1.6), -0.35, 4.02, 0.25, 0.05);
      return 3.5;
    }
    // 地標：玻璃帷幕高塔
    add(g, uBox, col('#d9d2c2'), 0, 0.22, 0, 1.5, 0.44, 1.45);
    add(g, uBox, glassM(), 0, 0.24, 0.73, 0.9, 0.3, 0.03);
    wallBox(g, '#a9d4ea', '#2f6f9f', 8, 0, 1.94, 0, 1.15, 3.0, 1.15);
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => add(g, uBox, O, sx * 0.575, 1.94, sz * 0.575, 0.1, 3.0, 0.1)));
    wallBox(g, '#a9d4ea', '#2f6f9f', 2, 0, 3.84, 0, 0.85, 0.8, 0.85);
    add(g, uBox, O, 0, 3.47, 0, 1.25, 0.08, 1.25); add(g, uBox, O, 0, 4.28, 0, 0.96, 0.08, 0.96);
    add(g, uPyr, O, 0, 4.62, 0, 0.62, 0.6, 0.62, PI / 4);
    add(g, uCyl, col('#f5c542', 'shiny'), 0, 5.3, 0, 0.025, 0.9, 0.025); add(g, uSph, lit('#ffe58a', '#ffd040', 0.9, 2), 0, 5.78, 0, 0.08);
    return 4.9;
  };

  /* ---------- 連鎖店：平頂店面、整面櫥窗、屋頂有持有人顏色的立體招牌，和住宅一眼就分得出來 ---------- */
  Sc.shop = function (g, own) {
    const O = col(own), cream = col('#fff7e6');
    add(g, uBox, cream, 0, 0.4, -0.05, 1.5, 0.8, 1.2);
    add(g, uBox, glassM(), -0.16, 0.38, 0.56, 0.86, 0.5, 0.03); add(g, uBox, col('#5a3a2a'), 0.5, 0.3, 0.56, 0.26, 0.58, 0.03); add(g, uBox, glassM(), 0.5, 0.36, 0.575, 0.16, 0.3, 0.02);
    awning(g, own, 0.74, 0.74, 1.5, 6);
    add(g, uBox, O, 0, 0.98, -0.05, 1.58, 0.34, 1.28); add(g, uBox, O, 0, 1.17, -0.05, 1.62, 0.05, 1.32); add(g, uBox, cream, 0, 1.2, -0.05, 1.3, 0.03, 1.0);
    board(g, '連鎖店', own, 0, 0.98, 0.61, 1.1, 0.28);
    add(g, uCyl, col('#8a8f96'), 0, 1.36, -0.15, 0.035, 0.36, 0.035);
    add(g, uBox, O, 0, 1.76, -0.15, 0.5, 0.5, 0.5, 0.6); add(g, uBox, cream, 0, 1.76, -0.15, 0.52, 0.16, 0.52, 0.6);
    add(g, uSph, lit('#fff3c0', '#ffd070', 0.2, 2.2), 0, 2.08, -0.15, 0.07);
    [-0.62, 0.62].forEach(x => { add(g, uCyl, col('#c9803f'), x, 0.09, 0.72, 0.09, 0.18, 0.09); add(g, uIco, col('#3fa35a', 'flat'), x, 0.3, 0.72, 0.15); });
    return 2.2;
  };

  /* ---------- 大型用地的設施。回傳屋頂高度 ---------- */
  Sc.facility = function (g, fac, lv, own) {
    const O = col(own); let h;
    if (fac === 'hotel') {
      const n = lv + 1; h = n * 0.5;
      wallBox(g, '#fde4dc', '#b5607a', n, 0, h / 2, -0.05, 1.5, h, 1.2);
      add(g, uBox, O, 0, h + 0.06, -0.05, 1.62, 0.12, 1.32);
      add(g, uBox, O, 0, 0.56, 0.72, 0.95, 0.07, 0.36); [-0.4, 0.4].forEach(x => add(g, uCyl, col('#fff7e6'), x, 0.27, 0.84, 0.035, 0.54, 0.035));
      add(g, uBox, col('#5a3a3a'), 0, 0.24, 0.555, 0.5, 0.46, 0.03);
      [-0.72, 0.72].forEach(x => { add(g, uCyl, col('#c9803f'), x, 0.1, 0.78, 0.1, 0.2, 0.1); add(g, uIco, col('#3fa35a', 'flat'), x, 0.34, 0.78, 0.17); });
      board(g, '旅館', own, 0, h + 0.36, 0.56, 0.9, 0.4);
      if (lv >= 3) { add(g, uBox, col('#fff7e6'), -0.3, h + 0.15, -0.2, 0.7, 0.08, 0.5); add(g, uBox, col('#4cc0e8', 'shiny'), -0.3, h + 0.2, -0.2, 0.6, 0.02, 0.4); }
      return h + 0.7;
    }
    if (fac === 'mall') {
      h = 0.6 + 0.24 * lv;
      add(g, uBox, col('#fff1c4'), 0, h / 2, -0.05, 1.65, h, 1.4);
      add(g, uBox, glassM(), 0, h * 0.42, 0.655, 1.35, h * 0.6, 0.03);
      awning(g, own, h * 0.82, 0.8, 1.65, 7);
      add(g, uBox, O, 0, h + 0.06, -0.05, 1.76, 0.12, 1.52);
      add(g, uBox, O, 0, h + 0.5, -0.1, 0.5, 0.5, 0.5, 0.6); add(g, uBox, col('#fff7e6'), 0, h + 0.5, -0.1, 0.52, 0.16, 0.52, 0.6);
      add(g, uCyl, col('#8a8f96'), 0, h + 0.18, -0.1, 0.04, 0.2, 0.04);
      [-0.55, 0.55].forEach(x => add(g, uBox, col('#3d6fb0'), x, 0.12, 0.92, 0.3, 0.18, 0.14));
      return h + 0.8;
    }
    if (fac === 'park') {                    // 公園：噴水池、樹、長椅，等級越高越熱鬧
      const stone = col('#e9dfc4'), grey = col('#d8d1c0'), tr = col('#7a5a3c'), lf = [col('#3c964c', 'flat'), col('#4aa858', 'flat'), col('#62bd68', 'flat')];
      add(g, uCyl, stone, 0, 0.03, 0, 0.64, 0.06, 0.64); add(g, uBox, stone, 0, 0.03, 0.66, 0.36, 0.06, 0.62);
      add(g, uCyl, grey, 0, 0.12, 0, 0.36, 0.2, 0.36); add(g, uCyl, lit('#58c2dd', '#9fe8ff', 0.05, 0.9), 0, 0.2, 0, 0.3, 0.06, 0.3);
      add(g, uCyl, grey, 0, 0.34, 0, 0.05, 0.36, 0.05); add(g, uSph, col('#bfeaf5', 'shiny'), 0, 0.56, 0, 0.11, 0.07, 0.11);
      [-1, 1].forEach(s => add(g, uBox, O, s * 0.42, 0.07, 0.72, 0.3, 0.12, 0.26));                       // 入口兩側的花圃（持有人的顏色）
      [[-0.7, -0.66, 1], [0.7, -0.66, 0.9], [-0.74, 0.08, 0.8], [0.74, 0.1, 0.85], [0, -0.8, 0.95], [-0.36, -0.78, 0.7], [0.38, -0.8, 0.75], [0.78, 0.62, 0.7]].slice(0, 2 + lv * 2 - (lv > 3 ? 2 : 0)).forEach((p, k) => {
        add(g, uCyl, tr, p[0], 0.25 * p[2], p[1], 0.05 * p[2], 0.5 * p[2], 0.05 * p[2]); add(g, uIco, lf[k % 3], p[0], 0.72 * p[2], p[1], 0.3 * p[2], 0.28 * p[2], 0.3 * p[2]); add(g, uIco, lf[(k + 1) % 3], p[0] + 0.1, 0.96 * p[2], p[1] - 0.05, 0.2 * p[2]);
      });
      if (lv >= 2) [-1, 1].forEach(s => { add(g, uBox, col('#a9793f'), s * 0.5, 0.16, 0.34, 0.1, 0.04, 0.4); add(g, uBox, col('#a9793f'), s * 0.56, 0.26, 0.34, 0.03, 0.2, 0.4); add(g, uBox, col('#6b4a2e'), s * 0.5, 0.08, 0.34, 0.06, 0.16, 0.3); });
      if (lv >= 3) { [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(p => add(g, uCyl, col('#fff7e6'), -0.62 + p[0], 0.33, 0.6 + p[1], 0.03, 0.66, 0.03)); add(g, uPyr, O, -0.62, 0.82, 0.6, 0.42, 0.34, 0.42, PI / 4); add(g, uCyl, stone, -0.62, 0.03, 0.6, 0.3, 0.06, 0.3); }
      if (lv >= 4) { add(g, uCyl, col('#f5c542', 'shiny'), 0, 0.72, 0, 0.03, 0.3, 0.03); add(g, uSph, col('#f5c542', 'shiny'), 0, 0.92, 0, 0.09); [-1, 1].forEach(s => { add(g, uCyl, col('#3b4a5a'), s * 0.2, 0.3, 0.98, 0.02, 0.6, 0.02); add(g, uSph, lit('#fff3c0', '#ffd070', 0.15, 2.2), s * 0.2, 0.63, 0.98, 0.06); }); }
      return lv >= 3 ? 1.5 : 1.3;
    }
    if (fac === 'gas') {                     // 加油站：頂棚、加油機、後面的小店，等級越高機台越多、店越大
      const ch = 0.95, sh = 0.5 + 0.12 * lv, n = lv + 1, cream = col('#fff7e6');
      add(g, uBox, col('#9aa0a6'), 0, 0.025, 0.12, 1.72, 0.05, 1.56);
      [-0.62, 0.62].forEach(x => [0.02, 0.62].forEach(z => add(g, uCyl, cream, x, ch / 2, z, 0.045, ch, 0.045)));
      add(g, uBox, O, 0, ch + 0.08, 0.32, 1.62, 0.16, 1.0); add(g, uBox, cream, 0, ch + 0.08, 0.83, 1.3, 0.08, 0.02);
      add(g, uBox, lit('#fff3c0', '#ffe9a0', 0, 1.7), 0, ch - 0.015, 0.32, 1.1, 0.02, 0.5);
      for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 1.0 / Math.max(1, n - 1) * (n > 1 ? 1 : 0); add(g, uBox, col('#c9ced6'), x, 0.05, 0.32, 0.26, 0.06, 0.34); add(g, uBox, col('#e8483a', 'shiny'), x, 0.25, 0.32, 0.15, 0.36, 0.11); add(g, uBox, col('#22303a'), x, 0.33, 0.378, 0.1, 0.09, 0.01); add(g, uBox, cream, x, 0.45, 0.32, 0.17, 0.04, 0.13); }
      add(g, uBox, col('#f4f0e6'), 0, sh / 2, -0.52, 1.34, sh, 0.5); add(g, uBox, glassM(), 0, sh * 0.42, -0.265, 1.05, sh * 0.5, 0.03); add(g, uBox, O, 0, sh + 0.04, -0.52, 1.4, 0.08, 0.56);
      add(g, uCyl, col('#8a8f96'), 0.8, 0.8, 0.84, 0.035, 1.6, 0.035); board(g, '加油', own, 0.8, 1.48, 0.84, 0.56, 0.36);
      if (lv >= 3) { add(g, uCyl, col('#e8eaee', 'shiny'), -0.82, 0.22, 0.2, 0.16, 0.6, 0.16, 0, PI / 2); [-0.18, 0.18].forEach(z => add(g, uBox, col('#8a8f96'), -0.82, 0.05, 0.2 + z, 0.2, 0.1, 0.06)); }
      return Math.max(ch + 0.16, sh) + 0.75;
    }
    h = 0.55 + 0.26 * lv;                    // 研究所
    add(g, uCyl, col('#e4f4f1'), 0, h / 2, 0, 0.72, h, 0.72);
    add(g, uCyl, lit('#5aa39a', '#9ff0e0', 0.1, 1.3), 0, h * 0.62, 0, 0.735, 0.16, 0.735);
    add(g, uDome, O, 0, h, 0, 0.7, 0.62, 0.7);
    add(g, uBox, col('#fff7e6'), 0, h + 0.42, 0.3, 0.16, 0.5, 0.4, 0, -0.5);
    add(g, uCyl, col('#d5d9df'), 0.5, h + 0.45, -0.4, 0.02, 0.9, 0.02); add(g, uDome, col('#ffffff'), 0.5, h + 0.9, -0.4, 0.2, 0.1, 0.2, 0, 2.4);
    add(g, uBox, col('#3b5a5a'), 0, 0.22, 0.72, 0.3, 0.44, 0.04);
    return h + 0.7;
  };

  /* ---------- 特殊格子旁邊的地標：正面朝 +z（面向道路） ---------- */
  Sc.landmark = function (type) {
    const g = new T.Group(), ticks = [];
    const A = (geo, mat, x, y, z, sx, sy, sz, ry, rx, rz) => add(g, geo, mat, x, y, z, sx, sy, sz, ry, rx, rz);
    const gold = col('#f5c542', 'shiny'), stone = col('#d8d1c0'), grey = col('#8a8f96'), wood = col('#8a5a34');
    const own = c => new T.MeshStandardMaterial({ color: c, emissive: new T.Color(c), emissiveIntensity: 0.8, roughness: 0.5 });
    switch (type) {
      case 'S': {   // 起點碼頭：拱門與燈塔
        [-0.75, 0.75].forEach(x => { A(uCyl, wood, x, 0.75, 0.66, 0.07, 1.5, 0.07); A(uSph, gold, x, 1.56, 0.66, 0.1); });
        board(g, '起點', '#f2a71b', 0, 1.3, 0.66, 1.6, 0.4);
        ['#ffffff', '#e8483a', '#ffffff', '#e8483a'].forEach((c, k) => A(uCyl, col(c), -0.15, 0.25 + k * 0.5, -0.3, 0.4 - k * 0.035, 0.5, 0.4 - k * 0.035));
        A(uCyl, col('#3b4a5a'), -0.15, 2.04, -0.3, 0.4, 0.08, 0.4);
        const lamp = A(uCyl, own('#ffe58a'), -0.15, 2.26, -0.3, 0.2, 0.36, 0.2); lamp.castShadow = false;
        A(uCone, col('#e8483a'), -0.15, 2.62, -0.3, 0.3, 0.36, 0.3);
        ticks.push(t => { lamp.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(t / 700)) * 1.3; });
        A(uBox, plank('#c89a62'), 0.6, 0.15, -0.35, 0.3, 0.3, 0.3); A(uBox, plank('#c89a62'), 0.62, 0.4, -0.37, 0.22, 0.2, 0.22, 0.4);
        A(uCyl, col('#a9793f'), 0.55, 0.18, 0.05, 0.13, 0.36, 0.13);
        break;
      }
      case 'B': {   // 銀行：石柱與山牆
        const st = col('#f1ede2');
        A(uBox, stone, 0, 0.08, 0, 1.75, 0.16, 1.55); A(uBox, stone, 0, 0.2, 0.08, 1.55, 0.1, 1.25);
        A(uBox, st, 0, 0.75, -0.15, 1.4, 1.0, 0.9);
        [-0.54, -0.18, 0.18, 0.54].forEach(x => { A(uCyl, st, x, 0.74, 0.5, 0.075, 0.96, 0.075); A(uBox, stone, x, 1.22, 0.5, 0.2, 0.06, 0.2); A(uBox, stone, x, 0.28, 0.5, 0.2, 0.06, 0.2); });
        A(uBox, st, 0, 1.32, 0.12, 1.62, 0.14, 1.3);
        A(uPrism, stone, 0, 1.39, 0.12, 1.72, 0.46, 1.3);
        A(uCyl, gold, 0, 1.56, 0.775, 0.15, 0.05, 0.15, 0, PI / 2);
        A(uBox, col('#5a4634'), 0, 0.52, 0.305, 0.36, 0.54, 0.03);
        [-0.45, 0.45].forEach(x => win(g, x, 0.75, 0.305, 0.22, 0.4));
        break;
      }
      case 'M': {   // 雜貨舖
        A(uBox, plank('#e2c48a'), 0, 0.45, -0.2, 1.4, 0.9, 0.95);
        A(uBox, wood, 0, 0.94, -0.2, 1.56, 0.1, 1.1); A(uPrism, col('#a8622c'), 0, 0.99, -0.2, 1.56, 0.3, 1.1);
        A(uBox, col('#3b2a20'), 0, 0.42, 0.28, 1.1, 0.56, 0.02);
        awning(g, '#d9463e', 0.8, 0.5, 1.5, 5);
        A(uBox, plank('#c89a62'), 0, 0.12, 0.55, 1.2, 0.24, 0.32);
        [['#e8483a', -0.42], ['#f2a23a', -0.14], ['#7fc04a', 0.14], ['#f5d13a', 0.42]].forEach(a => { A(uSph, col(a[0]), a[1] - 0.05, 0.3, 0.55, 0.075); A(uSph, col(a[0]), a[1] + 0.07, 0.3, 0.6, 0.075); A(uSph, col(a[0]), a[1], 0.38, 0.57, 0.07); });
        A(uCyl, col('#a9793f'), 0.78, 0.2, 0.2, 0.14, 0.4, 0.14); A(uCyl, col('#6b4a2e'), 0.78, 0.2, 0.2, 0.145, 0.05, 0.145);
        A(uBox, plank('#c89a62'), -0.78, 0.13, 0.25, 0.26, 0.26, 0.26); A(uBox, plank('#c89a62'), -0.76, 0.36, 0.23, 0.2, 0.2, 0.2, 0.5);
        board(g, '雜貨', '#a8622c', 0, 1.42, 0.3, 0.8, 0.36);
        break;
      }
      case 'N': {   // 報社：天線塔與碟型天線
        wallBox(g, '#dfe4ec', '#4f6690', 2, 0, 0.6, -0.15, 1.3, 1.2, 1.0);
        A(uBox, col('#4f6690'), 0, 1.24, -0.15, 1.4, 0.08, 1.1);
        A(uCyl, col('#c9ced6'), 0.35, 1.93, -0.35, 0.03, 1.3, 0.03);
        [0, 1, 2].forEach(k => A(uBox, col('#c9ced6'), 0.35, 1.65 + k * 0.3, -0.35, 0.42 - k * 0.11, 0.03, 0.03));
        const blink = A(uSph, own('#ff4030'), 0.35, 2.62, -0.35, 0.06);
        ticks.push(t => { blink.material.emissiveIntensity = t % 1200 < 600 ? 1.8 : 0.1; });
        A(uCyl, col('#c9ced6'), -0.3, 1.38, -0.2, 0.03, 0.22, 0.03); A(uDome, col('#ffffff'), -0.3, 1.52, -0.2, 0.3, 0.14, 0.3, 0, 2.3);
        A(uBox, col('#3b4a5a'), -0.25, 0.3, 0.355, 0.3, 0.5, 0.03);
        board(g, '報社', '#4f6690', 0.25, 0.95, 0.37, 0.6, 0.3);
        A(uBox, col('#4f6690'), 0.55, 0.2, 0.62, 0.4, 0.4, 0.25); A(uBox, col('#ffffff'), 0.55, 0.43, 0.62, 0.34, 0.06, 0.2); A(uBox, col('#ffffff'), 0.53, 0.49, 0.6, 0.32, 0.05, 0.19, 0.2);
        break;
      }
      case 'C': {   // 機運籤：紅亭子與籤筒
        A(uCyl, col('#d9c9a8'), 0, 0.06, 0, 0.9, 0.12, 0.9);
        [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(p => A(uCyl, col('#b5302c'), p[0], 0.75, p[1], 0.05, 1.3, 0.05));
        A(uBox, col('#b5302c'), 0, 1.38, 0, 1.4, 0.07, 1.4);
        A(uPyr, col('#d9463e'), 0, 1.72, 0, 1.15, 0.62, 1.15, PI / 4); A(uSph, gold, 0, 2.08, 0, 0.09);
        A(uCyl, col('#c0392b'), 0, 0.45, 0, 0.3, 0.6, 0.3); A(uCyl, gold, 0, 0.72, 0, 0.32, 0.06, 0.32); A(uCyl, gold, 0, 0.2, 0, 0.32, 0.06, 0.32);
        for (let k = 0; k < 7; k++) { const a = k * 0.9; A(uBox, col('#f1e3b5'), Math.cos(a) * 0.13, 0.95, Math.sin(a) * 0.13, 0.03, 0.5, 0.03, 0, Math.sin(a) * 0.25, -Math.cos(a) * 0.25); }
        [-0.6, 0.6].forEach(x => { A(uCyl, col('#3b2a20'), x, 1.27, 0.66, 0.008, 0.2, 0.008); A(uSph, lit('#e8483a', '#ff6040', 0.35, 1.8), x, 1.1, 0.66, 0.1, 0.13, 0.1); });
        break;
      }
      case 'L': {   // 彩券行：會轉的大轉盤
        A(uBox, col('#b84fae'), 0, 0.4, -0.15, 1.2, 0.8, 0.8); A(uBox, col('#8e3a86'), 0, 0.84, -0.15, 1.32, 0.08, 0.92);
        A(uBox, glassM(), 0, 0.5, 0.255, 0.9, 0.36, 0.02); A(uBox, gold, 0, 0.26, 0.33, 1.0, 0.06, 0.22);
        A(uBox, col('#8e3a86'), 0, 1.15, -0.3, 0.12, 0.6, 0.12);
        const wm = new T.MeshStandardMaterial({ map: wheelTex(), roughness: 0.6 });
        const wh = A(uCyl, [col('#f5c542'), wm, wm], 0, 1.6, -0.2, 0.62, 0.08, 0.62, 0, PI / 2);
        ticks.push(t => { wh.rotation.y = t / 900; });
        A(uCone, col('#e8483a'), 0, 2.28, -0.14, 0.07, 0.18, 0.07, 0, PI);
        const bl = [['#e8483a', 0.72, 0.3], ['#3d9bd9', 0.82, 0.15], ['#f5c542', 0.66, 0.1]].map((b, i) => { A(uCyl, col('#3b2a20'), b[1], 0.55, b[2], 0.006, 1.1, 0.006); return { m: A(uSph, col(b[0], 'shiny'), b[1], 1.2 + i * 0.12, b[2], 0.13, 0.16, 0.13), y: 1.2 + i * 0.12, p: i * 2 }; });
        ticks.push(t => bl.forEach(b => { b.m.position.y = b.y + Math.sin(t / 600 + b.p) * 0.04; }));
        break;
      }
      case 'H': {   // 診所
        A(uBox, col('#ffffff'), 0, 0.5, -0.15, 1.4, 1.0, 1.0); A(uBox, col('#e0607a'), 0, 1.04, -0.15, 1.5, 0.08, 1.1);
        A(uBox, col('#e0607a'), 0, 0.72, 0.36, 1.4, 0.07, 0.02);
        A(uBox, glassM(), 0, 0.32, 0.355, 0.4, 0.56, 0.02); [-0.46, 0.46].forEach(x => win(g, x, 0.42, 0.355, 0.26, 0.26));
        A(uCyl, grey, 0, 1.2, 0.2, 0.03, 0.3, 0.03);
        const cm = lit('#2fa36b', '#40ff90', 0.3, 1.6); A(uBox, cm, 0, 1.52, 0.2, 0.5, 0.16, 0.1); A(uBox, cm, 0, 1.52, 0.2, 0.16, 0.5, 0.1);
        A(uBox, wood, -0.55, 0.17, 0.66, 0.5, 0.05, 0.16); [-0.75, -0.35].forEach(x => A(uBox, wood, x, 0.08, 0.66, 0.05, 0.16, 0.14));
        A(uCyl, col('#c9803f'), 0.62, 0.1, 0.62, 0.1, 0.2, 0.1); A(uIco, col('#4aa858', 'flat'), 0.62, 0.33, 0.62, 0.17);
        break;
      }
      case 'J': {   // 迷霧森林
        [[-0.55, -0.5, 1.2], [0.1, -0.6, 1.5], [0.62, -0.15, 1.1], [-0.15, 0.1, 1.35], [0.5, 0.5, 0.9], [-0.62, 0.42, 1.0]].forEach((p, i) => {
          const s = p[2]; A(uCyl, col('#5a4030'), p[0], 0.2 * s, p[1], 0.06 * s, 0.4 * s, 0.06 * s);
          [0, 1, 2].forEach(k => A(uCone, col(i % 2 ? '#2f6b55' : '#275a49', 'flat'), p[0], (0.5 + k * 0.32) * s, p[1], (0.36 - k * 0.09) * s, 0.5 * s, (0.36 - k * 0.09) * s));
        });
        [[0.25, 0.2], [-0.3, 0.7], [0.75, 0.75]].forEach(p => { A(uCyl, col('#fff7e6'), p[0], 0.07, p[1], 0.03, 0.14, 0.03); A(uDome, col('#d9463e'), p[0], 0.13, p[1], 0.09, 0.07, 0.09); });
        const fm = new T.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.38, depthWrite: false, roughness: 1 });
        const fog = [0, 1, 2, 3, 4].map(i => { const m = A(uSph, fm, 0, 0.5, 0, 0.5, 0.26, 0.4); m.castShadow = false; m.receiveShadow = false; return { m, p: i * 1.3, r: 0.35 + i * 0.12, y: 0.35 + (i % 3) * 0.3 }; });
        ticks.push(t => fog.forEach(f => { f.m.position.set(Math.cos(t / 3000 + f.p) * f.r, f.y + Math.sin(t / 1700 + f.p) * 0.08, Math.sin(t / 3000 + f.p) * f.r); }));
        break;
      }
      case 'P': {   // 島靈祠
        const red = col('#c0392b');
        A(uBox, stone, 0, 0.1, -0.1, 1.5, 0.2, 1.2); A(uBox, stone, 0, 0.05, 0.62, 0.6, 0.1, 0.3);
        A(uBox, col('#9c4a32'), 0, 0.55, -0.3, 0.75, 0.7, 0.6);
        A(uPrism, col('#2f5f6a'), 0, 0.9, -0.3, 1.2, 0.42, 0.95); A(uBox, gold, 0, 1.33, -0.3, 0.08, 0.06, 1.0);
        A(uBox, col('#3b2a20'), 0, 0.5, 0.005, 0.3, 0.46, 0.02);
        [-0.5, 0.5].forEach(x => A(uCyl, red, x, 0.75, 0.66, 0.06, 1.3, 0.06));
        A(uBox, red, 0, 1.44, 0.66, 1.42, 0.1, 0.12); A(uBox, red, 0, 1.2, 0.66, 1.1, 0.07, 0.08);
        [-0.66, 0.66].forEach(x => { A(uBox, col('#bdb7ab'), x, 0.3, 0.25, 0.14, 0.4, 0.14); A(uBox, lit('#fff3c0', '#ffc050', 0.3, 2), x, 0.57, 0.25, 0.2, 0.16, 0.2); A(uPyr, col('#bdb7ab'), x, 0.72, 0.25, 0.2, 0.14, 0.2, PI / 4); });
        const orb = A(uSph, own('#a98cff'), 0, 1.9, -0.3, 0.13); orb.castShadow = false;
        ticks.push(t => { orb.position.y = 1.85 + Math.sin(t / 500) * 0.1; orb.material.emissiveIntensity = 0.7 + Math.sin(t / 300) * 0.4; });
        break;
      }
      case 'T': {   // 稅務所
        wallBox(g, '#c9c2b0', '#5a5040', 2, 0, 0.65, -0.2, 1.4, 1.3, 0.95);
        A(uBox, col('#85744c'), 0, 1.34, -0.2, 1.52, 0.1, 1.06);
        A(uBox, stone, 0, 0.06, 0.42, 0.9, 0.12, 0.3);
        A(uBox, col('#5a4634'), 0, 0.34, 0.285, 0.34, 0.56, 0.03);
        A(uCyl, col('#ffffff'), 0, 1.02, 0.29, 0.17, 0.04, 0.17, 0, PI / 2); A(uBox, col('#3b2a20'), 0, 1.06, 0.32, 0.02, 0.11, 0.01); A(uBox, col('#3b2a20'), 0.04, 1.02, 0.32, 0.09, 0.02, 0.01);
        A(uCyl, grey, 0.8, 1.0, 0.55, 0.025, 2.0, 0.025); A(uSph, gold, 0.8, 2.02, 0.55, 0.05);
        const fl = A(uBox, col('#d9463e'), 1.0, 1.8, 0.55, 0.4, 0.26, 0.02); ticks.push(t => { fl.rotation.y = Math.sin(t / 400) * 0.25; fl.position.x = 0.8 + Math.cos(fl.rotation.y) * 0.2; fl.position.z = 0.55 - Math.sin(fl.rotation.y) * 0.2; });
        [[-0.6, 0.5, 4], [-0.4, 0.66, 2], [-0.76, 0.72, 3]].forEach(p => { for (let k = 0; k < p[2]; k++) A(uCyl, gold, p[0], 0.035 + k * 0.07, p[1], 0.1, 0.06, 0.1); });
        break;
      }
      case 'G': {   // 釣魚場：池塘、棧橋、小船
        A(uCyl, col('#4cb8e0', 'shiny'), 0, 0.03, 0, 0.92, 0.06, 0.92); A(uCyl, col('#d9c58f'), 0, 0.015, 0, 0.98, 0.03, 0.98);
        A(uBox, plank('#c89a62'), 0.4, 0.17, 0.45, 0.42, 0.06, 0.95);
        [[0.24, 0.05], [0.56, 0.05], [0.24, 0.85], [0.56, 0.85]].forEach(p => A(uCyl, wood, p[0], 0.09, p[1], 0.04, 0.2, 0.04));
        A(uCyl, col('#6b4a2e'), 0.2, 0.52, 0.2, 0.015, 0.8, 0.015, 0, 0, 0.9); A(uCyl, col('#ffffff'), -0.1, 0.42, 0.2, 0.005, 0.7, 0.005);
        A(uSph, col('#e8483a'), -0.1, 0.08, 0.2, 0.045);
        A(uBox, col('#c0392b'), -0.4, 0.11, -0.35, 0.3, 0.14, 0.62, 0.5); A(uBox, col('#fff7e6'), -0.4, 0.19, -0.35, 0.22, 0.03, 0.2, 0.5);
        A(uCyl, col('#ffffff'), 0.52, 0.52, 0.78, 0.015, 0.7, 0.015); A(uCone, col('#ff8a5c'), 0.52, 0.92, 0.78, 0.36, 0.18, 0.36);
        [[-0.75, 0.35], [-0.8, 0.2], [0.1, -0.82], [0.25, -0.8]].forEach(p => A(uCyl, col('#5a9a4a'), p[0], 0.25, p[1], 0.015, 0.5, 0.015, 0, 0, 0.1));
        const fish = A(uSph, col('#ff9a3a', 'shiny'), 0, 0, 0, 0.13, 0.07, 0.05);
        ticks.push(t => { const k = (t % 2600) / 900; if (k < 1) { fish.visible = true; fish.position.set(-0.25 + k * 0.4, Math.sin(k * PI) * 0.5, -0.1 + k * 0.1); fish.rotation.z = (0.5 - k) * 2; } else fish.visible = false; });
        break;
      }
      case 'K': {   // 集點站：扭蛋機與禮物
        A(uBox, col('#f2a23a'), 0, 0.65, -0.25, 0.9, 1.3, 0.6); A(uBox, col('#d98f1f'), 0, 1.33, -0.25, 1.0, 0.08, 0.7);
        A(uBox, glassM(), 0, 0.88, 0.06, 0.66, 0.6, 0.02);
        ['#e8483a', '#3d9bd9', '#7fc04a', '#f5d13a', '#b84fae', '#ff8a5c'].forEach((c, i) => A(uSph, col(c, 'shiny'), -0.2 + (i % 3) * 0.2, 0.72 + Math.floor(i / 3) * 0.2 + (i % 2) * 0.03, 0.1, 0.085));
        A(uBox, col('#3b2a20'), 0, 0.32, 0.06, 0.3, 0.14, 0.02); A(uCyl, gold, 0.3, 0.42, 0.07, 0.06, 0.04, 0.06, 0, PI / 2);
        const star = A(uOct, gold, 0, 1.68, -0.25, 0.2, 0.26, 0.2); ticks.push(t => { star.rotation.y = t / 500; star.position.y = 1.68 + Math.sin(t / 400) * 0.05; });
        [[0.66, 0.34, 0.3, '#e0607a'], [-0.66, 0.28, 0.35, '#3d9bd9'], [0.5, 0.2, 0.7, '#7fc04a']].forEach(b => { A(uBox, col(b[3]), b[0], b[1] / 2, b[2], b[1]); A(uBox, col('#fff7e6'), b[0], b[1] / 2, b[2], b[1] * 1.03, b[1] * 1.03, b[1] * 0.2); A(uBox, col('#fff7e6'), b[0], b[1] / 2, b[2], b[1] * 0.2, b[1] * 1.03, b[1] * 1.03); });
        break;
      }
      case 'V': {   // 車行：展示轉台上有一台車
        A(uBox, col('#e6ebf2'), -0.2, 0.5, -0.3, 1.25, 1.0, 0.85); A(uBox, col('#3d6fb0'), -0.2, 1.04, -0.3, 1.4, 0.1, 1.0);
        A(uBox, col('#2b3440'), -0.2, 0.4, 0.13, 0.95, 0.7, 0.02); A(uBox, gold, -0.2, 0.86, 0.14, 1.25, 0.08, 0.03);
        board(g, '車行', '#3d6fb0', -0.2, 1.4, 0.1, 0.8, 0.36);
        A(uCyl, col('#9aa4b2', 'shiny'), 0.42, 0.05, 0.52, 0.5, 0.1, 0.5);
        const car = M.makeVehicle('car', '#e8483a'); car.userData.beams.forEach(b => b.parent.remove(b)); car.scale.setScalar(0.4); car.position.set(0.42, 0.1, 0.52); g.add(car);
        ticks.push(t => { car.rotation.y = t / 1500; });
        [0, 1, 2].forEach(k => A(uTor, col('#26262e'), -0.76, 0.06 + k * 0.1, 0.62, 0.13, 0.13, 0.13, 0, PI / 2));
        break;
      }
    }
    g.userData.tick = ticks.length ? t => ticks.forEach(f => f(t)) : null;
    return g;
  };

  /* ---------- 路燈 ---------- */
  Sc.lamp = function () {
    const g = new T.Group(), dk = col('#3b4a5a');
    add(g, uCyl, dk, 0, 0.6, 0, 0.035, 1.2, 0.035); add(g, uCyl, dk, 0, 0.05, 0, 0.08, 0.1, 0.08);
    add(g, uBox, dk, 0, 1.22, 0, 0.2, 0.04, 0.2);
    const b = add(g, uSph, lit('#fff3c0', '#ffd070', 0.15, 2.4), 0, 1.1, 0, 0.1); b.castShadow = false;
    g.traverse(o => { o.castShadow = false; });
    const pool = new T.Mesh(poolGeo, poolM()); pool.rotation.x = -PI / 2; pool.position.y = 0.15; pool.scale.setScalar(2.1); pool.renderOrder = 2; g.add(pool);   // 地上的光圈
    const halo = new T.Sprite(haloM()); halo.position.y = 1.1; halo.scale.set(1.5, 1.5, 1); g.add(halo);                                                    // 燈泡周圍的光暈
    return g;
  };

  /* ---------- 天空與海上的動態物件。回傳每一格要呼叫的更新函式 ---------- */
  Sc.ambient = function (par, cx, cz, R) {
    const ticks = [];
    const cm = new T.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, transparent: true, opacity: 0.93, fog: false });
    for (let i = 0; i < 9; i++) {      // 雲
      const g = new T.Group(), s = 1.6 + (i % 3) * 0.7;
      [[0, 0, 0, 1], [0.9, -0.1, 0.1, 0.75], [-0.9, -0.12, 0, 0.7], [0.35, 0.3, -0.2, 0.7], [-0.4, 0.25, 0.2, 0.6]].forEach(p => { const k = new T.Mesh(uIco, cm); k.position.set(p[0] * s, p[1] * s, p[2] * s); k.scale.set(p[3] * s, p[3] * s * 0.55, p[3] * s * 0.8); g.add(k); });
      const z = cz + (i % 2 ? 1 : -1) * R * (1.3 + ((i * 37) % 100) / 100 * 1.1), y = 4.5 + (i % 4) * 1.6, ph = i * 0.111, sp = 0.5 + (i % 3) * 0.2, span = R * 5;   // 只飄在島的外圍，不擋住棋盤
      par.add(g); ticks.push(t => { const u = ((t / 1000 * sp / span + ph) % 1); g.position.set(cx - span / 2 + u * span, y, z); });
    }
    for (let i = 0; i < 3; i++) {      // 帆船
      const g = new T.Group(), hull = col(['#c0392b', '#2f6f9f', '#f2a23a'][i]);
      add(g, uBox, hull, 0, 0.12, 0, 0.5, 0.3, 1.3); add(g, uPrism, hull, 0, 0.12, 0.65, 0.5, 0.4, 0.3, 0, PI / 2);
      add(g, uBox, col('#fff7e6'), 0, 0.28, -0.1, 0.4, 0.04, 0.9);
      add(g, uCyl, col('#6b4a2e'), 0, 1.0, 0.05, 0.03, 1.6, 0.03);
      add(g, uPrism, col('#ffffff'), 0, 0.45, -0.1, 0.9, 1.3, 0.04, PI / 2); add(g, uPrism, col(['#ffd84a', '#ff8a5c', '#7fd0f0'][i]), 0, 0.45, 0.45, 0.55, 0.9, 0.04, PI / 2);
      g.scale.setScalar(1.25); par.add(g);
      const r = R * (1.25 + i * 0.22), sp = (0.035 + i * 0.012) * (i % 2 ? -1 : 1), ph = i * 2.1;
      ticks.push(t => { const a = t / 1000 * sp + ph; g.position.set(cx + Math.cos(a) * r, -0.28 + Math.sin(t / 700 + i) * 0.05, cz + Math.sin(a) * r * 0.85); g.rotation.y = -a + (sp > 0 ? 0 : PI); g.rotation.z = Math.sin(t / 900 + i) * 0.06; });
    }
    for (let i = 0; i < 5; i++) {      // 海鷗
      const g = new T.Group(), w = col('#ffffff'), wings = [];
      add(g, uSph, w, 0, 0, 0, 0.1, 0.09, 0.26); add(g, uCone, col('#f2a23a'), 0, 0, 0.3, 0.03, 0.1, 0.03, 0, PI / 2);
      [-1, 1].forEach(s => { const p = new T.Group(); add(p, uBox, w, s * 0.3, 0, 0, 0.6, 0.02, 0.18); add(p, uBox, col('#5a6470'), s * 0.56, 0, 0, 0.1, 0.022, 0.16); g.add(p); wings.push(p); });
      g.traverse(o => { o.castShadow = false; }); par.add(g);
      const r = R * (0.35 + i * 0.16), y = 8 + i * 1.3, sp = 0.22 + i * 0.03, ph = i * 1.4;
      ticks.push(t => { const a = t / 1000 * sp + ph; g.position.set(cx + Math.cos(a) * r, y + Math.sin(t / 1300 + i) * 0.6, cz + Math.sin(a) * r); g.rotation.y = -a; const f = Math.sin(t / 130 + i) * 0.5; wings[0].rotation.z = -f; wings[1].rotation.z = f; });
    }
    return t => ticks.forEach(f => f(t));
  };
})(window.IT);
