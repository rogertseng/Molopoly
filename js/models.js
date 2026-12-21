/* 島嶼大亨 — 3D 模型：島靈、交通工具，以及用 3D 模型算出的頭像（人物在 chars.js） */
(function (IT) {
  'use strict';
  const T = THREE, D = IT.D, M = IT.Models = {}, PI = Math.PI;
  const mats = {}, geos = {};
  const G = (k, f) => geos[k] || (geos[k] = f());
  const sph = () => G('sph', () => new T.SphereGeometry(1, 28, 20));
  const cyl = () => G('cyl', () => new T.CylinderGeometry(1, 1, 1, 24));
  const cone = () => G('cone', () => new T.ConeGeometry(1, 1, 24));
  const box = () => G('box', () => new T.BoxGeometry(1, 1, 1));
  const arc = (r, t, a) => G('arc' + r + '_' + t + '_' + a, () => new T.TorusGeometry(r, t, 10, 24, a));
  function mat(color, kind) {
    const k = color + (kind || '');
    if (mats[k]) return mats[k];
    const m = new T.MeshStandardMaterial({ color, roughness: kind === 'shiny' ? 0.35 : 0.78, metalness: kind === 'shiny' ? 0.25 : 0 });
    if (kind === 'glass') { m.transparent = true; m.opacity = 0.45; m.roughness = 0.1; }
    if (kind === 'glow') { m.emissive = new T.Color(color); m.emissiveIntensity = 0.7; }
    return mats[k] = m;
  }
  M.mat = mat;
  /* 以單位幾何縮放出零件。s 可以是數字或 [x,y,z]，r 是 [rx,ry,rz] */
  function part(par, g, color, p, s, r, kind) {
    const m = new T.Mesh(g, mat(color, kind));
    m.position.set(p[0], p[1], p[2]);
    if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(s[0], s[1], s[2]);
    if (r) m.rotation.set(r[0], r[1], r[2]);
    m.castShadow = true; par.add(m); return m;
  }
  M.part = part; M.geo = { sph, cyl, cone, box };

  /* 人物模型（makeChar、setMood、pose、drive）在 js/chars.js */

  /* ---------- 島靈：六種小動物，約半格高，中心在原點 ---------- */
  M.makeSpirit = function (id) {
    const g = new T.Group(), dk = '#2b1d26', wings = [];
    const eyes = (y, z, x, r) => [-1, 1].forEach(s => { part(g, sph(), '#ffffff', [s * x, y, z], r); part(g, sph(), dk, [s * x, y, z + r * 0.6], r * 0.55, null, 'shiny'); });
    if (id === 'frog') {
      part(g, sph(), '#4fbf6f', [0, 0, 0], [0.34, 0.26, 0.3]); part(g, sph(), '#d8f5c0', [0, -0.08, 0.14], [0.24, 0.16, 0.2]);
      [-1, 1].forEach(s => { part(g, sph(), '#4fbf6f', [s * 0.17, 0.24, 0.1], 0.11); part(g, sph(), '#3a9a56', [s * 0.3, -0.18, 0.05], [0.14, 0.07, 0.18]); });
      eyes(0.26, 0.17, 0.17, 0.075); part(g, arc(0.1, 0.018, PI), dk, [0, 0.05, 0.29], 1, [0, 0, PI]);
      part(g, cyl(), '#f5c542', [0, 0.42, -0.02], [0.13, 0.04, 0.13], [0.3, 0, 0], 'shiny');
    } else if (id === 'turtle') {
      part(g, G('dome', () => new T.SphereGeometry(1, 20, 10, 0, PI * 2, 0, PI / 2)), '#3d9bd9', [0, -0.04, 0], [0.36, 0.3, 0.4]);
      part(g, cyl(), '#2f7fb8', [0, -0.05, 0], [0.38, 0.05, 0.42]);
      [[0, 0.2, 0], [0.17, 0.12, 0.14], [-0.17, 0.12, 0.14], [0.17, 0.12, -0.14], [-0.17, 0.12, -0.14]].forEach(p => part(g, sph(), '#7fc8f0', p, [0.09, 0.04, 0.09]));
      part(g, sph(), '#8fd08a', [0, 0.04, 0.44], 0.14); eyes(0.09, 0.53, 0.07, 0.04);
      [[-0.3, 0.22], [0.3, 0.22], [-0.3, -0.24], [0.3, -0.24]].forEach(p => part(g, sph(), '#8fd08a', [p[0], -0.1, p[1]], [0.09, 0.06, 0.11]));
    } else if (id === 'mouse') {
      part(g, sph(), '#d9a066', [0, 0, 0], [0.26, 0.26, 0.3]); part(g, sph(), '#fff3e0', [0, -0.06, 0.16], [0.17, 0.15, 0.16]);
      [-1, 1].forEach(s => { part(g, sph(), '#d9a066', [s * 0.22, 0.26, 0], [0.14, 0.14, 0.05]); part(g, sph(), '#f4b6b0', [s * 0.22, 0.26, 0.03], [0.09, 0.09, 0.03]); });
      eyes(0.07, 0.24, 0.1, 0.045); part(g, sph(), '#f08a8a', [0, -0.02, 0.32], 0.04);
      part(g, cyl(), '#e0a0a0', [0, -0.1, -0.36], [0.02, 0.3, 0.02], [1.2, 0, 0]);
      part(g, cyl(), '#8a5a34', [0.34, 0.12, 0.08], [0.02, 0.4, 0.02], [0, 0, -0.5]); part(g, box(), '#8a8f96', [0.43, 0.3, 0.08], [0.2, 0.11, 0.11], [0, 0, -0.5]);
    } else if (id === 'cloud') {
      [[0, 0, 0, 0.3], [0.26, -0.05, 0, 0.22], [-0.26, -0.06, 0, 0.21], [0.1, 0.16, -0.05, 0.2], [-0.12, 0.13, 0.03, 0.18]].forEach(p => part(g, sph(), '#6b6f80', [p[0], p[1], p[2]], [p[3], p[3] * 0.8, p[3] * 0.9]));
      eyes(0.02, 0.26, 0.11, 0.05); [-1, 1].forEach(s => part(g, box(), dk, [s * 0.11, 0.11, 0.3], [0.1, 0.02, 0.02], [0, 0, -s * 0.4]));
      part(g, box(), '#ffd84a', [0.02, -0.32, 0.05], [0.07, 0.2, 0.03], [0, 0, 0.4], 'glow'); part(g, box(), '#ffd84a', [-0.03, -0.46, 0.05], [0.06, 0.16, 0.03], [0, 0, -0.3], 'glow');
    } else if (id === 'moth') {
      part(g, sph(), '#8a6fd6', [0, 0, 0], [0.12, 0.14, 0.26]); part(g, sph(), '#6b52b8', [0, 0.04, 0.24], 0.12);
      eyes(0.08, 0.31, 0.06, 0.04);
      [-1, 1].forEach(s => {
        const w = new T.Group(); part(w, sph(), '#b9a4f0', [s * 0.24, 0, 0.06], [0.24, 0.02, 0.2]); part(w, sph(), '#d9ccff', [s * 0.2, 0, -0.16], [0.17, 0.02, 0.14]); part(w, sph(), '#6b52b8', [s * 0.26, 0.015, 0.07], [0.08, 0.02, 0.07]);
        g.add(w); wings.push(w);
        part(g, cyl(), dk, [s * 0.06, 0.2, 0.3], [0.008, 0.16, 0.008], [0.5, 0, -s * 0.3]);
      });
    } else {   // 偷吃貓
      part(g, sph(), '#e2675f', [0, 0, 0], [0.3, 0.27, 0.27]); part(g, sph(), '#fff3e0', [0, -0.08, 0.17], [0.16, 0.12, 0.12]);
      [-1, 1].forEach(s => { part(g, cone(), '#e2675f', [s * 0.19, 0.29, 0], [0.1, 0.18, 0.08], [0, 0, -s * 0.3]); part(g, cone(), '#f4b6b0', [s * 0.19, 0.28, 0.03], [0.06, 0.12, 0.04], [0, 0, -s * 0.3]); });
      eyes(0.06, 0.22, 0.11, 0.05); [-1, 1].forEach(s => part(g, box(), dk, [s * 0.11, 0.14, 0.27], [0.1, 0.02, 0.02], [0, 0, s * 0.35]));
      part(g, sph(), '#7fb8d8', [0.02, -0.14, 0.3], [0.16, 0.06, 0.03], [0, 0, 0.15], 'shiny'); part(g, cone(), '#7fb8d8', [-0.16, -0.17, 0.3], [0.06, 0.1, 0.02], [0, 0, -1.4], 'shiny');
      part(g, sph(), '#e2675f', [0, -0.05, -0.34], [0.05, 0.05, 0.2], [-0.7, 0, 0]);
    }
    g.traverse(o => { o.castShadow = false; });
    g.userData.wings = wings;
    return g;
  };

  /* ---------- 交通工具：車頭朝 +z ----------
     userData：seat 髖部位置、lean 上身前傾、feet 兩腳踝位置、grips 兩手握點、wheels 會轉的輪子；
     機車另有 steer（龍頭群組）與 pivot（轉向軸的 x、z）；汽車另有 sw（方向盤）、wc／wr（方向盤中心與半徑）、yaw（前輪轉向群組） */
  M.makeVehicle = function (type, color) {
    const g = new T.Group(), tyre = '#25252c', chrome = '#cfd4dc', dark = '#2b2b33', wheels = [], sh = IT.Art.shade;
    const torus = (r, t) => G('to' + r + '_' + t, () => new T.TorusGeometry(r, t, 10, 24));
    const wheel = (par, x, y, z, r, w) => {
      const wg = new T.Group(); wg.position.set(x, y, z); wg.userData.r = r; par.add(wg);
      part(wg, torus(+(r - w * 0.42).toFixed(3), +(w * 0.42).toFixed(3)), tyre, [0, 0, 0], [1, 1, 1.2], [0, PI / 2, 0]);
      part(wg, cyl(), chrome, [0, 0, 0], [r * 0.64, w * 0.5, r * 0.64], [0, 0, PI / 2], 'shiny');
      part(wg, cyl(), dark, [0, 0, 0], [r * 0.2, w * 0.72, r * 0.2], [0, 0, PI / 2]);
      for (let i = 0; i < 5; i++) { const a = i * PI * 0.4; part(wg, box(), dark, [0, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36], [w * 0.58, r * 0.5, 0.03], [a, 0, 0]); }
      wheels.push(wg); return wg;
    };
    if (type === 'scooter') {
      const st = new T.Group(); st.position.set(0, 0, 0.46); g.add(st);                               // 龍頭：前輪、前叉、把手一起轉
      wheel(st, 0, 0.23, 0.16, 0.23, 0.11);
      part(st, sph(), color, [0, 0.455, 0.16], [0.075, 0.07, 0.23], null, 'shiny');                   // 前土除
      [-1, 1].forEach(s => part(st, cyl(), chrome, [s * 0.078, 0.425, 0.105], [0.017, 0.42, 0.017], [-0.275, 0, 0], 'shiny'));
      part(st, cyl(), dark, [0, 0.83, -0.07], [0.028, 0.5, 0.028], [-0.44, 0, 0]);                    // 轉向柱
      part(st, box(), color, [0, 1.03, -0.15], [0.26, 0.12, 0.15], null, 'shiny'); part(st, sph(), color, [0, 1.03, -0.085], [0.13, 0.078, 0.09], null, 'shiny');   // 龍頭罩
      part(st, sph(), '#fff6c0', [0, 1.03, -0.02], [0.072, 0.056, 0.04], null, 'glow');               // 大燈
      part(st, cyl(), '#15151a', [0, 1.105, -0.17], [0.055, 0.02, 0.055], [-0.5, 0, 0]); part(st, cyl(), '#e8f4ff', [0, 1.113, -0.166], [0.042, 0.02, 0.042], [-0.5, 0, 0], 'shiny');   // 儀表
      part(st, cyl(), dark, [0, 1.07, -0.19], [0.02, 0.66, 0.02], [0, 0, PI / 2]);                    // 把手
      [-1, 1].forEach(s => {
        part(st, cyl(), '#15151a', [s * 0.28, 1.07, -0.19], [0.031, 0.13, 0.031], [0, 0, PI / 2]);    // 握把
        part(st, cyl(), chrome, [s * 0.27, 1.085, -0.15], [0.008, 0.13, 0.008], [0, s * 0.25, PI / 2], 'shiny');
        part(st, cyl(), dark, [s * 0.2, 1.17, -0.19], [0.008, 0.2, 0.008], [0, 0, -s * 0.35]);        // 後照鏡
        part(st, sph(), dark, [s * 0.25, 1.28, -0.19], [0.062, 0.042, 0.016]); part(st, sph(), '#bfe6f2', [s * 0.25, 1.28, -0.204], [0.05, 0.032, 0.008], null, 'shiny');
        part(st, sph(), '#ffa63a', [s * 0.155, 1.0, -0.07], 0.026, null, 'glow');
      });
      wheel(g, 0, 0.23, -0.5, 0.23, 0.13);
      part(g, box(), color, [0, 0.66, 0.415], [0.34, 0.52, 0.05], [-0.3, 0, 0], 'shiny');             // 前擋板
      part(g, sph(), color, [0, 0.9, 0.345], [0.17, 0.07, 0.04], [-0.3, 0, 0], 'shiny'); part(g, sph(), color, [0, 0.62, 0.45], [0.15, 0.26, 0.05], [-0.3, 0, 0], 'shiny');
      [-1, 1].forEach(s => part(g, sph(), color, [s * 0.17, 0.47, -0.4], [0.05, 0.16, 0.36], null, 'shiny'));   // 側蓋
      part(g, box(), sh(color, -0.3), [0, 0.6, 0.39], [0.26, 0.3, 0.03], [-0.3, 0, 0]);
      part(g, box(), color, [0, 0.27, 0.14], [0.34, 0.07, 0.58], null, 'shiny');                      // 踏板
      part(g, box(), '#3a3a42', [0, 0.308, 0.12], [0.28, 0.012, 0.44]);
      part(g, box(), color, [0, 0.45, -0.36], [0.34, 0.28, 0.6], null, 'shiny'); part(g, sph(), color, [0, 0.5, -0.42], [0.2, 0.2, 0.43], null, 'shiny');   // 車身
      [-1, 1].forEach(s => part(g, box(), sh(color, 0.45), [s * 0.172, 0.47, -0.36], [0.006, 0.05, 0.46]));
      part(g, box(), '#2a2228', [0, 0.66, -0.3], [0.3, 0.06, 0.62]); part(g, sph(), '#2a2228', [0, 0.69, -0.3], [0.165, 0.06, 0.36]);   // 座墊
      part(g, box(), '#3a3a42', [0, 0.3, -0.38], [0.2, 0.16, 0.34]);                                  // 引擎
      part(g, cyl(), chrome, [0.19, 0.28, -0.52], [0.05, 0.42, 0.05], [PI / 2, 0, 0], 'shiny'); part(g, cyl(), '#3a3a42', [0.19, 0.28, -0.75], [0.035, 0.05, 0.035], [PI / 2, 0, 0]);   // 排氣管
      part(g, sph(), dark, [0, 0.43, -0.52], [0.09, 0.07, 0.27]);                                     // 後土除
      part(g, G('rail', () => new T.TorusGeometry(0.13, 0.014, 8, 16, PI)), chrome, [0, 0.72, -0.62], 1, [-PI / 2, 0, 0], 'shiny');
      part(g, box(), '#e63e3e', [0, 0.6, -0.725], [0.16, 0.06, 0.04], null, 'glow');
      [-1, 1].forEach(s => part(g, sph(), '#ffa63a', [s * 0.125, 0.585, -0.7], 0.026, null, 'glow'));
      part(g, box(), '#f4f4f0', [0, 0.47, -0.765], [0.16, 0.09, 0.012], [0.25, 0, 0]);                // 車牌
      part(g, box(), dark, [-0.1, 0.14, -0.1], [0.02, 0.24, 0.02], [0, 0, 0.5]);                      // 側柱
      g.userData = { type, seat: [0, 0.87, -0.22], lean: 0.2, feet: [[-0.095, 0.385, 0.2], [0.095, 0.385, 0.2]], grips: [[-0.27, 1.09, 0.245], [0.27, 1.09, 0.245]], pivot: [0, 0.46], steer: st, wheels };
    } else {
      const yaw = [];
      [[-0.5, 0.62], [0.5, 0.62]].forEach(p => { const yg = new T.Group(); yg.position.set(p[0], 0.25, p[1]); g.add(yg); wheel(yg, 0, 0, 0, 0.25, 0.17); yaw.push(yg); });
      [[-0.5, -0.62], [0.5, -0.62]].forEach(p => wheel(g, p[0], 0.25, p[1], 0.25, 0.17));
      part(g, box(), color, [0, 0.34, 0], [1.0, 0.16, 1.96], null, 'shiny');                          // 底盤
      part(g, box(), color, [0, 0.52, 0.66], [1.0, 0.3, 0.66], null, 'shiny'); part(g, sph(), color, [0, 0.5, 0.96], [0.5, 0.16, 0.1], null, 'shiny');   // 車頭
      part(g, sph(), color, [0, 0.64, 0.62], [0.42, 0.09, 0.36], null, 'shiny');                      // 引擎蓋隆起
      [[-1, 0.62], [1, 0.62], [-1, -0.62], [1, -0.62]].forEach(p => part(g, sph(), color, [p[0] * 0.47, 0.44, p[1]], [0.13, 0.19, 0.36], null, 'shiny'));   // 輪拱
      part(g, box(), color, [0, 0.52, -0.8], [1.0, 0.3, 0.38], null, 'shiny'); part(g, sph(), color, [0, 0.5, -0.97], [0.5, 0.15, 0.08], null, 'shiny');  // 車尾
      part(g, box(), '#fbf7ee', [0, 0.676, 0.66], [0.12, 0.012, 0.64]); part(g, box(), '#fbf7ee', [0, 0.676, -0.8], [0.12, 0.012, 0.37]);                 // 賽車條紋
      [-1, 1].forEach(s => {
        part(g, box(), color, [s * 0.47, 0.54, -0.14], [0.07, 0.26, 0.96], null, 'shiny');            // 車門
        part(g, box(), chrome, [s * 0.508, 0.58, -0.2], [0.012, 0.02, 0.1], null, 'shiny');
        part(g, box(), dark, [s * 0.505, 0.3, 0], [0.012, 0.06, 1.1]);
        part(g, sph(), '#fff6c0', [s * 0.33, 0.55, 0.995], [0.1, 0.075, 0.03], null, 'glow'); part(g, sph(), '#ffa63a', [s * 0.455, 0.47, 0.97], 0.03, null, 'glow');
        part(g, box(), '#e63e3e', [s * 0.34, 0.56, -0.995], [0.2, 0.07, 0.02], null, 'glow');
        part(g, box(), color, [s * 0.5, 0.74, 0.2], [0.03, 0.03, 0.1], null, 'shiny'); part(g, sph(), color, [s * 0.56, 0.76, 0.2], [0.05, 0.035, 0.03], null, 'shiny'); part(g, sph(), '#bfe6f2', [s * 0.56, 0.76, 0.184], [0.04, 0.027, 0.01], null, 'shiny');
        part(g, box(), '#c9a070', [s * 0.22, 0.46, -0.22], [0.36, 0.09, 0.38]); part(g, box(), '#c9a070', [s * 0.22, 0.72, -0.44], [0.36, 0.46, 0.09], [-0.14, 0, 0]); part(g, sph(), '#b88f60', [s * 0.22, 1.0, -0.475], [0.1, 0.07, 0.045]);   // 座椅
        part(g, cyl(), chrome, [s * 0.3, 0.3, -1.0], [0.03, 0.08, 0.03], [PI / 2, 0, 0], 'shiny');
      });
      part(g, box(), '#2a2228', [0, 0.425, -0.14], [0.88, 0.02, 0.9]);                                // 車內地板
      part(g, box(), '#2a2228', [0, 0.71, 0.3], [0.9, 0.12, 0.1]); part(g, box(), '#2a2228', [0, 0.5, -0.14], [0.08, 0.12, 0.5]);
      part(g, box(), dark, [0, 0.5, 1.0], [0.46, 0.12, 0.02]); [-0.03, 0, 0.03].forEach(y => part(g, box(), chrome, [0, 0.5 + y, 1.012], [0.42, 0.008, 0.01], null, 'shiny'));   // 水箱罩
      part(g, box(), chrome, [0, 0.3, 1.0], [1.04, 0.07, 0.06], null, 'shiny'); part(g, box(), chrome, [0, 0.3, -1.0], [1.04, 0.07, 0.06], null, 'shiny');   // 保險桿
      part(g, box(), '#f4f4f0', [0, 0.32, 1.035], [0.22, 0.08, 0.01]); part(g, box(), '#f4f4f0', [0, 0.44, -1.0], [0.22, 0.08, 0.01]);
      part(g, box(), '#bfe6f2', [0, 0.88, 0.36], [0.88, 0.32, 0.02], [-0.42, 0, 0], 'glass');         // 擋風玻璃
      part(g, box(), chrome, [0, 1.03, 0.295], [0.92, 0.025, 0.03], [-0.42, 0, 0], 'shiny');
      [-1, 1].forEach(s => part(g, box(), chrome, [s * 0.45, 0.88, 0.36], [0.025, 0.34, 0.03], [-0.42, 0, 0], 'shiny'));
      const sw = new T.Group(); sw.position.set(-0.22, 0.84, 0.1); sw.rotation.x = 0.43; g.add(sw);   // 方向盤
      const rim = new T.Group(); sw.add(rim);
      part(rim, torus(0.1, 0.014), dark, [0, 0, 0], 1); part(rim, box(), dark, [0, 0, 0], [0.2, 0.02, 0.012]); part(rim, box(), dark, [0, -0.05, 0], [0.02, 0.1, 0.012]); part(rim, cyl(), chrome, [0, 0, 0], [0.025, 0.02, 0.025], [PI / 2, 0, 0], 'shiny');
      part(g, cyl(), dark, [-0.22, 0.79, 0.21], [0.015, 0.24, 0.015], [-1.14, 0, 0]);
      g.userData = { type, seat: [-0.22, 0.61, -0.24], lean: -0.1, feet: [[-0.3, 0.5, 0.5], [-0.14, 0.5, 0.5]], grips: [[-0.315, 0.84, 0.1], [-0.125, 0.84, 0.1]], wc: [-0.22, 0.84, 0.1], wr: 0.095, sw: rim, yaw, wheels };
    }
    /* 配合人物的身材放大，座位、踏板、握把的座標一起換算；零件合併並加上描邊（定義在 chars.js） */
    const VS = 1.15, ud = g.userData, mul = a => a.map(x => Array.isArray(x) ? mul(x) : x * VS);
    g.scale.setScalar(VS); ['seat', 'feet', 'grips', 'pivot', 'wc'].forEach(k => { if (ud[k]) ud[k] = mul(ud[k]); }); if (ud.wr) ud.wr *= VS; wheels.forEach(w => { w.userData.r *= VS; });
    if (M.bake) M.bake(g, { ol: 0.01, toon: true });
    /* 車頭燈的光束與地上的光斑：合併之後才加，白天看不到，亮度由 M.setNight 控制 */
    const scoot = type === 'scooter', host = scoot ? ud.steer : g, tilt = scoot ? 0.52 : 0.27;
    ud.beams = (scoot ? [[0, 1.03, 0.0]] : [[-0.33, 0.55, 1.0], [0.33, 0.55, 1.0]]).map(p => { const b = new T.Mesh(beamGeo(), beamM); b.position.set(p[0], p[1], p[2]); b.rotation.x = -(PI / 2 - tilt); b.renderOrder = 3; host.add(b); return b; });
    const sp = new T.Mesh(G('spot', () => new T.CircleGeometry(1, 24)), spotM()); sp.rotation.x = -PI / 2; sp.position.set(0, 0.025, scoot ? 1.75 : 2.75); sp.scale.set(scoot ? 1.0 : 1.55, scoot ? 1.6 : 1.8, 1); sp.renderOrder = 2; host.add(sp); ud.beams.push(sp);
    return g;
  };
  const beamGeo = () => G('beam', () => {
    const L = 2.0, g = new T.ConeGeometry(0.4, L, 20, 1, true); g.translate(0, -L / 2, 0);
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = Math.pow(1 + p.getY(i) / L, 1.6); c[i * 3] = k; c[i * 3 + 1] = 0.9 * k; c[i * 3 + 2] = 0.62 * k; }   // 越遠越淡
    g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
  });
  const beamM = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, visible: false });
  let spotMat = null;
  const spotM = () => spotMat || (spotMat = new T.MeshBasicMaterial({ map: IT.Scn.glowDot(), color: '#ffe2a0', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, visible: false }));
  M.setNight = function (k) { beamM.opacity = 0.11 * k; beamM.visible = k > 0.02; if (spotMat) { spotMat.opacity = 0.6 * k; spotMat.visible = k > 0.02; } };

  /* ---------- 頭像：把角色模型算成一張圖，依角色與表情快取 ---------- */
  let pr = null; const cache = {};
  function backdrop(color) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), sh = IT.Art.shade;
    const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, sh(color, 0.62)); g.addColorStop(1, sh(color, 0.18)); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    c.translate(128, 150); c.fillStyle = 'rgba(255,255,255,.2)';
    for (let i = 0; i < 8; i++) { c.rotate(PI / 4); c.beginPath(); c.moveTo(0, 0); c.lineTo(-26, -260); c.lineTo(26, -260); c.fill(); }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
  }
  M.portrait = function (ci, mood) {
    const key = ci + (mood || 'normal'); if (cache[key]) return cache[key];
    try {
      if (!pr) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 256;
        const r = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
        const cam = new T.PerspectiveCamera(28, 1, 0.1, 50); cam.position.set(0.34, 1.92, 1.44); cam.lookAt(0.02, 1.835, 0);
        pr = { cv, r, cam };
      }
      const ch = D.CHARS[ci], sc = new T.Scene(), m = M.makeChar(ch, mood || 'normal'), key1 = new T.DirectionalLight('#fff6e6', 2.4);
      sc.background = backdrop(ch.color); sc.add(new T.HemisphereLight('#ffffff', '#a8927c', 1.9)); key1.position.set(-2.5, 4, 5); sc.add(key1);
      m.rotation.y = 0.08; sc.add(m);
      pr.r.render(sc, pr.cam);
      return cache[key] = pr.cv.toDataURL();
    } catch (err) { return null; }
  };
  const old2d = IT.Art.portrait;
  IT.Art.portrait = function (ci, mood, size) { return M.portrait(ci, mood) || old2d(ci, mood, size); };
})(window.IT);
