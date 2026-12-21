/* 島嶼大亨 — 動漫風人物：身體曲面、髮束、臉部貼圖、服裝、姿勢（站立、跑步、騎機車、開車）
   人物腳底在原點、面向 +z，身高約 2.1（約五頭身）。
   身體各段是沿著截面放樣出來的平滑曲面，頭髮是沿曲線掃出的扁髮束，手腳各有兩節，用反向運動學對準目標點。 */
(function (IT) {
  'use strict';
  const T = THREE, M = IT.Models, PI = Math.PI, V3 = T.Vector3, sh = IT.Art.shade;
  const geos = {}, mats = {}, G = (k, f) => geos[k] || (geos[k] = f());
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, r4 = x => +x.toFixed(4);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- 材質：兩階賽璐珞上色（陰影帶色調）、邊緣光、依零件顏色加深的描邊 ---------- */
  const GRAD = 'uniform vec3 uShade;\nuniform float uRim;\nvec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {\n\tfloat d = dot( normal, lightDirection );\n\tfloat w = fwidth( d ) * 0.9 + 0.008;\n\treturn mix( uShade, vec3( 1.0 ), smoothstep( 0.06 - w, 0.06 + w, d ) );\n}\n';
  const OUT = 'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';
  const RIM = '\n\tfloat rimK = 1.0 - saturate( dot( normalize( normal ), normalize( vViewPosition ) ) );\n\toutgoingLight += diffuseColor.rgb * uRim * rimK * rimK * rimK;';
  function anime(opt, shade, rim) {
    const m = new T.MeshToonMaterial(opt);
    m.onBeforeCompile = s => {
      s.uniforms.uShade = { value: shade }; s.uniforms.uRim = { value: rim };
      s.fragmentShader = s.fragmentShader.replace('#include <gradientmap_pars_fragment>', GRAD).replace(OUT, OUT + RIM);
    };
    return m;
  }
  const SH_CLOTH = new T.Color(0.6, 0.56, 0.77), SH_SKIN = new T.Color(1.0, 0.87, 0.84), SKIN = {};
  const VT = anime({ vertexColors: true }, SH_CLOTH, 0.3), VS = anime({ vertexColors: true }, SH_SKIN, 0.16);
  const VR = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), VH = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25 });
  const OLM = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide });
  /* 合併前的暫用材質：只記顏色 */
  const mat = c => mats[c] || (mats[c] = Object.assign(new T.MeshBasicMaterial({ color: c }), { userData: { c } }));
  const WH = mat('#ffffff'), OLW = 0.009;

  const sph = () => G('s', () => new T.SphereGeometry(1, 24, 16));
  const box = () => G('b', () => new T.BoxGeometry(1, 1, 1));
  const cyl = () => G('c', () => new T.CylinderGeometry(1, 1, 1, 20));
  const cone = () => G('n', () => new T.ConeGeometry(1, 1, 20));
  const tor = (t, a) => G('o' + t + '_' + (a || 0), () => new T.TorusGeometry(1, t, 10, 30, a || PI * 2));
  const capG = th => G('cap' + th, () => new T.SphereGeometry(1, 30, 12, 0, PI * 2, 0, th));
  const shellG = (fg, th) => G('sh' + fg + '_' + th, () => new T.SphereGeometry(1, 30, 16, PI / 2 + fg, PI * 2 - fg * 2, 0, th));

  function P(par, geo, col, x, y, z, sx, sy, sz, rx, ry, rz) {
    const m = new T.Mesh(geo, typeof col === 'string' ? mat(col) : col);
    m.position.set(x || 0, y || 0, z || 0); if (sx != null) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.castShadow = true; m.userData.ol = OLW; par.add(m); return m;
  }
  const olw = (m, t) => { m.userData.ol = t; return m; };
  const ring = (par, col, y, R, t, sy) => P(par, tor(t), col, 0, y, 0, R, R, sy || R, PI / 2);

  /* ---------- 放樣曲面：沿 y 軸疊一串截面 [y, 半寬, 前半深, 後半深, 中心x, 中心z]，截面之間用樣條補間 ----------
     選項：seg 圓周分段、sub 截面間補幾圈、cap [下, 上] 收口的圓度（負值往內凹，用在下襬與袖口）、sq 方圓程度（2 是橢圓，越大越方）、
           wave [瓣數, 上端幅度, 下端幅度, 相位] 做出褶子、arc [起, 訖] 加 th 做成有厚度的開口曲面（外套）、rot 'z' 讓長軸朝前（鞋） */
  function cr(a, b, c, d, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); }
  function loft(o) {
    return G('L' + JSON.stringify(o), () => {
      const S = o.s.map(s => [s[0], s[1], s[2] == null ? s[1] : s[2], s[3] == null ? (s[2] == null ? s[1] : s[2]) : s[3], s[4] || 0, s[5] || 0]).sort((a, b) => a[0] - b[0]);
      const n = S.length, seg = o.seg || 18, sub = o.sub || 3, e = 2 / (o.sq || 2), wv = o.wave, arc = o.arc, th = o.th || 0.01, cap = o.cap || [0.7, 0.7], rows = [];
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < sub; j++) { const r = []; for (let k = 0; k < 6; k++) r.push(cr(S[Math.max(0, i - 1)][k], S[i][k], S[i + 1][k], S[Math.min(n - 1, i + 2)][k], j / sub)); rows.push(r); }
      rows.push(S[n - 1].slice());
      const y0 = S[0][0], y1 = S[n - 1][0]; let poleB = y0, poleT = y1;
      if (!arc) [0, 1].forEach(end => {
        const k = cap[end], b = (end ? rows[rows.length - 1] : rows[0]).slice(); if (!k) return;
        const rr = Math.min(b[1], (b[2] + b[3]) / 2) * k, d = end ? 1 : -1;
        [0.42, 0.74, 0.93].forEach(q => { const c = Math.sqrt(1 - q * q), r = [b[0] + d * rr * q, b[1] * c, b[2] * c, b[3] * c, b[4], b[5]]; if (end) rows.push(r); else rows.unshift(r); });
        if (end) poleT = b[0] + rr; else poleB = b[0] - rr;
      });
      const pos = [], idx = [], N = arc ? (seg + 1) * 2 : seg, R = rows.length;
      rows.forEach(r => {
        const amp = wv ? lerp(wv[2], wv[1], clamp((r[0] - y0) / (y1 - y0 || 1), 0, 1)) : 0;
        const pt = (a, d) => { const s = Math.sin(a), c = Math.cos(a), w = 1 + (amp ? amp * Math.cos(wv[0] * a + (wv[3] || 0)) : 0);
          pos.push(r[4] + Math.sign(s) * Math.pow(Math.abs(s), e) * Math.max(0.001, r[1] - d) * w, r[0], r[5] + Math.sign(c) * Math.pow(Math.abs(c), e) * Math.max(0.001, (c >= 0 ? r[2] : r[3]) - d) * w); };
        if (arc) { for (let j = 0; j <= seg; j++) pt(lerp(arc[0], arc[1], j / seg), 0); for (let j = seg; j >= 0; j--) pt(lerp(arc[0], arc[1], j / seg), th); }
        else for (let j = 0; j < seg; j++) pt(j / seg * PI * 2, 0);
      });
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N, c = a + N, d = b + N; idx.push(a, b, c, b, d, c); }
      if (arc) { const tp = (R - 1) * N; for (let j = 0; j < seg; j++) { const i0 = N - 1 - j, i1 = N - 2 - j; idx.push(tp + j, tp + j + 1, tp + i0, tp + j + 1, tp + i1, tp + i0, j, i0, j + 1, j + 1, i0, i1); } }
      else { const pb = pos.length / 3; pos.push(rows[0][4], poleB, rows[0][5], rows[R - 1][4], poleT, rows[R - 1][5]);
        for (let j = 0; j < N; j++) { const j1 = (j + 1) % N; idx.push(pb, j1, j, pb + 1, (R - 1) * N + j, (R - 1) * N + j1); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      if (o.rot === 'z') g.rotateX(PI / 2);
      return g;
    });
  }
  /* 圓角方塊 */
  const rbG = (w, h, d, sq) => loft({ s: [[r4(-h / 2), r4(w / 2), r4(d / 2)], [r4(h / 2), r4(w / 2), r4(d / 2)]], sq: sq || 5, seg: 16, sub: 1, cap: [0.35, 0.35] });
  const rb = (par, col, x, y, z, w, h, d, rx, ry, rz) => P(par, rbG(w, h, d), col, x, y, z, 1, 1, 1, rx, ry, rz);

  /* ---------- 掃掠長條：沿貝茲曲線掃出扁平的條狀（髮束、圍巾尾、衣領、帶子）----------
     pts 三或四個控制點；w 半寬、th 半厚；o.c 以某點為中心決定扁面朝向（頭髮貼著頭）或 o.nv 固定朝向；
     root 根部寬度比例、tip 尖端寬度比例、tp 收尖的曲線、col(t, 位置, 顏色) 逐頂點上色 */
  const tA = new V3(), tB = new V3(), tN = new V3(), tBn = new V3(), tP = new V3(), tV = new V3(), tC = new T.Color(), ZV = new V3(0, 0, 1);
  function bez(p, t, out) {
    const u = 1 - t;
    if (p.length === 3) return out.set(0, 0, 0).addScaledVector(p[0], u * u).addScaledVector(p[1], 2 * u * t).addScaledVector(p[2], t * t);
    return out.set(0, 0, 0).addScaledVector(p[0], u * u * u).addScaledVector(p[1], 3 * u * u * t).addScaledVector(p[2], 3 * u * t * t).addScaledVector(p[3], t * t * t);
  }
  function strand(pts, w, th, o) {
    o = o || {}; const at = typeof pts === 'function' ? pts : (t, out) => bez(pts, t, out), n = o.n || 10, R = o.r || 6, root = o.root == null ? 0.5 : o.root, tip = o.tip == null ? 0.04 : o.tip, pos = [], col = o.col ? [] : null, idx = [];
    const push = (x, y, z, t) => { pos.push(x, y, z); if (col) { o.col(t, tV.set(x, y, z), tC); col.push(tC.r, tC.g, tC.b); } };
    for (let i = 0; i <= n; i++) {
      const t = i / n; at(Math.min(1, t + 0.02), tA); at(Math.max(0, t - 0.02), tB); tA.sub(tB).normalize(); at(t, tP);
      if (o.c) tN.copy(tP).sub(o.c); else tN.copy(o.nv || ZV);
      tN.addScaledVector(tA, -tN.dot(tA)); if (tN.lengthSq() < 1e-8) tN.set(0, 0, 1); tN.normalize(); tBn.crossVectors(tA, tN);
      const pf = (root + (1 - root) * Math.sin(Math.min(1, t / 0.3) * PI / 2)) * lerp(1, tip, Math.pow(t, o.tp || 1.7)), ww = w * pf, tt = th * (0.3 + 0.7 * pf);
      for (let k = 0; k < R; k++) { const a = k / R * PI * 2, ca = Math.cos(a) * ww, sa = Math.sin(a) * tt; push(tP.x + tBn.x * ca + tN.x * sa, tP.y + tBn.y * ca + tN.y * sa, tP.z + tBn.z * ca + tN.z * sa, t); }
    }
    const c0 = pos.length / 3; at(0, tP); push(tP.x, tP.y, tP.z, 0); at(1, tP); push(tP.x, tP.y, tP.z, 1);
    for (let i = 0; i < n; i++) for (let k = 0; k < R; k++) { const a = i * R + k, b = i * R + (k + 1) % R, c = a + R, d = b + R; idx.push(a, c, b, b, c, d); }
    for (let k = 0; k < R; k++) { const k1 = (k + 1) % R; idx.push(c0, k, k1, c0 + 1, n * R + k1, n * R + k); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  /* 把網格的位移縮放烘進幾何，再用函式逐頂點上色 */
  function colorize(m, fn) {
    m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { fn(0, tV.fromBufferAttribute(p, i), tC); c[i * 3] = tC.r; c[i * 3 + 1] = tC.g; c[i * 3 + 2] = tC.b; }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); m.geometry = g; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); return m;
  }

  /* ---------- 合併零件：同一個剛體群組裡的網格依材質種類併成一個，顏色寫進頂點；描邊是沿法線往外推的反面外殼 ---------- */
  const bn = new T.Matrix3(), bv = new V3();
  const newB = () => ({ p: [], n: [], c: [], i: [] });
  function bucketOf(m) {
    const mt = m.material;
    if (m.userData.keep || mt.map || mt.transparent) return null;
    if (mt.userData.c) return SKIN[mt.userData.c] ? 's' : 't';
    if (mt.isMeshStandardMaterial) { if (mt.emissiveIntensity > 0 && (mt.emissive.r + mt.emissive.g + mt.emissive.b) > 0) return null; return mt.roughness < 0.5 ? 'h' : 'r'; }
    return null;
  }
  function put(b, geo, mx, col) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, ca = geo.attributes.color, base = b.p.length / 3;
    bn.getNormalMatrix(mx);
    for (let i = 0; i < pos.count; i++) {
      bv.fromBufferAttribute(pos, i).applyMatrix4(mx); b.p.push(bv.x, bv.y, bv.z);
      bv.fromBufferAttribute(nor, i).applyMatrix3(bn).normalize(); b.n.push(bv.x, bv.y, bv.z);
      if (ca) b.c.push(ca.getX(i), ca.getY(i), ca.getZ(i)); else b.c.push(col.r, col.g, col.b);
    }
    if (geo.index) { const ix = geo.index; for (let i = 0; i < ix.count; i++) b.i.push(base + ix.getX(i)); } else for (let i = 0; i < pos.count; i++) b.i.push(base + i);
  }
  /* 描邊外殼：位置相同的頂點共用平均法線，往外推固定厚度，接縫才不會裂開 */
  function hull(b, geo, mx, k, col) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, ca = geo.attributes.color, n = pos.count, base = b.p.length / 3, map = new Map(), pp = new Float32Array(n * 3), id = new Int32Array(n), acc = [];
    bn.getNormalMatrix(mx);
    for (let i = 0; i < n; i++) {
      bv.fromBufferAttribute(pos, i).applyMatrix4(mx); pp[i * 3] = bv.x; pp[i * 3 + 1] = bv.y; pp[i * 3 + 2] = bv.z;
      const key = Math.round(bv.x * 5000) + '_' + Math.round(bv.y * 5000) + '_' + Math.round(bv.z * 5000);
      let j = map.get(key); if (j == null) { j = acc.length / 3; map.set(key, j); acc.push(0, 0, 0); }
      id[i] = j; bv.fromBufferAttribute(nor, i).applyMatrix3(bn).normalize(); acc[j * 3] += bv.x; acc[j * 3 + 1] += bv.y; acc[j * 3 + 2] += bv.z;
    }
    for (let i = 0; i < n; i++) {
      const j = id[i] * 3; bv.set(acc[j], acc[j + 1], acc[j + 2]); if (bv.lengthSq() < 1e-10) bv.set(0, 1, 0); bv.normalize();
      b.p.push(pp[i * 3] + bv.x * k, pp[i * 3 + 1] + bv.y * k, pp[i * 3 + 2] + bv.z * k); b.n.push(bv.x, bv.y, bv.z);
      const r = ca ? ca.getX(i) : col.r, g = ca ? ca.getY(i) : col.g, bl = ca ? ca.getZ(i) : col.b;
      b.c.push(r * 0.24 + 0.014, g * 0.13 + 0.006, bl * 0.15 + 0.012);
    }
    if (geo.index) { const ix = geo.index; for (let i = 0; i < ix.count; i++) b.i.push(base + ix.getX(i)); } else for (let i = 0; i < n; i++) b.i.push(base + i);
  }
  /* opt.ol：沒有指定描邊粗細的網格用這個值；opt.toon：一般材質也改用賽璐珞上色（交通工具） */
  M.bake = function (root, opt) {
    opt = opt || {}; const groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); });
    groups.forEach(gp => {
      const bk = {};
      gp.children.slice().forEach(m => {
        if (!m.isMesh) return; let key = bucketOf(m); if (!key) return; if (opt.toon && (key === 'r' || key === 'h')) key = 't';
        m.updateMatrix(); put(bk[key] || (bk[key] = newB()), m.geometry, m.matrix, m.material.color);
        const ol = m.userData.ol != null ? m.userData.ol : opt.ol || 0;
        if (ol > 0) hull(bk.o || (bk.o = newB()), m.geometry, m.matrix, ol, m.material.color);
        gp.remove(m);
      });
      for (const key in bk) {
        const b = bk[key], g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
        g.setIndex(b.p.length / 3 > 65535 ? new T.Uint32BufferAttribute(b.i, 1) : new T.Uint16BufferAttribute(b.i, 1));
        const m = new T.Mesh(g, { o: OLM, t: VT, s: VS, r: VR, h: VH }[key]); m.castShadow = key !== 'o'; gp.add(m);
      }
    });
    return root;
  };

  /* ---------- 頭型：球面往下巴收尖、下巴往前，鼻尖微微突起。臉部貼圖貼在和頭完全重合的一塊曲面上 ---------- */
  const HX = 0.19, HY = 0.205, HZ = 0.2, HC = 0.19, FSX = PI * 2 / 56, FSY = PI / 40;
  function headShape(g) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const nx = x, ny = y, nz = z;
      if (y < 0) { const k = -y, k2 = k * k; x *= 1 + 0.05 * Math.sin(PI * clamp((k - 0.1) / 0.75, 0, 1)) - 0.14 * sstep(0.8, 1, k); z = z * (1 - 0.14 * k2) + 0.2 * k2; y *= 1 + 0.02 * k; }
      if (z > 0) { const dy = y + 0.52; z += 0.055 * Math.exp(-(x * x) / 0.005 - dy * dy / 0.012); }
      p.setXYZ(i, x, y, z); g.attributes.normal.setXYZ(i, nx, ny, nz);
    }
    const map = new Map(), nor = g.attributes.normal, acc = [], id = [];     // 接縫兩側的法線取平均
    for (let i = 0; i < p.count; i++) { const key = Math.round(p.getX(i) * 4000) + '_' + Math.round(p.getY(i) * 4000) + '_' + Math.round(p.getZ(i) * 4000); let j = map.get(key); if (j == null) { j = acc.length; map.set(key, j); acc.push(new V3()); } id.push(j); acc[j].add(tV.fromBufferAttribute(nor, i)); }
    for (let i = 0; i < p.count; i++) { tV.copy(acc[id[i]]).normalize(); nor.setXYZ(i, tV.x, tV.y, tV.z); }
    return g;
  }
  const headG = () => G('head', () => headShape(new T.SphereGeometry(1, 56, 40)));
  const faceG = () => G('face', () => headShape(new T.SphereGeometry(1, 16, 23, 6 * FSX, 16 * FSX, 9 * FSY, 23 * FSY)));

  /* ---------- 臉：畫在貼圖上（設計座標 256×256，中心是鼻樑） ---------- */
  const ftex = {}, fmat = {};
  const EYES = { round: [60, 62, 0.02, 0.37, 5.5], sharp: [64, 52, 0.17, 0.35, 6.5], soft: [60, 58, -0.09, 0.37, 5.5], narrow: [58, 38, 0.05, 0.35, 5], keen: [60, 44, 0.14, 0.34, 5.5], bold: [64, 54, 0.1, 0.36, 7.5], cool: [58, 38, 0.1, 0.34, 5.5], squint: [54, 28, 0, 0, 4.5] };
  function drawFace(c, L, mood) {
    const dk = '#3a2530', cx = 128, ey = 152, ex = 60, happy = mood === 'happy', sad = mood === 'sad', fem = L.build === 'f';
    const el = (x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, PI * 2); c.fillStyle = fill; c.fill(); };
    c.scale(2, 2); c.lineCap = 'round'; c.lineJoin = 'round';
    let g = c.createLinearGradient(0, 34, 0, 104); g.addColorStop(0, 'rgba(196,112,104,.4)'); g.addColorStop(1, 'rgba(196,112,104,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 104);   // 瀏海落在額頭的影子
    [-1, 1].forEach(s => {                                                                          // 腮紅
      const bx = cx + s * 82, by = 196; c.save(); c.translate(bx, by); c.scale(1, 0.58);
      g = c.createRadialGradient(0, 0, 0, 0, 0, 23); g.addColorStop(0, 'rgba(255,118,128,' + (happy ? 0.6 : 0.32) + ')'); g.addColorStop(1, 'rgba(255,118,128,0)'); c.fillStyle = g; c.fillRect(-24, -24, 48, 48); c.restore();
      c.strokeStyle = 'rgba(226,96,108,' + (happy ? 0.6 : 0.28) + ')'; c.lineWidth = 1.5; [-6, 0, 6].forEach(d => { c.beginPath(); c.moveTo(bx + d - 1.5, by + 4); c.lineTo(bx + d + 2, by - 4); c.stroke(); });
    });
    const E = EYES[L.eyes] || EYES.round, W = E[0], H = E[1], lash = E[4] * (fem ? 1 : 0.82), squint = L.eyes === 'squint', det = { sharp: 1, keen: 1, bold: 1, cool: 1 }[L.eyes];
    const bc = sh(L.hair, L.browDark == null ? -0.45 : L.browDark), bt = L.brow || 3;
    [-1, 1].forEach(s => {
      c.save(); c.translate(cx + s * ex, ey); c.scale(s, 1); c.rotate(-E[2]);                      // 以下 x 軸朝臉的外側
      const I = [-W / 2, H * 0.16], Oc = [W / 2, -H * 0.06];
      const lid = () => { c.moveTo(I[0], I[1]); c.bezierCurveTo(-W * 0.36, -H * 0.56, W * 0.16, -H * 0.64, Oc[0], Oc[1]); };
      if (squint && sad) { c.strokeStyle = dk; c.lineWidth = lash * 1.1; c.beginPath(); c.moveTo(-W * 0.44, -H * 0.1); c.quadraticCurveTo(0, H * 0.52, W * 0.48, -H * 0.04); c.stroke(); }
      else if (happy || squint) {                                                                  // 笑瞇的眼睛
        c.strokeStyle = dk; c.lineWidth = lash * 1.1; c.beginPath(); c.moveTo(-W * 0.44, H * 0.16); c.quadraticCurveTo(0, -H * (squint ? 0.42 : 0.56), W * 0.48, H * 0.14); c.stroke();
        c.lineWidth = 2; c.beginPath(); c.moveTo(W * 0.46, H * 0.1); c.lineTo(W * 0.58, -H * 0.04); c.stroke();
        if (squint) { c.strokeStyle = 'rgba(120,80,70,.55)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(W * 0.6, H * 0.2); c.lineTo(W * 0.76, H * 0.12); c.moveTo(W * 0.6, H * 0.36); c.lineTo(W * 0.78, H * 0.4); c.stroke(); }
      } else {
        const irx = W * E[3], iry = Math.min(irx * 1.25, H * 0.62), ix = -W * 0.03, iy = H * 0.03, eye = L.eye;
        c.save(); c.beginPath(); lid(); c.bezierCurveTo(W * 0.46, H * 0.42, -W * 0.2, H * 0.6, I[0], I[1]); c.closePath(); c.clip();
        c.fillStyle = '#ffffff'; c.fillRect(-W, -H, W * 2, H * 2);
        g = c.createLinearGradient(0, iy - iry, 0, iy + iry); g.addColorStop(0, sh(eye, -0.66)); g.addColorStop(0.48, eye); g.addColorStop(1, sh(eye, 0.5));
        c.fillStyle = g; c.beginPath(); c.ellipse(ix, iy, irx, iry, 0, 0, PI * 2); c.fill();
        el(ix, iy - iry * 0.06, irx * 0.46, iry * 0.5, sh(eye, -0.86));                             // 瞳孔
        c.globalAlpha = 0.85; el(ix, iy + iry * 0.6, irx * 0.66, iry * 0.26, sh(eye, 0.72)); c.globalAlpha = 1;   // 虹膜下緣的反光
        c.strokeStyle = sh(eye, -0.78); c.lineWidth = 2.2; c.beginPath(); c.ellipse(ix, iy, irx, iry, 0, 0, PI * 2); c.stroke();
        g = c.createLinearGradient(0, -H * 0.62, 0, -H * 0.04); g.addColorStop(0, 'rgba(46,34,74,.62)'); g.addColorStop(1, 'rgba(46,34,74,0)'); c.fillStyle = g; c.fillRect(-W, -H, W * 2, H);   // 上眼皮的影子
        c.restore();
        el(ix - s * irx * 0.36, iy - iry * 0.4, irx * 0.3, iry * 0.25, '#ffffff'); el(ix + s * irx * 0.42, iy + iry * 0.36, irx * 0.14, iry * 0.11, '#ffffff');   // 高光（兩眼同一側）
        c.beginPath(); lid(); c.lineTo(W / 2 + lash * 1.3, Oc[1] - H * 0.16 - 1.5);               // 上睫毛：中間厚、兩端尖
        c.bezierCurveTo(W * 0.18, -H * 0.64 - lash * 1.55, -W * 0.36, -H * 0.56 - lash * 1.15, I[0] - 0.5, I[1] - 0.5); c.closePath(); c.fillStyle = dk; c.fill();
        c.strokeStyle = dk;
        if (fem) { c.lineWidth = 2.2; [[0.3, -0.56, 0.42, -0.78], [0.42, -0.4, 0.58, -0.56]].forEach(q => { c.beginPath(); c.moveTo(W * q[0], H * q[1]); c.lineTo(W * q[2], H * q[3] - lash); c.stroke(); }); }
        c.lineWidth = 1.7; c.beginPath(); c.moveTo(W * 0.46, H * 0.2); c.quadraticCurveTo(W * 0.36, H * 0.49, W * 0.06, H * 0.52); c.stroke();     // 下眼線
        c.strokeStyle = 'rgba(120,70,82,.45)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-W * 0.26, -H * 0.54 - lash - 3); c.quadraticCurveTo(W * 0.06, -H * 0.72 - lash - 3, W * 0.4, -H * 0.4 - lash - 3); c.stroke();   // 雙眼皮
      }
      const by = -H / 2 - 12 - lash, yi = sad ? -8 : happy ? -5 : det ? 4.5 : 0, yo = sad ? 6 : happy ? -3 : det ? -5 : 2;                         // 眉毛：內側粗、外側尖
      c.beginPath(); c.moveTo(-W * 0.5, by + yi - bt * 0.6); c.quadraticCurveTo(W * 0.1, by + (yi + yo) / 2 - 5 - bt * 0.4, W * 0.58, by + yo);
      c.quadraticCurveTo(W * 0.1, by + (yi + yo) / 2 - 4 + bt * 0.55, -W * 0.5, by + yi + bt * 0.6); c.closePath(); c.fillStyle = bc; c.fill();
      c.restore();
    });
    c.strokeStyle = 'rgba(170,92,84,.6)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(cx - 0.5, 196); c.lineTo(cx + 2.5, 202); c.stroke();          // 鼻子
    const my = 226, mo = L.mouth; c.strokeStyle = dk; c.lineWidth = 2.6;
    if (happy) {
      c.beginPath(); c.moveTo(cx - 15, my - 6); c.quadraticCurveTo(cx, my - 2, cx + 15, my - 6); c.quadraticCurveTo(cx + 12, my + 15, cx, my + 15); c.quadraticCurveTo(cx - 12, my + 15, cx - 15, my - 6);
      c.fillStyle = '#9c2c3a'; c.fill(); c.save(); c.clip(); el(cx, my + 14, 9, 6, '#f58a96'); c.fillStyle = '#fff'; c.fillRect(cx - 12, my - 7, 24, 5); c.restore(); c.stroke();
    } else if (sad) { c.beginPath(); c.moveTo(cx - 9, my + 4); c.quadraticCurveTo(cx - 4, my - 3, cx, my + 1); c.quadraticCurveTo(cx + 4, my + 5, cx + 9, my); c.stroke(); }
    else if (mo === 'cat') { c.beginPath(); c.moveTo(cx - 12, my - 3); c.quadraticCurveTo(cx - 6, my + 6, cx, my - 2); c.quadraticCurveTo(cx + 6, my + 6, cx + 12, my - 3); c.stroke(); }
    else if (mo === 'line') { c.beginPath(); c.moveTo(cx - 8, my); c.quadraticCurveTo(cx, my + 2.5, cx + 8, my); c.stroke(); }
    else if (mo === 'smirk') { c.beginPath(); c.moveTo(cx - 9, my + 1); c.quadraticCurveTo(cx + 3, my + 5, cx + 12, my - 4); c.stroke(); }
    else if (mo === 'grin') { c.beginPath(); c.moveTo(cx - 14, my - 5); c.quadraticCurveTo(cx, my + 14, cx + 14, my - 5); c.closePath(); c.fillStyle = '#9c2c3a'; c.fill(); c.save(); c.clip(); c.fillStyle = '#fff'; c.fillRect(cx - 14, my - 6, 28, 5.5); c.restore(); c.stroke(); }
    else { c.beginPath(); c.moveTo(cx - 10, my - 2); c.quadraticCurveTo(cx, my + 6, cx + 10, my - 2); c.stroke(); }
    if (!happy && !sad) { c.strokeStyle = 'rgba(190,110,100,.4)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(cx - 4, my + 11); c.lineTo(cx + 4, my + 11); c.stroke(); }   // 下唇的影子
    if (L.fang && !sad) { c.beginPath(); c.moveTo(cx + 4, my - 1); c.lineTo(cx + 7.5, my + 7); c.lineTo(cx + 11, my - 2); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = dk; c.lineWidth = 1.4; c.stroke(); }
    if (L.freckle) [-1, 1].forEach(s => [[68, 186], [78, 182], [88, 187]].forEach(p => el(cx + s * p[0], p[1], 1.9, 1.9, 'rgba(185,105,70,.65)')));
    if (L.mole) el(cx + ex + 14, ey + 30, 1.9, 1.9, dk);
    if (L.stache) [-1, 1].forEach(s => {
      c.beginPath(); c.moveTo(cx, 212); c.quadraticCurveTo(cx + s * 14, 206, cx + s * 28, 219); c.quadraticCurveTo(cx + s * 13, 223, cx, 218); c.closePath();
      c.fillStyle = L.stache; c.fill(); c.strokeStyle = sh(L.stache, -0.4); c.lineWidth = 1.4; c.stroke();
    });
    if (sad) { const tx = cx - ex - 22, ty = ey + H / 2 - 2; c.fillStyle = '#8fd8f5'; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx - 9, ty + 18, tx, ty + 21); c.quadraticCurveTo(tx + 9, ty + 18, tx, ty); c.fill(); el(tx - 2, ty + 14, 2.2, 3, '#ffffff'); }
  }
  function faceMat(ch, mood) {
    const key = ch.id + mood; if (fmat[key]) return fmat[key];
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; drawFace(cv.getContext('2d'), ch.look, mood);
    const t = ftex[key] = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return fmat[key] = anime({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, SH_SKIN, 0);
  }

  /* ---------- 頭髮與頭上的配件 ---------- */
  function hairDo(head, ch, u) {
    const L = ch.look, st = L.hairStyle, ac = L.accent, CEN = new V3(0, HC, 0);
    const c0 = new T.Color(L.hair), c2 = new T.Color(L.hair2), chi = new T.Color(sh(L.hair, 0.5));
    /* 髮色：髮尾偏深，頭頂一圈鋸齒狀的高光 */
    const hcol = (t, p, out) => {
      out.copy(c0).lerp(c2, sstep(0.5, 1, t) * 0.7);
      const dx = p.x / HX, dy = (p.y - HC) / HY, dz = p.z / HZ, rr = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (rr < 1.36 && dy > 0.2) { const w = clamp(1 - Math.abs(Math.asin(clamp(dy / rr, -1, 1)) - (0.8 + 0.07 * Math.sin(Math.atan2(dx, dz) * 9))) / 0.13, 0, 1); if (w > 0) out.lerp(chi, w * 0.85); }
      return out;
    };
    const hfar = (t, p, out) => out.copy(c0).lerp(c2, sstep(0.3, 1, t) * 0.75);
    const hp = (az, el, r) => new V3(Math.sin(az) * Math.cos(el) * HX * r, HC + Math.sin(el) * HY * r, Math.cos(az) * Math.cos(el) * HZ * r);
    const v3 = (x, y, z) => new V3(x, HC + y, z);
    const lk = (pts, w, th, o, par) => { const far = par && par !== head; const m = P(par || head, strand(pts, w, th * 0.62, Object.assign({ c: far ? CEN.clone().sub(par.position) : CEN, col: far ? hfar : hcol }, o)), WH); return olw(m, 0.007); };
    const shell = (geo, sx, sy, sz, y, z) => colorize(P(head, geo, WH, 0, HC + (y || 0), z || 0, HX * sx, HY * sy, HZ * sz), hcol);
    const sway = (x, y, z, base, amp, f, back, par) => { const gp = new T.Group(); gp.position.set(x, HC + y, z); (par || head).add(gp); gp.rotation.x = base; u.sway.push({ g: gp, base, amp, f, back }); return gp; };
    const bang = (az, tip, sw, w, o) => lk([hp(az * 0.3, 1.32, 1.02), hp(az * 0.85, 0.9, 1.19), hp(az + sw * 0.35, 0.45, 1.19), hp(az + sw, tip, 1.09)], (w || 0.045) * 1.2, 0.013, Object.assign({ n: 12, tp: 2.3 }, o));
    const side = (s, y, w, o) => lk([hp(s * 0.7, 1.2, 1.03), hp(s * 1.2, 0.7, 1.17), hp(s * 1.3, 0.0, 1.12), new V3(s * HX * 0.82, HC + y, HZ * 0.56)], (w || 0.034) * 1.3, 0.014, Object.assign({ n: 12, tp: 2 }, o));
    const back = (az, el, r, w, o) => lk([hp(az, 1.3, 1.02), hp(az, 0.75, 1.2), hp(az, el + 0.45, 1.22), hp(az, el, r)], w || 0.05, 0.015, Object.assign({ n: 12 }, o));
    const band = (col, el, tilt, tk) => { const m = P(head, tor(0.06), col, 0, HC + Math.sin(el) * HY, -0.004, HX * 1.09 * Math.cos(el), HZ * 1.11 * Math.cos(el), tk || 0.5); m.rotation.order = 'ZXY'; m.rotation.set(PI / 2 + (tilt || 0), 0, 0); return m; };

    const capTh = { short: 0.34 }[st] || 0.4, fg = { short: 1.3, bob: 0.95, long: 1.0, wavy: 1.0 }[st] || 1.08, shTh = { spiky: 0.62, short: 0.58, buns: 0.66, lowtail: 0.7, long: 0.74, bob: 0.7, shaggy: 0.68, wavy: 0.74, ponytail: 0.68 }[st];
    shell(capG(capTh * PI), 1.045, 1.055, 1.06, 0.004, -0.004);
    shell(shellG(fg, shTh * PI), 1.06, 1.05, 1.1, 0, -0.012);

    if (st === 'spiky') {
      [[-0.98, 0.22, 0.1], [-0.62, 0.04, -0.2], [-0.28, 0.18, 0.18], [0.04, 0.0, -0.14], [0.36, 0.16, 0.2], [0.7, 0.04, -0.16], [1.0, 0.24, -0.1]].forEach(b => bang(b[0], b[1], b[2], 0.05));
      [-1, 1].forEach(s => side(s, -0.12, 0.03));
      const spike = (a0, e0, a1, e1, r1, w) => lk([hp(a0, e0 + 0.2, 0.96), hp(a0, e0, 1.2), hp((a0 + a1) / 2, (e0 + e1) / 2, (1.2 + r1) / 2 + 0.06), hp(a1, e1, r1)], w, w * 0.55, { n: 8, root: 0.8 });
      for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.5; spike(a, 1.0, a * 1.5, 1.22, 1.5 - Math.abs(k - 2) * 0.05, 0.056); }                       // 頭頂往上翹
      for (let k = 0; k < 4; k++) { const a = PI + (k - 1.5) * 0.62; spike(a, 0.95, a, 0.82, 1.52, 0.058); }                                             // 後腦勺往後翹
      for (let k = 0; k < 9; k++) { const a = 1.0 + k * (PI * 2 - 2.0) / 8, d = a < PI ? 1 : -1; spike(a, 0.45, a + d * 0.3, 0.36, 1.5, 0.058); }        // 兩側與後面一圈
      for (let k = 0; k < 7; k++) { const a = 1.35 + k * (PI * 2 - 2.7) / 6, d = a < PI ? 1 : -1; spike(a, -0.02, a + d * 0.2, -0.42, 1.34, 0.052); }    // 後頸
      lk([v3(0, HY * 0.98, 0), v3(0.02, HY * 1.5, -0.03), v3(0.1, HY * 1.6, 0.0), v3(0.12, HY * 1.32, 0.03)], 0.014, 0.016, { n: 10, root: 0.9 });       // 呆毛
      band('#3a3038', 0.6, 0.06, 0.4);                                                                                                                   // 護目鏡
      [-1, 1].forEach(s => { const p = hp(s * 0.34, 0.6, 1.2);
        P(head, cyl(), '#f4f0e6', p.x, p.y, p.z, 0.048, 0.034, 0.048, PI / 2 - 0.55, 0, 0);
        olw(P(head, cyl(), ac, p.x, p.y + 0.006, p.z + 0.014, 0.037, 0.034, 0.037, PI / 2 - 0.55, 0, 0), 0); olw(P(head, sph(), '#ffffff', p.x - 0.012, p.y + 0.024, p.z + 0.03, 0.011, 0.008, 0.008), 0); });
      const pm = hp(0, 0.6, 1.2); olw(P(head, box(), '#f4f0e6', pm.x, pm.y, pm.z - 0.004, 0.05, 0.022, 0.02, -0.55), 0.005);
    } else if (st === 'buns') {
      [[-0.92, -0.04, 0.06], [-0.56, -0.12, -0.1], [-0.2, -0.02, -0.16], [0.2, -0.02, 0.16], [0.56, -0.12, 0.1], [0.92, -0.04, -0.06]].forEach(b => bang(b[0], b[1], b[2], 0.048));
      for (let a = 1.35; a < 5.0; a += 0.45) back(a, -0.5, 1.1, 0.05);
      [-1, 1].forEach(s => {
        side(s, -0.17, 0.03);
        const bx = s * 0.145, by = 0.185, bz = -0.03;
        colorize(P(head, sph(), WH, bx, HC + by, bz, 0.08, 0.076, 0.08), hfar);
        [0, 1, 2, 3, 4].forEach(k => { const a = k * 1.26 + s; lk([v3(bx + Math.cos(a) * 0.07, by + Math.sin(a) * 0.066, bz + 0.035), v3(bx + Math.cos(a + 0.9) * 0.094, by + Math.sin(a + 0.9) * 0.09, bz + 0.01), v3(bx + Math.cos(a + 1.8) * 0.074, by + Math.sin(a + 1.8) * 0.07, bz - 0.04)], 0.022, 0.012, { n: 6, root: 0.8, c: new V3(bx, HC + by, bz) }); });
        const tie = P(head, tor(0.3), ac, s * 0.118, HC + 0.132, -0.024, 0.036, 0.036, 0.036, PI / 2, 0, s * 0.62); tie.userData.ol = 0.005;
        [[0.03, 0.045, 0.07], [-0.04, 0.02, 0.074], [0.0, -0.03, 0.076], [0.05, -0.01, -0.07]].forEach(p => olw(P(head, sph(), L.hair2, bx + p[0], HC + by + p[1], bz + p[2], 0.014, 0.014, 0.008), 0));   // 斑點
        const gp = sway(s * 0.165, 0.11, -0.05, 0.1, 0.08, 2.6 + s * 0.3, 0.6); lk([new V3(0, 0, 0), new V3(s * 0.02, -0.07, -0.01), new V3(s * 0.008, -0.16, 0)], 0.02, 0.012, { n: 6, root: 0.8 }, gp);
      });
      band(ac, 0.5, -0.12, 0.62);                                                                                                                         // 頭巾
      const kn = hp(1.25, 0.42, 1.14); P(head, sph(), ac, kn.x, kn.y, kn.z, 0.03, 0.026, 0.03);
      [0.4, -0.5].forEach(r => olw(P(head, strand([new V3(kn.x, kn.y, kn.z), new V3(kn.x + 0.05, kn.y - 0.03 + r * 0.05, kn.z - 0.03), new V3(kn.x + 0.07, kn.y - 0.1 + r * 0.06, kn.z - 0.05)], 0.02, 0.006, { n: 6, root: 0.5, tip: 0.8, nv: new V3(1, 0.3, 0) }), ac), 0.005));
    } else if (st === 'lowtail') {
      [[-0.95, 0.02, 0.2], [-0.62, -0.04, 0.3], [-0.3, -0.08, 0.36], [0.02, 0.0, 0.4], [0.36, 0.16, 0.42], [0.72, 0.1, -0.3], [1.0, 0.04, -0.12]].forEach(b => bang(b[0], b[1], b[2], 0.048));
      [-1, 1].forEach(s => side(s, -0.17, 0.034));
      for (let a = 1.3; a < 5.05; a += 0.42) lk([hp(a, 1.3, 1.02), hp(a, 0.7, 1.2), hp(a + (PI - a) * 0.3, 0.0, 1.2), hp(PI + (a - PI) * 0.25, -0.72, 0.92)], 0.05, 0.015, { n: 12, tip: 0.5 });
      const tl = sway(0, -0.15, -0.165, 0.14, 0.07, 2.2, 0.7);
      olw(P(tl, tor(0.34), ac, 0, 0, 0, 0.034, 0.034, 0.034, PI / 2), 0.005);
      [[-0.022, 0.4, 0.03], [0.02, 0.44, 0.032], [0, 0.48, 0.036]].forEach(p => lk([new V3(p[0] * 0.4, 0, 0), new V3(p[0] * 2, -p[1] * 0.4, -0.04), new V3(p[0] * 1.5, -p[1], -0.01)], p[2], 0.02, { n: 10, root: 0.7 }, tl));
      const lf = hp(0.75, 0.95, 1.12); olw(P(head, sph(), ac, lf.x, lf.y, lf.z, 0.05, 0.008, 0.024, 0.3, 0.6, -0.5), 0.005); olw(P(head, cyl(), '#5a7a3a', lf.x - 0.03, lf.y + 0.004, lf.z - 0.02, 0.005, 0.045, 0.005, 0, 0, 1.2), 0);   // 茶葉髮飾
    } else if (st === 'long') {
      for (let a = -0.9; a < 0.91; a += 0.3) bang(a, 0.03 + (Math.abs(a) < 0.1 ? 0.03 : 0), 0, 0.046, { tip: 0.5, tp: 4 });
      [-1, 1].forEach(s => { side(s, -0.42, 0.036, { tip: 0.45, tp: 4 }); lk([hp(s * 0.9, 1.15, 1.03), hp(s * 1.45, 0.6, 1.22), hp(s * 1.6, -0.2, 1.2), v3(s * HX * 1.0, -0.3, -0.02)], 0.04, 0.014, { n: 12, tip: 0.5 }); });
      const bk = sway(0, 0.02, -0.1, 0.05, 0.03, 1.7, 0.5);
      for (let k = 0; k < 7; k++) { const x = (k - 3) * 0.05, f = 1 - Math.abs(k - 3) * 0.05; lk([new V3(x * 0.5, 0.1, 0), new V3(x * 1.3, -0.1, -0.13), new V3(x * 1.25, -0.5 * f, -0.1), new V3(x * 1.4, -0.82 * f, -0.03)], 0.046, 0.02, { n: 12, root: 0.8, tip: 0.3, tp: 5 }, bk); }
      lk([v3(0, HY * 0.98, 0.01), v3(-0.02, HY * 1.36, 0), v3(-0.07, HY * 1.36, 0.02)], 0.011, 0.008, { n: 8, root: 0.9 });
      const cl = hp(-0.95, 0.5, 1.2); [0, PI / 3, -PI / 3].forEach(r => olw(P(head, box(), '#8fd0ff', cl.x, cl.y, cl.z, 0.05, 0.011, 0.011, 0, -0.9, r), 0.004)); olw(P(head, sph(), '#ffffff', cl.x, cl.y, cl.z + 0.004, 0.012), 0);   // 雪花髮夾
    } else if (st === 'short') {
      for (let k = 0; k < 9; k++) { const a = (k - 4) * 0.4; lk([hp(a, 0.9, 1.0), hp(a, 1.0, 1.16), hp(a * 1.1, 1.12, 1.3)], 0.04, 0.03, { n: 6, root: 0.85 }); }
      for (let k = 0; k < 7; k++) { const a = PI + (k - 3) * 0.5; lk([hp(a, 0.7, 1.0), hp(a, 0.8, 1.14), hp(a, 0.95, 1.26)], 0.045, 0.03, { n: 6, root: 0.85 }); }
      [-1, 1].forEach(s => lk([hp(s * 1.2, 0.3, 1.04), hp(s * 1.24, 0.0, 1.07), hp(s * 1.16, -0.28, 1.02)], 0.016, 0.01, { n: 6, root: 0.9 }));              // 鬢角
      const tw = band('#f6f2e8', 0.5, -0.08, 0.7);                                                                                                        // 毛巾頭帶
      const kn = hp(PI, 0.44, 1.16); P(head, sph(), '#f6f2e8', kn.x, kn.y, kn.z, 0.034, 0.028, 0.028);
      [-0.5, 0.5].forEach(r => olw(P(head, strand([new V3(0, kn.y, kn.z), new V3(r * 0.06, kn.y - 0.05, kn.z - 0.03), new V3(r * 0.1, kn.y - 0.12, kn.z - 0.03)], 0.022, 0.006, { n: 6, root: 0.5, tip: 0.9, nv: new V3(0, 0, -1) }), '#f6f2e8'), 0.005));
      lk([v3(0, -HY * 0.94, HZ * 0.6), v3(0, -HY * 1.12, HZ * 0.66), v3(0, -HY * 1.3, HZ * 0.62)], 0.026, 0.026, { n: 6, root: 0.8, c: new V3(0, HC - HY, -0.2) });   // 山羊鬍
      const pe = hp(1.5, 0.12, 1.1); olw(P(head, cyl(), '#f2c230', pe.x, pe.y, pe.z + 0.02, 0.007, 0.13, 0.007, 1.3, 0, 0), 0.004); olw(P(head, cone(), '#3b2733', pe.x, pe.y + 0.018, pe.z + 0.088, 0.007, 0.02, 0.007, 1.3), 0);   // 耳後的鉛筆
    } else if (st === 'bob') {
      [[-0.95, 0.1, 0.12], [-0.6, 0.02, -0.2], [-0.27, 0.12, 0.16], [0.05, 0.02, -0.14], [0.36, 0.12, 0.2], [0.68, 0.02, -0.16], [0.98, 0.1, -0.1]].forEach(b => bang(b[0], b[1], b[2], 0.046));
      for (let a = 0.98; a < 5.32; a += 0.31) { const s = Math.sin(a), c = Math.cos(a); lk([hp(a, 1.2, 1.03), hp(a, 0.5, 1.26), new V3(s * HX * 1.2, HC - HY * 0.62, c * HZ * 1.2), new V3(s * HX * 1.42, HC - HY * 0.92, c * HZ * 1.4)], 0.05, 0.016, { n: 12, root: 0.7 }); }
      [-1, 1].forEach(s => {
        const br = sway(s * 0.15, -0.2, -0.11, 0.2, 0.1, 2.8 + s * 0.4, 0.6);
        [0, 1, 2, 3].forEach(k => colorize(olw(P(br, sph(), WH, 0, -0.01 - k * 0.042, 0, 0.032 - k * 0.004), 0.006), (t, p, out) => out.copy(k % 2 ? c2 : c0))); olw(P(br, sph(), ac, 0, -0.17, 0, 0.018), 0.005);
      });
      const hat = new T.Group(); hat.position.set(0, HC + 0.105, -0.015); hat.rotation.x = -0.16; head.add(hat);                                         // 漁夫帽
      P(hat, loft({ s: [[0, 0.212, 0.222], [0.07, 0.196, 0.206], [0.125, 0.165, 0.174]], seg: 24, cap: [0, 0.45] }), ac);
      P(hat, loft({ s: [[-0.05, 0.31, 0.33], [-0.02, 0.27, 0.285], [0.012, 0.215, 0.225]], seg: 24, cap: [0.05, 0.05], sub: 2 }), ac);
      olw(P(hat, loft({ s: [[0.012, 0.218, 0.228], [0.034, 0.212, 0.222]], seg: 24, cap: [0, 0], sub: 1 }), sh(ac, -0.3)), 0.004);
    } else if (st === 'shaggy') {
      [[-1.0, 0.0, 0.1], [-0.66, -0.1, 0.24], [-0.34, -0.2, 0.3], [-0.02, -0.34, 0.06], [0.3, -0.12, -0.26], [0.64, -0.02, -0.2], [0.98, 0.04, -0.1]].forEach(b => bang(b[0], b[1], b[2], 0.046));
      [-1, 1].forEach(s => side(s, -0.2, 0.034));
      for (let a = 1.0; a < 5.3; a += 0.36) lk([hp(a, 1.3, 1.02), hp(a, 0.7, 1.24), hp(a + 0.08, 0.0, 1.26), hp(a + 0.2, -0.36, 1.42)], 0.052, 0.018, { n: 12, root: 0.7 });
      for (let a = 1.5; a < 4.9; a += 0.48) lk([hp(a, 0.2, 1.05), hp(a, -0.3, 1.2), hp(a - 0.1, -0.78, 1.26)], 0.045, 0.016, { n: 8, root: 0.8 });
      const tl = sway(0, -0.17, -0.15, 0.2, 0.1, 2.6, 0.8);
      olw(P(tl, tor(0.34), ac, 0, 0, 0, 0.022, 0.022, 0.022, PI / 2), 0.004); lk([new V3(0, 0, 0), new V3(0.01, -0.1, -0.03), new V3(-0.01, -0.24, 0)], 0.022, 0.016, { n: 8, root: 0.8 }, tl);
    } else if (st === 'wavy') {
      [[-0.9, 0.1, -0.26, 0.05], [-0.5, -0.04, -0.42, 0.06], [0.0, -0.12, -0.5, 0.062], [0.5, 0.02, -0.44, 0.056], [0.95, 0.06, 0.1, 0.044]].forEach(b => bang(b[0], b[1], b[2], b[3]));
      [-1, 1].forEach(s => lk([hp(s * 0.9, 1.15, 1.03), hp(s * 1.4, 0.5, 1.26), v3(s * HX * 1.3, -0.26, HZ * 0.5), v3(s * HX * 0.9, -0.44, HZ * 0.72)], 0.042, 0.018, { n: 14, tip: 0.3 }));
      const bk = sway(0, 0.02, -0.09, 0.05, 0.03, 1.6, 0.45);
      for (let k = 0; k < 7; k++) { const x = (k - 3) * 0.058, w = k % 2 ? 1 : -1; lk([new V3(x * 0.5, 0.1, 0), new V3(x * 1.5 + w * 0.05, -0.12, -0.15), new V3(x * 1.2 - w * 0.06, -0.42, -0.08), new V3(x * 1.7 + w * 0.05, -0.68 + Math.abs(k - 3) * 0.04, -0.1)], 0.052, 0.024, { n: 14, root: 0.8, tip: 0.25 }, bk); }
      const hat = new T.Group(); hat.position.set(0, HC + 0.118, -0.01); hat.rotation.set(-0.12, 0, 0.06); head.add(hat);                                  // 三角帽
      P(hat, loft({ s: [[0, 0.17, 0.176], [0.07, 0.162, 0.168], [0.12, 0.14, 0.146]], seg: 24, cap: [0, 0.5] }), '#2b2b33');
      P(hat, loft({ s: [[-0.012, 0.18, 0.186], [0.02, 0.27, 0.27], [0.085, 0.33, 0.33]], seg: 30, wave: [3, 0.18, 0.02, PI], cap: [0.05, 0.05], sub: 3 }), '#2b2b33');
      olw(P(hat, loft({ s: [[0.076, 0.326, 0.326], [0.094, 0.338, 0.338]], seg: 30, wave: [3, 0.18, 0.16, PI], cap: [0, 0], sub: 1 }), '#e8c35a'), 0.004);
      olw(P(hat, loft({ s: [[0.0, 0.176, 0.182], [0.03, 0.172, 0.178]], seg: 24, cap: [0, 0], sub: 1 }), ac), 0.004);
      olw(P(hat, strand([new V3(0.15, 0.04, 0.02), new V3(0.26, 0.2, -0.06), new V3(0.2, 0.3, -0.22), new V3(0.08, 0.26, -0.32)], 0.04, 0.008, { n: 10, root: 0.3, tip: 0.2, nv: new V3(1, 0.4, 0) }), '#fbf7ee'), 0.006);   // 羽毛
      olw(P(head, tor(0.16), '#e8c35a', -HX * 1.0, HC - 0.075, 0.01, 0.022, 0.022, 0.022, 0, PI / 2, 0), 0.004);                                           // 耳環
    } else if (st === 'ponytail') {
      [[-0.98, -0.02, -0.1], [-0.66, -0.16, -0.2], [-0.3, 0.1, -0.3], [-0.06, 0.2, -0.16, 0.028], [0.12, 0.24, 0.2, 0.026], [0.3, 0.1, 0.3], [0.66, -0.16, 0.2], [0.98, -0.02, 0.1]].forEach(b => bang(b[0], b[1], b[2], b[3] || 0.046));
      [-1, 1].forEach(s => side(s, -0.19, 0.032));
      for (let a = 1.25; a < 5.1; a += 0.42) lk([hp(a, -0.5, 1.02), hp(a, 0.0, 1.2), hp(a + (PI - a) * 0.4, 0.5, 1.2), hp(PI, 0.92, 1.12)], 0.05, 0.014, { n: 12, root: 0.6, tip: 0.5 });
      const kn = hp(PI, 0.9, 1.16), tl = sway(0, kn.y - HC, kn.z, 0.1, 0.06, 2.0, 0.55);
      olw(P(tl, tor(0.34), ac, 0, 0, 0, 0.036, 0.036, 0.036, 0.9), 0.005);
      [[-0.03, 0.5, 0.036], [0.03, 0.54, 0.036], [0, 0.6, 0.042], [0.0, 0.42, 0.03]].forEach((p, k) => lk([new V3(p[0] * 0.3, 0, 0), new V3(p[0], 0.1, -0.12), new V3(p[0] * 2, -p[1] * 0.45, -0.2 - k * 0.012), new V3(p[0] * 1.4, -p[1], -0.1)], p[2], 0.022, { n: 14, root: 0.75 }, tl));
      [0.5, -0.4].forEach(r => olw(P(tl, strand([new V3(0, 0, 0), new V3(r * 0.08, -0.04, -0.03), new V3(r * 0.12, -0.14, -0.02)], 0.012, 0.004, { n: 6, root: 0.8, tip: 0.8, nv: new V3(0, 0, -1) }), ac), 0.004));
    }
  }

  /* ---------- 人物 ---------- */
  const ANK = 0.085, TH = 0.48, SH = 0.47, UA = 0.3, FA = 0.27;
  const BUILD = {
    m: { sw: 0.198, wa: 0.124, ch: 0.168, hip: 0.146, dp: 0.1, bust: 0, th: 0.083, ar: 0.049, nk: 0.048 },
    f: { sw: 0.164, wa: 0.1, ch: 0.142, hip: 0.154, dp: 0.09, bust: 0.028, th: 0.08, ar: 0.04, nk: 0.04 },
    broad: { sw: 0.228, wa: 0.17, ch: 0.2, hip: 0.172, dp: 0.128, bust: 0, th: 0.096, ar: 0.06, nk: 0.058 }
  };
  const PRF = { u: [[0, 1], [0.3, 1.05], [0.75, 0.9], [1, 0.84]], f: [[0, 0.84], [0.25, 0.9], [0.7, 0.7], [1, 0.6]], t: [[0, 1], [0.25, 1.03], [0.65, 0.85], [1, 0.72]], s: [[0, 0.72], [0.28, 0.78], [0.7, 0.56], [1, 0.48]] };
  const LEN = { u: UA, f: FA, t: TH, s: SH };
  function tab(tb, y) {
    if (y <= tb[0][0]) return tb[0]; const n = tb.length; if (y >= tb[n - 1][0]) return tb[n - 1];
    for (let i = 0; i < n - 1; i++) if (y <= tb[i + 1][0]) { const a = tb[i], b = tb[i + 1], t = (y - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); }
  }
  const fingG = (r, len) => loft({ s: [[r4(-len), r4(r * 0.86)], [0, r4(r)]], seg: 8, sub: 1, cap: [1, 1] });
  const footS = (w, up, dn, yc) => [[-0.078, w * 0.62, dn * 0.9, up * 0.72, 0, yc], [-0.04, w * 0.96, dn, up * 1.12, 0, yc], [0.03, w * 1.06, dn, up, 0, yc], [0.1, w * 1.1, dn, up * 0.7, 0, yc], [0.155, w * 0.96, dn * 0.9, up * 0.5, 0, yc], [0.188, w * 0.56, dn * 0.7, up * 0.36, 0, yc]].map(r => r.map(r4));
  function limb(par, x, y, z, L1, L2) {
    const root = new T.Group(), mid = new T.Group(), end = new T.Group();
    root.position.set(x, y, z); par.add(root); mid.position.y = -L1; root.add(mid); end.position.y = -L2; mid.add(end);
    return { root, mid, end, L1, L2 };
  }

  M.makeChar = function (ch, mood) {
    const L = ch.look, id = ch.id, g = new T.Group(), sk = L.skin, B = BUILD[L.build] || BUILD.m, fem = L.build === 'f', broad = L.build === 'broad', neckC = sh(sk, -0.07);
    SKIN[sk] = 1; SKIN[neckC] = 1;
    const hips = new T.Group(), torso = new T.Group(), head = new T.Group();
    g.add(hips); torso.position.y = 0.1; hips.add(torso); head.position.y = 0.545; torso.add(head);
    const u = g.userData = { hips, torso, head, legs: [], arms: [], feet: [], sway: [], skirt: null, sword: null, faces: {}, mood: mood || 'normal', hipY: ANK + TH + SH - 0.014 };
    const top = L.top, top2 = L.top2 || sh(top, -0.25), ac = L.accent, dark = '#2b2b33', gold = '#e8c35a';
    /* 軀幹與骨盆的截面表：[y, 半寬, 前半深, 後半深] */
    const TT = [[-0.09, B.hip * 0.97, B.dp, B.dp * 1.04], [0, B.wa, B.dp * (broad ? 1.1 : 0.86), B.dp * 0.88], [0.09, B.wa * 1.04, B.dp * (broad ? 1.12 : 0.9), B.dp * 0.92], [0.23, B.ch, B.dp * 1.06 + B.bust, B.dp * 1.02], [0.34, B.ch * 1.03, B.dp, B.dp * 1.04], [0.41, B.ch * 0.86, B.dp * 0.8, B.dp * 0.9], [0.455, B.nk + 0.022, B.nk + 0.012, B.nk + 0.016]];
    const PT = [[-0.12, B.hip * 0.5, B.dp * 0.66, B.dp * 0.78], [-0.05, B.hip * 0.98, B.dp * 0.98, B.dp * 1.1], [0.03, B.hip, B.dp, B.dp * 1.06], [0.13, B.wa, B.dp * 0.86, B.dp * 0.88]];
    const secs = (tb, y0, y1, i0, i1) => { if (i1 == null) i1 = i0; const ys = [y0].concat(tb.map(r => r[0]).filter(y => y > y0 + 0.014 && y < y1 - 0.014), [y1]); return ys.map(y => { const r = tab(tb, y), f = lerp(i0, i1, (y - y0) / (y1 - y0)); return [r4(y), r4(r[1] + f), r4(r[2] + f), r4(r[3] + f)]; }); };
    const zf = y => tab(TT, y)[2], zb = y => tab(TT, y)[3], wx = y => tab(TT, y)[1], TAU = PI * 2;
    const tor_ = (col, y0, y1, i0, i1, o) => P(torso, loft(Object.assign({ s: secs(TT, y0, y1, i0, i1), seg: 22, cap: [y0 < -0.04 ? -0.6 : 0.7, 0.7] }, o)), col);
    const pel_ = (col, i0, y0, y1, o) => P(hips, loft(Object.assign({ s: secs(PT, y0 == null ? -0.12 : y0, y1 == null ? 0.13 : y1, i0), seg: 22 }, o)), col);
    /* 貼在胸前曲面上的線條（衣領、拉鍊、交領）：pp 是 [x, y] 控制點 */
    const surf = (x, y, inf) => { const r = tab(TT, y), f = typeof inf === 'function' ? inf(y) : inf; return (r[2] + f) * Math.sqrt(Math.max(0.05, 1 - Math.pow(x / (r[1] + f), 2))); };
    const GI = (y0, y1, i0, i1, d) => y => lerp(i0, i1, clamp((y - y0) / (y1 - y0), 0, 1)) + (d || 0);     // 衣服在高度 y 比身體多出的厚度
    const fl = (col, pp, w, th, inf, o) => { const cp = pp.map(q => new V3(q[0], q[1], 0)); return olw(P(torso, strand((t, out) => { bez(cp, t, out); out.z = surf(out.x, out.y, inf) + th * 0.7 + 0.003; return out; }, w, th, Object.assign({ nv: ZV, root: 1, tip: 1, n: 14 }, o)), col), 0.005); };
    const kcol = (col, gf, d) => [1, -1].forEach(s => fl(col, s > 0 ? [[0.058, 0.452], [0.034, 0.3], [-0.014, 0.14], [-0.03, 0.045]] : [[-0.058, 0.452], [-0.042, 0.35], [-0.018, 0.26], [0.002, 0.215]], 0.015, 0.006, y => gf(y) + (s > 0 ? 0.008 : 0.003) + (d || 0)));
    const vneck = (col, y0, y1, w, inf) => fl(col, [[0, y0], [0, (y0 + y1) / 2], [0, y1]], w, 0.004, inf, { tip: 0.04, tp: 1 });
    const fp = (geo, col, x, y, inf, sx, sy, sz) => P(torso, geo, col, x, y, surf(x, y, inf) + 0.002, sx, sy, sz);
    /* 肢體的一段：kind u 上臂、f 前臂、t 大腿、s 小腿；t0–t1 是沿長度的範圍，i0–i1 是比身體多出的厚度（衣服） */
    const pfv = (pf, t) => { for (let i = 0; i < pf.length - 1; i++) if (t <= pf[i + 1][0]) return lerp(pf[i][1], pf[i + 1][1], (t - pf[i][0]) / (pf[i + 1][0] - pf[i][0])); return pf[pf.length - 1][1]; };
    function seg(par, kind, col, t0, t1, i0, i1, o) {
      if (i1 == null) i1 = i0; const base = kind === 'u' || kind === 'f' ? B.ar : B.th, pf = PRF[kind], ts = [t0].concat(pf.map(p => p[0]).filter(t => t > t0 + 0.05 && t < t1 - 0.05), [t1]);
      const s = ts.map(t => { const r = base * pfv(pf, t) + lerp(i0, i1, (t - t0) / (t1 - t0 || 1)); return [r4(-t * LEN[kind]), r4(r), r4(r), r4(kind === 's' ? r * (1 + 0.16 * Math.exp(-Math.pow((t - 0.3) / 0.22, 2))) : r)]; });
      return P(par, loft(Object.assign({ s, seg: 14, cap: [t1 >= 1 ? 1 : -0.5, t0 <= 0 ? 1 : 0.2] }, o)), col);
    }
    const A_ = u.arms, Lg = u.legs;
    const ua = (col, t0, t1, i0, i1, o) => A_.map(ar => seg(ar.root, 'u', col, t0, t1, i0, i1, o)), fa = (col, t0, t1, i0, i1, o) => A_.map(ar => seg(ar.mid, 'f', col, t0, t1, i0, i1, o));
    const thg = (col, t0, t1, i0, i1, o) => Lg.map(lg => seg(lg.root, 't', col, t0, t1, i0, i1, o)), shn = (col, t0, t1, i0, i1, o) => Lg.map(lg => seg(lg.mid, 's', col, t0, t1, i0, i1, o));
    /* 裙襬、外套下襬：掛在腰上的群組，騎車時往前掀。len 長度、fl 下襬放大倍率 */
    const skirtG = () => { if (!u.skirt) { u.skirt = new T.Group(); u.skirt.position.y = 0.1; hips.add(u.skirt); } return u.skirt; };
    const skirt = (col, len, flr, inf, o) => P(skirtG(), loft(Object.assign({ s: [[r4(-len), r4(B.hip * flr), r4(B.dp * flr * 1.12), r4(B.dp * flr * 1.2)], [-0.1, r4(B.hip + inf), r4(B.dp + inf), r4(B.dp * 1.08 + inf)], [0.02, r4(B.wa + inf), r4(B.dp * 0.88 + inf)]], seg: 26, cap: [-0.5, 0.2] }, o)), col);

    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; Lg.push(limb(hips, s * B.hip * 0.5, 0, 0, TH, SH)); A_.push(limb(torso, s * (B.sw - 0.004), 0.365, -0.004, UA, FA)); }
    P(torso, loft({ s: [[0.42, r4(B.nk * 1.3)], [0.5, B.nk], [0.62, r4(B.nk * 0.96)]], seg: 14, cap: [0, 0] }), neckC, 0, 0, -0.012);     // 脖子

    /* 手：手掌、兩節手指（握把時彎起來）、拇指 */
    A_.forEach((ar, i) => {
      const s = i ? 1 : -1, hr = B.ar * 0.62, hc = L.glove || sk;
      P(ar.end, loft({ s: [[-0.085, r4(hr * 0.5), r4(hr * 1.2)], [-0.03, r4(hr * 0.62), r4(hr * 1.28)], [0.012, r4(hr * 0.85), r4(hr * 0.95)]], seg: 12, cap: [0.8, 0.5] }), hc);
      const K = new T.Group(), K2 = new T.Group(); K.position.y = -0.085; ar.end.add(K); K2.position.y = -0.036; K.add(K2);
      [-1.5, -0.5, 0.5, 1.5].forEach((f, n) => { const z = f * hr * 0.56, fr = hr * 0.27;
        olw(P(K, fingG(fr, 0.04), sk, 0, 0.004, z), 0.005); olw(P(K2, fingG(fr * 0.92, n === 0 ? 0.027 : n === 3 ? 0.031 : 0.036), sk, 0, 0.002, z), 0.005); });
      olw(P(ar.end, fingG(hr * 0.31, 0.05), sk, -s * hr * 0.2, -0.036, hr * 1.0, 1, 1, 1, -0.42, 0, s * 0.3), 0.005);
      ar.K = K; ar.K2 = K2; ar.s = s;
    });
    /* 鞋：sneaker 運動鞋、boot 靴子（另外在小腿加靴筒）、sandal 夾腳鞋 */
    const shoe = (type, col, sole, o) => Lg.forEach((lg, i) => {
      const ft = new T.Group(); lg.end.add(ft); u.feet[i] = ft; o = o || {};
      if (type === 'sandal') {
        P(ft, loft({ s: footS(0.044, 0.046, 0.03, 0.045), seg: 14, rot: 'z', cap: [0.8, 0.9] }), col);
        P(ft, loft({ s: footS(0.056, 0.011, 0.011, 0.074), seg: 14, rot: 'z', sq: 2.6, cap: [0.5, 0.5] }), sole);
        [-1, 1].forEach(s => olw(P(ft, strand([new V3(0, -0.02, 0.13), new V3(s * 0.03, 0.006, 0.09), new V3(s * 0.052, -0.035, 0.03)], 0.008, 0.006, { n: 6, root: 1, tip: 0.9, nv: new V3(0, 1, 0) }), o.strap || dark), 0.004));
      } else {
        P(ft, loft({ s: footS(0.05, 0.062, 0.034, 0.04), seg: 14, rot: 'z', cap: [0.8, 0.9] }), col);
        P(ft, loft({ s: footS(0.054, 0.012, 0.012, 0.073), seg: 14, rot: 'z', sq: 2.6, cap: [0.5, 0.5] }), sole);
        if (o.toe) olw(P(ft, sph(), o.toe, 0, -0.04, 0.15, 0.047, 0.03, 0.046), 0.004);
        if (o.lace) [0.04, 0.075, 0.11].forEach(z => olw(P(ft, box(), o.lace, 0, 0.012 - (z - 0.04) * 0.28, z, 0.05, 0.006, 0.01, 0.3), 0));
      }
    });

    /* ---------- 各角色的服裝 ---------- */
    if (id === 'fox') {                                               // 阿橘：短袖防風外套、短褲、郵差包
      ua(sk, 0.3, 1, 0); fa(sk, 0, 1, 0); ua(top, 0, 0.52, 0.008, 0.014, { cap: [-0.5, 1] }); ua(top2, 0.46, 0.54, 0.017, 0.018, { cap: [0.2, 0.2] });
      seg(A_[0].root, 'u', ac, 0.66, 0.76, 0.007, 0.007, { cap: [0.2, 0.2] }); A_.forEach(ar => seg(ar.mid, 'f', '#3a3038', 0.8, 0.96, 0.006, 0.006, { cap: [0.2, 0.2] }));
      const gi = GI(-0.09, 0.45, 0.026, 0.013); tor_(top, -0.09, 0.45, 0.026, 0.013); tor_(top2, -0.09, -0.045, 0.034, 0.034, { cap: [0.3, 0.3] });
      P(torso, loft({ s: [[0.425, 0.086, 0.076], [0.505, 0.074, 0.068]], arc: [0.5, TAU - 0.5], th: 0.012, seg: 18 }), top2, 0, 0, -0.006);
      P(torso, loft({ s: [[0.43, r4(B.nk + 0.018)], [0.475, r4(B.nk + 0.01)]], seg: 14, cap: [0, 0] }), L.inner, 0, 0, -0.01);
      fl(ac, [[0, 0.44], [0, 0.18], [0, -0.05]], 0.006, 0.004, gi); olw(fp(box(), ac, 0, 0.395, GI(0, 1, 0.022, 0.022), 0.016, 0.026, 0.008), 0.004);
      [-1, 1].forEach(s => { fl(top2, [[s * 0.045, 0.06], [s * 0.075, 0.05], [s * 0.105, 0.065]], 0.012, 0.004, gi); olw(fp(rbG(0.05, 0.045, 0.01), top2, s * 0.085, 0.27, gi), 0.004); });
      pel_(L.shorts, 0.01); thg(L.shorts, 0, 0.52, 0.01, 0.024, { cap: [-0.5, 1] }); thg(sk, 0.4, 1, 0); shn(sk, 0, 1, 0);
      Lg.forEach((lg, i) => olw(P(lg.root, box(), L.stripe, (i ? 1 : -1) * (B.th + 0.019), -0.13, 0, 0.006, 0.22, 0.03), 0));
      shn('#ffffff', 0.72, 1, 0.007, 0.007, { cap: [1, 0.2] }); shn(ac, 0.74, 0.78, 0.009, 0.009, { cap: [0.2, 0.2] });
      shoe('sneaker', L.shoe, L.sole, { toe: L.toe, lace: '#ffffff' });
      const stp = P(torso, tor(0.07), '#3a3038', 0, 0.2, 0, B.ch + 0.02, B.dp * 1.12 + 0.02, 0.4); stp.rotation.order = 'ZXY'; stp.rotation.set(PI / 2, 0, 0.6); stp.userData.ol = 0.005;   // 斜背帶
      rb(hips, ac, -B.hip - 0.05, 0.03, -0.01, 0.075, 0.15, 0.2); rb(hips, sh(ac, 0.3), -B.hip - 0.062, 0.075, -0.01, 0.07, 0.07, 0.205);                                                // 郵差包
      olw(P(hips, box(), '#ffffff', -B.hip - 0.092, 0.02, -0.01, 0.005, 0.045, 0.075), 0); olw(P(hips, box(), gold, -B.hip - 0.1, 0.05, -0.01, 0.008, 0.022, 0.028), 0.003);
    } else if (id === 'cat') {                                        // 小斑：法被、圍裙、短褲、夾腳鞋
      ua(sk, 0.5, 1, 0); fa(sk, 0, 1, 0); ua(top, 0, 0.82, 0.014, 0.042, { cap: [-0.5, 1] }); ua(dark, 0.74, 0.83, 0.045, 0.047, { cap: [0.2, 0.2] });
      const gi = GI(-0.13, 0.45, 0.036, 0.015); tor_(top, -0.13, 0.45, 0.036, 0.015); tor_(dark, -0.135, -0.105, 0.04, 0.04, { cap: [0.2, 0.2] });
      vneck('#fbf7ee', 0.45, 0.2, 0.05, gi);
      kcol(dark, gi);
      tor_(dark, -0.01, 0.06, 0.03, 0.03, { cap: [0.3, 0.3] });
      P(torso, cyl(), '#fbf7ee', 0, 0.27, -zb(0.27) - 0.02, 0.058, 0.008, 0.058, PI / 2).userData.ol = 0.004; olw(P(torso, cyl(), top, 0, 0.27, -zb(0.27) - 0.023, 0.036, 0.008, 0.036, PI / 2), 0);   // 背上的圓紋
      pel_(L.shorts, 0.01); thg(L.shorts, 0, 0.3, 0.008, 0.016, { cap: [-0.5, 1] }); thg(sk, 0.22, 1, 0); shn(sk, 0, 1, 0);
      P(hips, loft({ s: [[-0.21, r4(B.hip + 0.05), r4(B.dp + 0.06)], [-0.03, r4(B.hip + 0.036), r4(B.dp + 0.042)], [0.1, r4(B.wa + 0.04), r4(B.dp + 0.034)]], arc: [-1.15, 1.15], th: 0.01, seg: 16 }), '#fbf7ee');   // 圍裙
      olw(P(hips, rbG(0.07, 0.06, 0.012), '#eadfc8', 0.04, -0.1, B.dp + 0.05), 0.004);
      rb(hips, '#e8a23a', B.hip + 0.03, 0.02, 0.04, 0.05, 0.07, 0.05, 0, 0, 0, 2.4); olw(P(hips, sph(), '#c8413a', B.hip + 0.03, 0.062, 0.04, 0.014), 0.004);                              // 零錢袋
      seg(A_[0].mid, 'f', ac, 0.82, 0.93, 0.006, 0.006, { cap: [0.3, 0.3] });
      shoe('sandal', sk, L.sole, { strap: L.strap });
    } else if (id === 'bear') {                                       // 阿墨：作務衣、寬褲、綁腿靴、背上的斗笠
      fa(sk, 0.5, 1, 0); ua(top, 0, 1, 0.016, 0.026); fa(top, 0, 0.66, 0.028, 0.056, { cap: [-0.5, 1] }); fa(top2, 0.6, 0.67, 0.058, 0.06, { cap: [0.2, 0.2] });
      const gi = GI(-0.15, 0.45, 0.044, 0.016); tor_(top, -0.15, 0.45, 0.044, 0.016);
      vneck(sk, 0.45, 0.2, 0.046, gi);
      kcol('#f1e6cf', gi);
      tor_(L.belt, -0.03, 0.035, 0.036, 0.034, { cap: [0.3, 0.3] }); olw(fp(rbG(0.05, 0.04, 0.02), L.belt, 0.07, 0.0, 0.04), 0.005);
      [0.2, -0.25].forEach(r => fl(L.belt, [[0.07, -0.01], [0.075 + r * 0.06, -0.06], [0.08 + r * 0.1, -0.12]], 0.012, 0.005, 0.05, { tip: 0.8 }));
      pel_(L.pants, 0.012); thg(L.pants, 0, 1, 0.022, 0.03); shn(L.pants, 0, 0.56, 0.032, 0.02, { cap: [-0.5, 1] });
      shn(L.boot[0], 0.5, 1, 0.012, 0.012, { cap: [1, 0.3] }); shn(sh(L.boot[0], -0.25), 0.5, 0.56, 0.018, 0.018, { cap: [0.3, 0.3] });
      [0.66, 0.8].forEach(t => shn(sh(L.boot[0], 0.3), t, t + 0.03, 0.015, 0.015, { cap: [0.2, 0.2] }));
      shoe('sneaker', L.shoe, L.sole);
      const ks = new T.Group(); ks.position.set(0, 0.27, -zb(0.27) - 0.045); ks.rotation.x = -PI / 2 - 0.16; torso.add(ks);                                                             // 斗笠
      P(ks, loft({ s: [[0, 0.23], [0.06, 0.13], [0.105, 0.012]], seg: 24, cap: [0.05, 0.6], sub: 2 }), '#e3c98a');
      [0.215, 0.15, 0.085].forEach((r, k) => olw(ring(ks, '#c9ad6a', 0.012 + k * 0.03, r, 0.03), 0)); olw(ring(torso, '#8a6a4a', 0.47, 0.058, 0.1), 0.003);
    } else if (id === 'egret') {                                      // 小雪：牛角扣大衣、圍巾、雪靴
      ua(top, 0, 1, 0.014, 0.018); fa(top, 0, 0.94, 0.02, 0.026, { cap: [-0.5, 1] }); fa('#ffffff', 0.8, 0.96, 0.036, 0.038, { cap: [0.6, 0.6] });
      tor_(top, -0.05, 0.45, 0.034, 0.016);
      skirt(top, 0.36, 1.46, 0.036, { wave: [7, 0, 0.03] }); P(skirtG(), loft({ s: [[-0.375, r4(B.hip * 1.5), r4(B.dp * 1.5 * 1.12), r4(B.dp * 1.5 * 1.2)], [-0.33, r4(B.hip * 1.47), r4(B.dp * 1.47 * 1.12), r4(B.dp * 1.47 * 1.2)]], seg: 26, sub: 1, cap: [0.5, 0.5] }), '#ffffff');
      const gi = GI(-0.05, 0.45, 0.034, 0.016); fl(top2, [[0, 0.43], [0, 0.2], [0, -0.04]], 0.005, 0.003, gi);
      [0.34, 0.23, 0.12].forEach(y => { olw(fp(rbG(0.05, 0.016, 0.014), '#f3e2c0', 0.004, y, GI(-0.05, 0.45, 0.034, 0.016, 0.006)), 0.004); olw(fp(box(), '#6a4a3a', 0.004, y, GI(-0.05, 0.45, 0.034, 0.016, 0.014), 0.085, 0.005, 0.004), 0); });   // 牛角扣
      [-1, 1].forEach(s => olw(P(skirtG(), rbG(0.07, 0.014, 0.012), top2, s * 0.09, -0.13, B.dp + 0.07), 0.004));
      P(torso, loft({ s: [[0.405, 0.098, 0.09], [0.455, 0.108, 0.098], [0.51, 0.09, 0.085]], seg: 20, cap: [0.6, 0.6] }), ac, 0, 0, -0.008);                                           // 圍巾
      olw(P(torso, strand([new V3(-0.06, 0.44, zf(0.44) + 0.05), new V3(-0.085, 0.36, zf(0.36) + 0.06), new V3(-0.08, 0.24, zf(0.24) + 0.055)], 0.036, 0.012, { n: 8, root: 1, tip: 0.95 }), ac), 0.006);
      [-0.1, -0.08, -0.06].forEach(x => olw(P(torso, box(), sh(ac, -0.2), x, 0.225, zf(0.24) + 0.056, 0.008, 0.024, 0.016), 0));
      pel_(L.leg, 0.006); thg(L.leg, 0, 1, 0.004); shn(L.leg, 0, 0.6, 0.004);
      shn(L.boot[0], 0.5, 1, 0.014, 0.014, { cap: [1, 0.3] }); shn(L.boot[2], 0.46, 0.56, 0.026, 0.028, { cap: [0.7, 0.7] });
      shoe('sneaker', L.shoe, L.sole);
    } else if (id === 'goat') {                                       // 山伯：汗衫、工作背心、工具腰帶
      ua(sk, 0.4, 1, 0); fa(sk, 0, 1, 0); ua(top, 0, 0.5, 0.008, 0.015, { cap: [-0.5, 1] });
      tor_(top, -0.1, 0.45, 0.014);
      P(torso, loft({ s: secs(TT, -0.06, 0.445, 0.034, 0.03), arc: [0.44, TAU - 0.44], th: 0.014, seg: 22 }), L.vest);
      [-1, 1].forEach(s => { olw(fp(rbG(0.06, 0.06, 0.012), sh(L.vest, -0.22), s * 0.115, 0.25, 0.037), 0.004); olw(fp(box(), gold, s * 0.115, 0.268, 0.045, 0.012, 0.012, 0.006), 0); });
      P(torso, loft({ s: [[0.43, r4(B.nk + 0.026)], [0.462, r4(B.nk + 0.016)]], seg: 14, cap: [0.4, 0.4] }), top2, 0, 0, -0.01);
      tor_(L.belt, -0.082, -0.036, 0.04, 0.04, { cap: [0.3, 0.3] }); olw(fp(rbG(0.05, 0.042, 0.014), L.buckle, 0, -0.06, 0.046), 0.004);
      const tb = new T.Group(); tb.position.set(wx(-0.06) + 0.05, -0.05, 0.02); torso.add(tb);                                                                                         // 鐵鎚
      olw(P(tb, cyl(), '#b9874f', 0.0, -0.09, 0, 0.012, 0.22, 0.012), 0.005); rb(tb, '#8d939c', 0.0, 0.035, 0.012, 0.036, 0.042, 0.1); rb(tb, L.belt, -0.008, -0.01, 0, 0.03, 0.05, 0.06);
      rb(torso, '#7a5a3a', -wx(-0.06) - 0.045, -0.085, 0.03, 0.045, 0.1, 0.09); olw(P(torso, cyl(), '#f2c230', -wx(-0.06) - 0.05, -0.05, -0.06, 0.03, 0.026, 0.03, 0, 0, PI / 2), 0.004);   // 工具袋、捲尺
      pel_(L.pants, 0.012); thg(L.pants, 0, 1, 0.014, 0.014); shn(L.pants, 0, 0.78, 0.016, 0.02, { cap: [-0.5, 1] });
      shn(L.shoe, 0.66, 1, 0.012, 0.012, { cap: [1, 0.3] }); shoe('sneaker', L.shoe, L.sole, { lace: '#8a8a90' });
    } else if (id === 'otter') {                                      // 水水：條紋衫、雨衣、短褲、雨靴
      ua(top, 0, 1, 0.014, 0.018); fa(top, 0, 0.93, 0.02, 0.028, { cap: [-0.5, 1] }); fa(top2, 0.84, 0.94, 0.03, 0.031, { cap: [0.3, 0.3] });
      tor_('#fbf7ee', -0.1, 0.45, 0.008); [0.36, 0.27, 0.18, 0.09, 0.0].forEach(y => olw(tor_('#3d7fc0', y, y + 0.036, 0.0105, 0.0105, { cap: [0, 0], sub: 1 }), 0));
      P(torso, loft({ s: secs(TT, -0.1, 0.445, 0.04, 0.024), arc: [0.5, TAU - 0.5], th: 0.012, seg: 22 }), top);
      P(skirtG(), loft({ s: [[-0.26, r4(B.hip * 1.36), r4(B.dp * 1.66), r4(B.dp * 1.7)], [-0.1, r4(B.hip + 0.04), r4(B.dp + 0.042), r4(B.dp * 1.08 + 0.04)], [0.02, r4(B.wa + 0.042), r4(B.dp * 0.88 + 0.04)]], arc: [0.42, TAU - 0.42], th: 0.012, seg: 22 }), top);
      P(torso, sph(), top, 0, 0.43, -zb(0.43) - 0.035, 0.105, 0.085, 0.07);                                                                                                           // 帽兜
      [0.36, 0.22, 0.08].forEach(y => olw(fp(sph(), top2, wx(y) * 0.52 + 0.014, y, GI(-0.1, 0.445, 0.04, 0.024, 0.002), 0.012), 0.003));
      [-1, 1].forEach(s => olw(P(skirtG(), rbG(0.065, 0.06, 0.012), top2, s * (B.hip + 0.02), -0.15, 0.03, 1, 1, 1, 0, s * PI / 2), 0.004));
      pel_(L.shorts, 0.01); thg(L.shorts, 0, 0.32, 0.008, 0.018, { cap: [-0.5, 1] }); thg(sk, 0.24, 1, 0); shn(sk, 0, 0.6, 0);
      shn(L.boot[0], 0.44, 1, 0.016, 0.02, { cap: [1, 0.2] }); shn(L.boot[2], 0.44, 0.5, 0.022, 0.022, { cap: [0.3, 0.3] });
      shoe('sneaker', L.shoe, L.sole);
      const fs = new T.Group(); fs.position.set(-B.hip - 0.02, 0.0, 0.07); hips.add(fs); olw(P(fs, sph(), '#ff8a5c', 0, -0.03, 0, 0.022, 0.036, 0.014), 0.004); olw(P(fs, cone(), '#ff8a5c', 0, -0.075, 0, 0.022, 0.03, 0.008), 0.004); olw(P(fs, sph(), '#ffffff', 0.008, -0.012, 0.012, 0.006), 0);   // 小魚吊飾
    } else if (id === 'hawk') {                                       // 阿隼：無袖忍者服、護臂、圍巾、綁腿、背上的短刀
      const mesh = '#3c4258', wrap = '#e8e0cc';
      ua(sk, 0.3, 1, 0); fa(sk, 0, 1, 0); ua(mesh, 0, 0.42, 0.007, 0.009, { cap: [-0.5, 1] });
      fa(top2, 0.2, 0.94, 0.012, 0.01, { cap: [0.3, 0.3] }); A_.forEach(ar => { olw(P(ar.mid, rbG(0.03, 0.15, 0.012), '#8d939c', ar.s * (B.ar * 0.8 + 0.012), -0.15, 0, 1, 1, 1, 0, PI / 2), 0.004); [0.3, 0.86].forEach(t => seg(ar.mid, 'f', ac, t, t + 0.05, 0.015, 0.014, { cap: [0.2, 0.2] })); });
      const gi = GI(-0.1, 0.45, 0.026, 0.016); tor_(top, -0.1, 0.45, 0.026, 0.016);
      vneck(mesh, 0.45, 0.2, 0.048, gi);
      kcol(top2, gi);
      A_.forEach(ar => P(torso, loft({ s: [[-0.03, r4(B.ar + 0.022)], [0.03, r4(B.ar + 0.016)]], seg: 14, sub: 1, cap: [0.3, 0.8] }), top2, ar.s * (B.sw - 0.014), 0.365, -0.004, 1, 1, 1, 0, 0, ar.s * 0.5));
      tor_(ac, -0.035, 0.04, 0.036, 0.034, { cap: [0.3, 0.3] }); olw(fp(rbG(0.045, 0.045, 0.022), ac, -0.07, 0.0, 0.04), 0.005);
      [0.25, -0.2].forEach(r => fl(ac, [[-0.07, -0.01], [-0.076 - r * 0.05, -0.08], [-0.082 - r * 0.08, -0.17]], 0.012, 0.005, 0.05, { tip: 0.8 }));
      P(torso, loft({ s: [[0.4, 0.092, 0.086], [0.45, 0.104, 0.098], [0.5, 0.086, 0.084]], seg: 20, cap: [0.7, 0.7] }), L.scarf, 0, 0, -0.006);                                         // 圍巾
      [-1, 1].forEach(s => { const sg = new T.Group(); sg.position.set(s * 0.03, 0.45, -0.09); torso.add(sg); u.sway.push({ g: sg, base: 0.25, amp: 0.1, f: 2.3 + s * 0.4, back: 1.0 });
        olw(P(sg, strand([new V3(0, 0, 0), new V3(s * 0.03, -0.14, -0.02), new V3(s * 0.05, -0.3 - (s > 0 ? 0.06 : 0), 0.0)], 0.034, 0.008, { n: 10, root: 0.8, tip: 0.7, nv: new V3(0, 0, -1) }), L.scarf), 0.006); });
      pel_(L.pants, 0.014); thg(L.pants, 0, 1, 0.024, 0.032); shn(L.pants, 0, 0.5, 0.034, 0.022, { cap: [-0.5, 1] });
      shn(wrap, 0.42, 1, 0.008, 0.008, { cap: [1, 0.3] }); [0.52, 0.64, 0.76, 0.88].forEach(t => olw(shn(sh(wrap, -0.22), t, t + 0.014, 0.01, 0.01, { cap: [0, 0], sub: 1 })[0], 0));
      shoe('sneaker', L.shoe, L.sole);
      rb(Lg[1].root, top2, B.th + 0.014, -0.2, 0.0, 0.03, 0.1, 0.07); [0.33, 0.5].forEach(t => seg(Lg[1].root, 't', dark, t, t + 0.03, 0.034, 0.036, { cap: [0.2, 0.2] }));                // 腿上的忍具包
      const sw = new T.Group(); sw.position.set(0.02, 0.22, -zb(0.22) - 0.05); sw.rotation.z = -0.62; torso.add(sw);                                                                  // 背上的短刀
      rb(sw, '#2a2d3e', 0, -0.06, 0, 0.034, 0.36, 0.022); rb(sw, gold, 0, 0.13, 0, 0.06, 0.016, 0.034); rb(sw, wrap, 0, 0.21, 0, 0.026, 0.14, 0.02); [0.17, 0.21, 0.25].forEach(y => olw(P(sw, box(), ac, 0, y, 0, 0.029, 0.012, 0.023, 0, 0, 0.5), 0));
    } else if (id === 'tide') {                                       // 小潮：船長大衣、領巾、長靴
      ua(top, 0, 1, 0.016, 0.02); fa(top, 0, 0.84, 0.022, 0.032, { cap: [-0.5, 1] }); fa(top2, 0.6, 0.86, 0.038, 0.05, { cap: [0.3, 0.3] }); fa(gold, 0.6, 0.64, 0.041, 0.042, { cap: [0.2, 0.2] });
      fa('#fbf7ee', 0.8, 0.97, 0.012, 0.03, { wave: [8, 0, 0.1], cap: [0.2, 0.2] });
      tor_('#fbf7ee', -0.02, 0.45, 0.01); tor_(dark, -0.07, 0.11, 0.016, 0.014, { cap: [0.3, 0.3] }); olw(fp(rbG(0.056, 0.05, 0.014), gold, 0, -0.01, 0.022), 0.004);
      [0.4, 0.345, 0.29].forEach((y, k) => olw(fp(sph(), '#fbf7ee', 0, y, 0.012, 0.05 - k * 0.008, 0.032, 0.022), 0.005)); olw(fp(sph(), ac, 0, 0.43, 0.02, 0.016), 0.004);            // 領巾
      P(torso, loft({ s: secs(TT, -0.03, 0.445, 0.044, 0.026), arc: [0.56, TAU - 0.56], th: 0.014, seg: 22 }), top);
      P(skirtG(), loft({ s: [[-0.5, r4(B.hip * 1.56), r4(B.dp * 1.9), r4(B.dp * 2.0)], [-0.1, r4(B.hip + 0.05), r4(B.dp + 0.052), r4(B.dp * 1.08 + 0.05)], [0.03, r4(B.wa + 0.05), r4(B.dp * 0.88 + 0.046)]], arc: [0.62, TAU - 0.62], th: 0.014, seg: 24, wave: [5, 0, 0.05] }), top);
      P(skirtG(), loft({ s: [[-0.505, r4(B.hip * 1.57), r4(B.dp * 1.91), r4(B.dp * 2.01)], [-0.47, r4(B.hip * 1.535), r4(B.dp * 1.83), r4(B.dp * 1.93)]], arc: [0.61, TAU - 0.61], th: 0.018, seg: 24, wave: [5, 0.047, 0.05], sub: 1 }), gold).userData.ol = 0.004;
      const gc = GI(-0.03, 0.445, 0.044, 0.026); [-1, 1].forEach(s => { fl(gold, [[s * 0.078, 0.42], [s * 0.086, 0.2], [s * 0.082, -0.02]], 0.007, 0.004, gc); [0.33, 0.24, 0.15].forEach(y => olw(fp(sph(), gold, s * 0.112, y, gc, 0.011), 0.003));
        P(torso, sph(), gold, s * (B.sw + 0.008), 0.428, -0.004, 0.066, 0.02, 0.058).userData.ol = 0.005; [-0.03, 0, 0.03].forEach(z => olw(P(torso, cyl(), gold, s * (B.sw + 0.058), 0.408, z - 0.004, 0.007, 0.05, 0.007), 0.003)); });   // 肩章
      P(torso, loft({ s: [[0.395, 0.105, 0.098], [0.5, 0.128, 0.112]], arc: [0.95, TAU - 0.95], th: 0.012, seg: 18 }), top2, 0, 0, -0.01);
      const sa = P(torso, tor(0.08), ac, 0, 0.0, 0, wx(0) + 0.04, zf(0) + 0.045, 0.5); sa.rotation.order = 'ZXY'; sa.rotation.set(PI / 2, 0, -0.2); sa.userData.ol = 0.004;                // 腰巾
      pel_(dark, 0.008); thg(dark, 0, 1, 0.006); shn(L.boot[0], 0, 1, 0.014, 0.012); shn(L.boot[2], 0, 0.16, 0.03, 0.04, { cap: [0.3, 0.6] }); shn(gold, 0.13, 0.16, 0.042, 0.043, { cap: [0.2, 0.2] });
      shoe('sneaker', L.shoe, L.sole);
      const sp = new T.Group(); sp.position.set(-wx(0) - 0.05, -0.02, 0.03); sp.rotation.x = 0.35; torso.add(sp);                                                                     // 望遠鏡
      olw(P(sp, cyl(), '#b9874f', 0, -0.05, 0, 0.02, 0.13, 0.02), 0.005); olw(P(sp, cyl(), gold, 0, 0.02, 0, 0.024, 0.02, 0.024), 0.004); olw(P(sp, cyl(), gold, 0, -0.12, 0, 0.017, 0.02, 0.017), 0.004);
    } else if (id === 'arashi') {                                     // 阿嵐：和服、袴、夾腳鞋、腰間的刀
      fa(sk, 0.55, 1, 0); ua(top, 0, 1, 0.016, 0.032); fa(top, 0, 0.78, 0.036, 0.085, { cap: [-0.5, 1] }); fa(ac, 0.72, 0.79, 0.086, 0.09, { cap: [0.2, 0.2] });
      const gi = GI(-0.06, 0.45, 0.026, 0.016); tor_(top, -0.06, 0.45, 0.026, 0.016);
      vneck(dark, 0.45, 0.2, 0.046, gi);
      kcol(ac, gi);
      tor_(L.belt, 0.0, 0.075, 0.032, 0.03, { cap: [0.3, 0.3] });
      pel_(L.pants, 0.03, -0.12, 0.14, { wave: [8, 0, 0.03] }); olw(fp(rbG(0.07, 0.03, 0.02), L.pants, 0, 0.0, 0.036), 0.005); [-1, 1].forEach(s => fl(L.pants, [[s * 0.02, -0.01], [s * 0.05, -0.05], [s * 0.06, -0.085]], 0.01, 0.004, 0.045, { tip: 0.8 }));
      thg(L.pants, 0, 1, 0.032, 0.066, { wave: [7, 0.02, 0.07], seg: 28 }); shn(L.pants, 0, 0.84, 0.066, 0.1, { wave: [7, 0.07, 0.11], seg: 28, cap: [0.1, 1] });
      shn('#ffffff', 0.78, 1, 0.006, 0.006, { cap: [1, 0.2] });
      shoe('sandal', '#ffffff', L.sole, { strap: L.strap });
      const kt = new T.Group(); kt.position.set(B.hip + 0.085, 0.07, 0.03); kt.rotation.set(1.2, 0.2, 0); hips.add(kt); u.sword = kt;                                                 // 刀
      rb(kt, '#23263a', 0, -0.27, 0, 0.032, 0.56, 0.024); rb(kt, gold, 0, -0.52, 0, 0.034, 0.03, 0.026); rb(kt, gold, 0, 0.022, 0, 0.07, 0.014, 0.05, 0, 0, 0, 3);
      rb(kt, '#fbf7ee', 0, 0.12, 0, 0.028, 0.18, 0.022); [0.05, 0.09, 0.13, 0.17].forEach(y => olw(P(kt, box(), ac, 0, y, 0, 0.031, 0.014, 0.025, 0, 0, 0.6), 0)); rb(kt, gold, 0, 0.215, 0, 0.032, 0.014, 0.026);
      olw(P(kt, tor(0.3), ac, 0, -0.1, 0, 0.022, 0.022, 0.022, PI / 2), 0.004);
    }

    // 頭、耳朵、臉、頭髮
    olw(P(head, headG(), sk, 0, HC, 0, HX, HY, HZ), 0.008);
    [-1, 1].forEach(s => { olw(P(head, sph(), sk, s * HX * 0.985, HC - 0.03, -0.012, 0.02, 0.04, 0.03), 0.006); olw(P(head, sph(), neckC, s * HX * 1.05, HC - 0.032, -0.006, 0.008, 0.022, 0.014), 0); });
    ['normal', 'happy', 'sad'].forEach(md => {
      const fm = new T.Mesh(faceG(), faceMat(ch, md)); fm.position.set(0, HC, 0); fm.scale.set(HX * 1.003, HY * 1.003, HZ * 1.003); fm.visible = md === u.mood; fm.renderOrder = 2; head.add(fm); u.faces[md] = fm;
    });
    hairDo(head, ch, u);
    if (L.glasses) {
      [-1, 1].forEach(s => { olw(P(head, tor(0.07), L.glasses, s * 0.078, HC - 0.046, 0.196, 0.056, 0.056, 0.056, 0, s * 0.38, 0), 0); olw(P(head, box(), L.glasses, s * 0.158, HC - 0.034, 0.085, 0.005, 0.007, 0.2, 0, s * 0.22, 0), 0); });
      olw(P(head, box(), L.glasses, 0, HC - 0.04, 0.214, 0.046, 0.007, 0.006), 0);
    }
    if (L.h && L.h !== 1) g.scale.setScalar(L.h);
    M.bake(g);
    M.pose(g, {});
    return g;
  };
  M.setMood = function (g, mood) { const u = g.userData; if (u.mood === mood) return; u.mood = mood; for (const k in u.faces) u.faces[k].visible = k === mood; };

  /* ---------- 姿勢 ---------- */
  const v = new V3(), dir = new V3(), ax = new V3(), ay = new V3(), az = new V3(), pole = new V3(), m4 = new T.Matrix4(), inv = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), XA = new V3(1, 0, 0), eu = new T.Euler();
  /* 兩節反向運動學：讓肢體末端到達 (tx,ty,tz)，關節朝 (px,py,pz) 方向彎。座標都在 root 的父座標系 */
  function ik(lb, tx, ty, tz, px, py, pz) {
    const L1 = lb.L1, L2 = lb.L2;
    dir.set(tx, ty, tz).sub(lb.root.position); const d = clamp(dir.length(), 0.06, L1 + L2 - 0.004); dir.normalize();
    const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), e = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    pole.set(px, py, pz); ax.crossVectors(pole, dir); if (ax.lengthSq() < 1e-8) ax.set(1, 0, 0); ax.normalize(); ay.copy(dir).negate(); az.crossVectors(ax, ay);
    lb.root.quaternion.setFromRotationMatrix(m4.makeBasis(ax, ay, az)).multiply(q.setFromAxisAngle(XA, -a));
    lb.mid.rotation.set(PI - e, 0, 0);
  }
  /* o：{ mode:'stand'|'run', k:跑步相位 0–1, t:秒, seed, veh:交通工具的 userData, steer:轉向角, moving, em:{kind,k} } */
  M.pose = function (g, o) {
    const u = g.userData, sc = 1 / g.scale.x, t = o.t || 0, sd = o.seed || 0, vh = o.veh, em = o.em, run = !vh && o.mode === 'run';
    const br = Math.sin(t * 2.1 + sd) * 0.005, ph = (o.k || 0) * PI * 2;
    const happy = em && em.kind === 'happy', sad = em && em.kind === 'sad';
    let hx = 0, hy = u.hipY + br, hz = 0, lean = 0.02, hdx = 0, hdy = 0, roll = 0, hairBack = 0, skirt = 0;
    if (vh) { hx = vh.seat[0] * sc; hy = vh.seat[1] * sc + br * 0.5; hz = vh.seat[2] * sc; lean = vh.lean; hdx = -vh.lean * 0.8; hairBack = o.moving ? 0.5 : 0.06; skirt = -0.7; hdy = clamp((o.steer || 0) * 0.8, -0.4, 0.4); }
    else if (run) { hy = u.hipY - 0.05 + Math.abs(Math.sin(ph)) * 0.035; lean = 0.24; hdx = -0.14; hairBack = 0.45; roll = Math.sin(ph) * 0.04; }
    else { hdy = Math.sin(t * 0.7 + sd) * 0.12; hdx = Math.sin(t * 0.9 + sd * 2) * 0.03; }
    if (sad) { hdx += Math.sin(em.k * PI) * 0.45; lean += Math.sin(em.k * PI) * 0.12; hdy = 0; }
    if (happy) hdx -= 0.12;
    u.hips.position.set(hx, hy, hz); u.hips.rotation.set(0, 0, roll); u.torso.rotation.set(lean, run ? -Math.sin(ph) * 0.14 : 0, 0); u.head.rotation.set(hdx, hdy, 0);
    u.hips.updateMatrix(); u.torso.updateMatrix();
    // 腿
    inv.copy(u.hips.matrix).invert();
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, lg = u.legs[i], hxp = lg.root.position.x; let pitch = 0, yaw = s * 0.16, kx = 0.05;
      if (vh) { const f = vh.feet[i]; v.set(f[0] * sc, f[1] * sc, f[2] * sc); yaw = s * 0.1; kx = vh.type === 'scooter' ? 0.2 : 0.06; }
      else if (run) { const p = ph + (i ? PI : 0), c = Math.cos(p); v.set(hxp * 0.9, ANK + Math.max(0, c) * 0.22, Math.sin(p) * 0.34 + 0.02); pitch = c > 0 ? -Math.sin(p) * 0.7 : 0.1; yaw = 0; }
      else v.set(hxp + s * 0.012, ANK, 0.004 + s * 0.012);
      v.applyMatrix4(inv); ik(lg, v.x, v.y, v.z, s * kx, 0.15, 1);
      q.copy(u.hips.quaternion).multiply(lg.root.quaternion).multiply(lg.mid.quaternion).invert();
      u.feet[i].quaternion.copy(q).multiply(q2.setFromEuler(eu.set(pitch, yaw, 0, 'YXZ')));
    }
    // 手臂
    inv.multiplyMatrices(u.hips.matrix, u.torso.matrix).invert();
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, ar = u.arms[i]; let curl = 0.4;
      if (happy && (!vh || i === 1)) { const w = Math.sin(em.k * PI * 6) * 0.22; ar.root.rotation.set(-0.15, 0, s * (2.5 + w)); ar.mid.rotation.set(-0.3 - Math.abs(w), 0, 0); curl = 0.12; }
      else if (vh) {
        const gp = vh.grips[i], st = o.steer || 0; curl = 1.25;
        if (vh.type === 'scooter') { const dx = gp[0] - vh.pivot[0], dz = gp[2] - vh.pivot[1], c = Math.cos(st), n = Math.sin(st); v.set(vh.pivot[0] + dx * c + dz * n, gp[1] + 0.035, vh.pivot[1] - dx * n + dz * c - 0.06); }
        else { const a = -st * 1.6, c = Math.cos(a) * s * vh.wr, n = Math.sin(a) * s * vh.wr; v.set(vh.wc[0] + c, vh.wc[1] + n * 0.91 + 0.02, vh.wc[2] + n * 0.42 - 0.05); }
        v.multiplyScalar(sc).applyMatrix4(inv); ik(ar, v.x, v.y, v.z, s * 0.7, -1, -0.35);
      }
      else if (run) { const p = ph + (i ? PI : 0); ar.root.rotation.set(Math.sin(p) * 0.9, 0, s * 0.12); ar.mid.rotation.set(-1.3, 0, 0); curl = 1.1; }
      else { ar.root.rotation.set(Math.sin(t * 1.3 + sd + i) * 0.035 + (sad ? 0.1 : 0.03), 0, s * 0.085); ar.mid.rotation.set(-0.22, 0, 0); }
      ar.K.rotation.z = -s * curl; ar.K2.rotation.z = -s * curl * 1.1;
    }
    for (let i = 0; i < u.sway.length; i++) { const w = u.sway[i]; w.g.rotation.x = w.base + Math.sin(t * w.f + sd) * w.amp * (hairBack > 0.2 ? 2 : 1) + hairBack * w.back; }
    if (u.skirt) u.skirt.rotation.x += (skirt - u.skirt.rotation.x) * 0.3;
    if (u.sword) u.sword.rotation.x = vh ? 1.95 : 1.2;
  };
  /* 交通工具：轉龍頭／方向盤、轉動輪子。dist 是這一格前進的距離 */
  M.drive = function (vg, steer, dist) {
    const u = vg.userData;
    if (u.steer) u.steer.rotation.y = steer;
    if (u.sw) u.sw.rotation.z = steer * 1.6;
    if (u.yaw) u.yaw.forEach(y => { y.rotation.y = steer * 0.8; });
    if (dist) u.wheels.forEach(w => { w.rotation.x += dist / w.userData.r; });
  };
})(window.IT);
