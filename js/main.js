/* 島嶼大亨 — 啟動，以及開發用的自動測試／截圖模式
   index.html?test=4        讓電腦自己打 4 局，結果寫進 #testout
   index.html?test=4&bot=1  同上，但走「真人」的操作流程並隨機按按鈕
   index.html?shot=game     快轉到第 25 天後停在玩家回合（另有 title、setup、stocks、bank、shop、hand、assets） */
(function (IT) {
  'use strict';
  const G = IT.G, UI = IT.UI, V = IT.View, D = IT.D, q = new URLSearchParams(location.search);
  IT.errs = []; IT.res = null; IT.done = false;
  function out() { document.getElementById('testout').textContent = JSON.stringify({ done: IT.done, errs: IT.errs, res: IT.res }); }
  IT.fail = function (e) {
    IT.errs.push(String((e && e.stack) || e)); out();
    if (q.has('test') || q.has('shot')) { let d = document.getElementById('errbadge'); if (!d) { d = document.createElement('div'); d.id = 'errbadge'; d.style.cssText = 'position:fixed;left:0;top:0;right:0;z-index:99;background:#b00020;color:#fff;font:14px monospace;padding:8px;white-space:pre-wrap'; document.body.appendChild(d); } d.textContent = IT.errs.length + ' 個錯誤\n' + IT.errs[0]; }
  };
  window.addEventListener('error', e => IT.fail(e.error || e.message));
  window.addEventListener('unhandledrejection', e => { if (e.reason !== G.ABORT) IT.fail(e.reason); });

  IT.toTitle = function () { G.spd = 1; G.demoState(); UI.showTitle(); };

  async function runTests(n, bot) {
    IT.res = [];
    if (q.has('spd')) { V.manual = true; let ft = 0; setInterval(() => V.step(ft += 16.7), 16); }
    D.MAPS.forEach(m => { const b = D.buildMap(m); if (b.errs.length) IT.errs.push(m.id + ': ' + b.errs.join('; ')); });
    for (let k = 0; k < n; k++) {
      await new Promise(res => {
        UI.bot = bot; G.spd = +q.get('spd') || 999;
        G.onEnd = rank => {
          IT.res.push({ map: k % D.MAPS.length, day: G.S.day, index: G.S.index, rank: rank.map(p => ({ n: p.name, out: p.out, worth: G.worth(p), lots: G.lotsOf(p).length, cash: p.cash, dep: p.dep, cards: p.cards.length })) });
          out(); res();
        };
        const cs = D.CHARS.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 2 + k % 3);
        G.newGame({ map: k % D.MAPS.length, players: cs.map(ci => ({ ci, name: D.CHARS[ci].name, ai: !bot })), cash: 20000, days: +q.get('days') || (k % 3 === 2 ? 150 : 60) });
      });
    }
    IT.done = true; out(); document.title = 'DONE';
  }
  /* 角色近看：?shot=chars&pose=stand|run|scooter|car&mood=happy&az=30&el=12&d=9&only=2&k=0.25&steer=0.3 */
  function charShot() {
    const T = THREE, M = IT.Models, cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:999';
    document.body.appendChild(cv); const W = window.innerWidth, H = window.innerHeight;
    const r = new T.WebGLRenderer({ canvas: cv, antialias: true }); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    const sc = new T.Scene(); sc.background = new T.Color('#cfeaf5'); sc.add(new T.HemisphereLight('#ffffff', '#7a9a78', 1.75));
    const sun = new T.DirectionalLight('#fff3d6', 2.5); sun.position.set(-6, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -8; sun.shadow.camera.right = 8; sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8; sc.add(sun);
    const gr = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: '#9ad67a' })); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; sc.add(gr);
    const pose = q.get('pose') || 'stand', mood = q.get('mood') || 'normal', only = q.has('only') ? +q.get('only') : -1, list = only >= 0 ? [only] : q.has('set') ? q.get('set').split(',').map(Number) : D.CHARS.map((_, i) => i);
    const gap = pose === 'car' ? 2.1 : pose === 'scooter' ? 1.5 : pose === 'run' ? 1.2 : 0.95, st = +q.get('steer') || 0;
    list.forEach((ci, n) => {
      const g = new T.Group(); g.position.x = (n - (list.length - 1) / 2) * gap; g.rotation.y = (+q.get('turn') || 0) * Math.PI / 180; sc.add(g);
      const c = M.makeChar(D.CHARS[ci], mood); g.add(c); let vu = null;
      if (pose === 'scooter' || pose === 'car') { const v = M.makeVehicle(pose, D.CHARS[ci].color); g.add(v); vu = v.userData; M.drive(v, st, 0); }
      for (let i = 0; i < 12; i++) M.pose(c, { mode: pose === 'run' ? 'run' : 'stand', k: q.has('k') ? +q.get('k') : 0.2 + n * 0.13, t: 1 + n, seed: n, veh: vu, steer: st, moving: pose !== 'stand', em: mood === 'normal' ? null : { kind: mood, k: 0.4 } });
    });
    const az = (+q.get('az') || 0) * Math.PI / 180, el = (q.has('el') ? +q.get('el') : 10) * Math.PI / 180, d = +q.get('d') || (list.length > 1 ? 10.5 : 5), ty = q.has('ty') ? +q.get('ty') : 1.15;
    const cam = new T.PerspectiveCamera(30, W / H, 0.1, 100); cam.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(0, ty, 0);
    r.render(sc, cam);
  }
  function shot(name) {
    if (name === 'chars') { charShot(); return; }
    if (name === 'title') { IT.toTitle(); return; }
    if (name === 'setup') { IT.toTitle(); UI.showSetup(); return; }
    G.spd = 999; G.stopDay = +q.get('day') || 25;
    G.onStop = function () {
      const S = G.S, p = S.players[S.cur];
      if (q.has('veh')) S.players.forEach((o, i) => { o.veh = D.VEH_ORDER[(i + 1) % 3]; o.dice = D.VEH[o.veh].dice; });
      if (q.has('same')) S.players.forEach(o => { o.pos = p.pos; V.place(o.id, o.pos); });
      p.ai = false; G.resume(); UI.say(S.log[0] || '');
      setTimeout(() => {
        if (q.has('boom')) { const n = S.lots.length; G.S.mines = [(p.pos + 1) % n, (p.pos + 3) % n]; p.bomb = 2; UI.refresh(); if (+q.get('boom') > 1) { G.spd = 1; V.boom((p.pos + 1) % n); } }
        if (q.has('fac')) { const ks = Object.keys(D.FAC), f = q.get('fac'); let n = 0; G.map.path.forEach(t => { if (t.kind !== 'big') return; const l = S.lots[t.i]; l.o = n % S.players.length; l.fac = D.FAC[f] ? f : ks[n % ks.length]; l.lv = q.has('lv') ? +q.get('lv') : 1 + (n + 3) % 4; if (!n && !q.has('look')) V.lookAt(t.lot.x, t.lot.y); n++; }); UI.refresh(); }   // 大型用地全部蓋上設施
        if (q.has('shops')) { G.map.path.forEach(t => { if (t.kind === 'lot' && t.i % 2) { const l = S.lots[t.i]; l.o = (t.i >> 1) % S.players.length; l.lv = 1; l.fac = null; l.shop = true; } }); UI.refresh(); }   // 一半的土地開成連鎖店
        if (q.has('zoom')) V.zoom(+q.get('zoom'));
        if (q.has('rot')) V.rotate(+q.get('rot'));
        if (q.has('over')) V.overview();
        if (q.has('look')) { const a = q.get('look').split(','); V.lookAt(+a[0], +a[1]); }
        V.snap();
        if (name === 'end') UI.end(S.players.slice().sort((a, b) => G.worth(b) - G.worth(a))).catch(() => {});
        else if (name === 'dice') { G.spd = 1; V.diceHold = true; V.rollDice([2, 5, 6]).catch(() => {}); }
        else if (name === 'garage') G.garage(p).catch(() => {});
        else if (name === 'deed' && q.has('shops')) V.onTile(G.map.path.find(t => G.isShop(t.i)).i);
        else if (name === 'deed') { let own = -1; for (let i = 0; i < S.lots.length; i++) if (S.lots[i] && S.lots[i].o >= 0 && (own < 0 || S.lots[i].lv > S.lots[own].lv)) own = i; if (own >= 0) V.onTile(own); }
        else if (name === 'pick') { const b = G.map.path.find(t => t.kind === 'big'); S.lots[b.i] = { o: p.id, lv: 0, fac: null, boost: 0 }; p.pos = q.has('ext') ? b.ext : b.i; V.place(p.id, p.pos); G.land(p).catch(() => {}); }   // 大型用地的設施選單（&ext=1：站在第二格路上）
        else if (name === 'fx') { G.spd = 1; V.emote(0, 'happy'); V.emote(1, 'sad'); V.say(0, '收到過路費 $2,400', 'happy'); V.coins(1, 0); V.fireworks(true); }
        else if (UI[name]) { if (q.has('short')) { p.cash += 60000; G.shortStock(p, 1, 5); G.shortStock(p, 3, 2); UI.refresh(); } UI[name](p).catch(() => {}); }
      }, 400);
    };
    G.newGame({ map: +q.get('map') || 0, players: [0, 1, 2, 3].map(ci => ({ ci, name: D.CHARS[ci].name, ai: true })), cash: 20000, days: 0 });
  }

  V.init(document.getElementById('map'));
  if (q.has('tod')) V.forceTod = +q.get('tod');   // 0 日出、0.3 正午、0.62 夕陽、0.85 深夜
  if (V.failed) { const d = document.createElement('div'); d.id = 'glfail'; d.textContent = '這個瀏覽器沒辦法開啟 WebGL，3D 畫面顯示不出來。請改用新版 Chrome 或 Edge，並在瀏覽器設定裡開啟「硬體加速」。'; document.body.appendChild(d); }
  UI.init();
  if (q.has('test')) runTests(+q.get('test') || 2, q.has('bot'));
  else if (q.has('shot')) shot(q.get('shot'));
  else IT.toTitle();
})(window.IT);
