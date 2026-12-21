/* 島嶼大亨 — 介面：畫面切換、資訊列、玩家面板、各種視窗 */
(function (IT) {
  'use strict';
  const D = IT.D, A = IT.Art, V = IT.View, Snd = IT.Snd, fmt = IT.fmt;
  const UI = IT.UI = { bot: false };
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rnd = Math.random, pickR = a => a[Math.floor(rnd() * a.length)];
  const fast = () => IT.G.spd >= 99;
  const now = v => IT.G.guard(Promise.resolve(v));
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function btn(label, cls, fn) { const b = el('button', 'btn ' + (cls || '')); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { Snd.play('click'); fn(); }); return b; }

  let actRes = null, actP = null, chain = Promise.resolve(), cur = null, bub = {}, overview = false, lastCash = {}, flash = {};

  /* ---------- 視窗（一次只開一個，後來的排隊） ---------- */
  function modal(build) {
    const g = IT.G.gen;
    const pr = chain.then(() => new Promise(res => {
      if (g !== IT.G.gen) return;
      const m = $('modal'), me = {}; cur = me; m.innerHTML = '';
      m.appendChild(build(v => { if (cur !== me) return; cur = null; m.hidden = true; m.innerHTML = ''; res(v); }));
      m.hidden = false;
    }));
    chain = pr.catch(() => {});
    return IT.G.guard(pr);
  }
  function win(title, o) {
    o = o || {};
    const w = el('div', 'win' + (o.wide ? ' wide' : '') + (o.news ? ' news' : '')), h = el('div', 'win-h'), b = el('div', 'win-b'), f = el('div', 'win-f');
    h.textContent = title; w.appendChild(h); w.appendChild(b); w.appendChild(f);
    return { w, b, f };
  }
  UI.reset = function () {
    cur = null; chain = Promise.resolve(); actRes = null; bub = {}; lastCash = {}; flash = {};
    $('modal').hidden = true; $('modal').innerHTML = ''; $('pickhint').hidden = true; $('dicebox').hidden = true;
    V.resolvePick(null);
  };
  UI.modalOpen = () => !$('modal').hidden;

  UI.ask = function (o) {
    if (UI.bot) return now(pickR(o.options.filter(x => !x.disabled)).value);
    return modal(close => {
      const { w, b, f } = win(o.title, o);
      if (o.deed != null) b.appendChild(el('div', 'deedwrap', deed(o.deed)));
      else if (o.ch != null) { const img = el('img', 'por big'); img.alt = ''; img.src = A.portrait(o.ch, o.mood || 'normal', 160); b.appendChild(img); }
      const t = el('div', 'txt'); t.textContent = o.text || ''; b.appendChild(t);
      if (o.row) f.classList.add('row'); if (o.options.some(x => x.desc)) f.classList.add('col');
      o.options.forEach(x => { const bt = btn(x.label, x.primary ? 'primary' : '', () => close(x.value)); if (x.desc) { const s = el('small'); s.textContent = x.desc; bt.appendChild(s); } bt.disabled = !!x.disabled; f.appendChild(bt); });
      setTimeout(() => { const p = f.querySelector('.primary') || f.querySelector('button'); if (p) p.focus(); }, 40);
      return w;
    });
  };

  /* ---------- 訊息 ---------- */
  UI.say = function (t) {
    if (fast()) return;
    $('ticker').textContent = t;
    $('log').innerHTML = IT.G.S.log.slice(0, 40).map(x => '<li>' + esc(x) + '</li>').join('');
  };
  UI.ticker = function (t) { $('news').textContent = '快報：' + t; };
  UI.banner = function (text, ci) {
    if (fast()) return;
    const b = $('banner'); b.innerHTML = (ci != null ? '<img alt="" src="' + A.portrait(ci, 'normal', 96) + '">' : '') + '<span>' + esc(text) + '</span>';
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  };
  UI.bubble = function (p, text, mood) {
    if (fast()) return;
    bub[p.id] = { text, mood: mood || 'normal', until: Date.now() + 2400 }; V.say(p.id, text, mood); UI.refresh(); setTimeout(UI.refresh, 2500);
  };

  /* ---------- 常駐介面 ---------- */
  function dock() {
    const on = !!actRes, p = actP;
    $('btnRoll').disabled = !on;
    $('btnRoll').textContent = on && p ? (p.warp >= 0 ? '搭船出發' : p.stay ? '原地停留' : p.fixed ? '走 ' + p.fixed + ' 步' : '擲骰子') : '擲骰子';
    const mx = p ? D.VEH[p.veh].dice : 1; if (p && p.dice > mx) p.dice = mx;
    $('btnDice').disabled = !on || mx < 2; $('btnDice').textContent = (p ? p.dice : 1) + ' 顆骰';
    $('btnCards').disabled = !on; $('btnCards').textContent = '道具' + (on && p ? ' ' + p.cards.length : '');
    $('btnStocks').disabled = !on; $('btnAssets').disabled = !on;
  }
  UI.refresh = function () {
    const G = IT.G, S = G.S; if (!S || fast() || $('hud').hidden) return;
    const wk = Math.floor((S.day - 1) / 7) + 1, dow = (S.day - 1) % 7;
    $('date').textContent = '第 ' + wk + ' 週・週' + D.WEEK[dow];
    $('daycount').textContent = '第 ' + S.day + ' 天' + (S.opt.days ? ' / ' + S.opt.days : '');
    $('idx').textContent = '物價 ×' + S.index.toFixed(1);
    $('pot').textContent = '彩券獎金 ' + fmt(S.jackpot);
    $('btnSpeed').textContent = '速度 ' + G.spd + '×';
    $('btnMusic').textContent = '音樂：' + (Snd.musOn ? '開' : '關');
    $('btnSfx').textContent = '音效：' + (Snd.sfxOn ? '開' : '關');
    const tnow = Date.now();
    S.players.forEach(p => { const m = p.cash + p.dep, d = m - lastCash[p.id]; if (lastCash[p.id] != null && d && !p.out) { flash[p.id] = { d, until: tnow + 1400 }; setTimeout(UI.refresh, 1450); } lastCash[p.id] = m; });
    $('players').innerHTML = S.players.map(p => {
      const ch = D.CHARS[p.ci], b = bub[p.id], on = b && b.until > Date.now(), tags = [], fl = flash[p.id] && flash[p.id].until > tnow ? flash[p.id].d : 0;
      if (p.bomb > 0) tags.push('<span class="tag bad">定時炸彈・再 ' + p.bomb + ' 回合爆炸</span>');
      if (p.spirit) { const s = D.SPIRITS[p.spirit.id]; tags.push('<span class="tag ' + (s.good ? 'good' : 'bad') + '">' + s.name + '・' + s.desc + '（' + p.spirit.d + ' 天）</span>'); }
      if (p.veh && p.veh !== 'walk' && !p.out) tags.push('<span class="tag veh">' + D.VEH[p.veh].name + '・最多 ' + D.VEH[p.veh].dice + ' 顆骰</span>');
      if (p.skip > 0) tags.push('<span class="tag bad">暫停 ' + p.skip + ' 回合</span>');
      if (p.slow > 0) tags.push('<span class="tag bad">泥巴靴 ' + p.slow + '</span>');
      if (p.dir < 0) tags.push('<span class="tag">逆向</span>');
      if (p.loan > 0) tags.push('<span class="tag bad">貸款 ' + fmt(p.loan) + '</span>');
      if (IT.G.tk(p).length) tags.push('<span class="tag">彩券 ' + IT.G.tk(p).slice().sort((a, b) => a - b).join('、') + ' 號</span>');
      return '<div class="pc' + (p.id === S.cur && !S.over ? ' cur' : '') + (p.out ? ' out' : '') + '" data-id="' + p.id + '" style="--pc:' + ch.color + '">' +
        '<img class="por" alt="" src="' + A.portrait(p.ci, p.out ? 'sad' : on ? b.mood : 'normal', 96) + '">' +
        '<div class="pi"><div class="pn"><b>' + esc(p.name) + '</b>' + (p.ai ? '<i>電腦</i>' : '') + '</div>' +
        (p.out ? '<div class="pm">破產</div>' : '<div class="pm">' + fmt(p.cash) + (fl ? '<span class="delta ' + (fl > 0 ? 'gain' : 'loss') + '">' + (fl > 0 ? '+' : '−') + fmt(Math.abs(fl)) + '</span>' : '') + '</div><div class="ps">存款 ' + fmt(p.dep) + '・點數 ' + p.pts + '</div><div class="ps">道具 ' + p.cards.length + '・總資產 ' + fmt(G.worth(p)) + '</div>') +
        '<div class="tags">' + tags.join('') + '</div></div>' + (on ? '<div class="bubble">' + esc(b.text) + '</div>' : '') + '</div>';
    }).join('');
    drawMini(); dock();
  };
  UI.waitAction = function (p) {
    if (UI.bot) { const r = rnd(); return now(r < 0.55 ? 'roll' : r < 0.75 ? 'cards' : r < 0.9 ? 'stocks' : 'assets'); }
    actP = p; const pr = new Promise(res => { actRes = res; }); dock(); return IT.G.guard(pr);
  };
  function act(name) { if (!actRes || UI.modalOpen()) return; const r = actRes; actRes = null; dock(); r(name); }

  /* ---------- 骰子 ---------- */
  function dieHTML(v) { const on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[v]; let h = '<div class="die">'; for (let i = 0; i < 9; i++) h += '<i' + (on.indexOf(i) >= 0 ? ' class="on"' : '') + '></i>'; return h + '</div>'; }
  UI.dice = function (n) {
    const vals = []; for (let i = 0; i < n; i++) vals.push(1 + Math.floor(rnd() * 6));
    if (fast()) return now(vals);
    Snd.play('dice');
    return V.rollDice(vals).then(() => {
      if (vals.length > 1) { const d = el('div', 'dicesum'); d.textContent = '= ' + vals.reduce((a, b) => a + b, 0); document.body.appendChild(d); setTimeout(() => d.remove(), 1300); }
      return vals;
    });
  };

  /* ---------- 地圖選格、選人、選股 ---------- */
  UI.pickTile = function (hint, okFn) {
    const pr = V.pickTile(okFn);
    if (UI.bot) { const o = V.pickOptions(); V.resolvePick(o.length && rnd() < 0.85 ? pickR(o) : null); return IT.G.guard(pr); }
    $('pickText').textContent = hint; $('pickhint').hidden = false;
    return IT.G.guard(pr.then(v => { $('pickhint').hidden = true; V.follow(IT.G.S.cur); return v; }));
  };
  UI.pickPlayer = function (title, text, list) {
    const G = IT.G;
    return UI.ask({ title, text, options: list.map(o => ({ label: o.name, desc: '總資產 ' + fmt(G.worth(o)) + '・道具 ' + o.cards.length + (o.spirit ? '・' + D.SPIRITS[o.spirit.id].name : ''), value: o.id })).concat([{ label: '取消', value: -1 }]) }).then(v => v < 0 ? null : v);
  };
  UI.pickStock = function (title, text) {
    const S = IT.G.S;
    return UI.ask({ title, text, options: D.STOCKS.map((s, i) => ({ label: s.name, desc: s.sec + '・現價 ' + S.stocks[i].price.toFixed(1), value: i })).concat([{ label: '取消', value: -1 }]) }).then(v => v < 0 ? null : v);
  };

  /* ---------- 道具 ---------- */
  function cardHTML(id, foot, dim) { const c = D.CARDS[id]; return '<button type="button" class="card cat-' + c.cat + (dim ? ' dim' : '') + '" data-id="' + id + '"><span class="seal">' + c.g + '</span><b>' + c.name + '</b><small>' + c.desc + '</small><em>' + foot + '</em></button>'; }
  UI.hand = function (p) {
    if (UI.bot) return now(p.cards.length && rnd() < 0.8 ? Math.floor(rnd() * p.cards.length) : null);
    return modal(close => {
      const { w, b, f } = win(p.name + ' 的道具', { wide: 1 });
      if (!p.cards.length) b.appendChild(el('div', 'txt', '手上沒有道具。走到雜貨舖可以用點數換。'));
      else {
        const g = el('div', 'cards', p.cards.map((id, k) => cardHTML(id, D.CATS[D.CARDS[id].cat], !!IT.G.usable(p, id)).replace('data-id', 'data-k="' + k + '" data-id')).join(''));
        g.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) { Snd.play('click'); close(+c.dataset.k); } });
        b.appendChild(g);
      }
      f.appendChild(btn('先不用', '', () => close(null)));
      return w;
    });
  };
  UI.shop = function (p) {
    const G = IT.G;
    if (UI.bot) { const can = D.SHOP_IDS.filter(id => G.cardCost(p, id) <= p.pts); if (can.length && rnd() < 0.7) G.buyCard(p, pickR(can)); return now(0); }
    return modal(close => {
      const { w, b, f } = win('雜貨舖', { wide: 1 }), head = el('div', 'txt'), g = el('div', 'cards'), msg = el('div', 'msg');
      function draw() {
        head.textContent = p.name + ' 有 ' + p.pts + ' 點，手上 ' + p.cards.length + ' / ' + D.HAND + ' 張。點卡片就換一張。' + (D.CHARS[p.ci].perk.id === 'haggle' ? '（殺價高手：七折）' : '');
        g.innerHTML = D.SHOP_IDS.map(id => cardHTML(id, G.cardCost(p, id) + ' 點', G.cardCost(p, id) > p.pts || p.cards.length >= D.HAND)).join('');
      }
      g.addEventListener('click', e => { const c = e.target.closest('.card'); if (!c) return; const err = G.buyCard(p, c.dataset.id); msg.textContent = err || '換到了' + D.CARDS[c.dataset.id].name + '。'; if (!err) Snd.play('buy'); draw(); UI.refresh(); });
      draw(); b.appendChild(head); b.appendChild(g); b.appendChild(msg);
      f.appendChild(btn('離開', 'primary', () => close(0)));
      return w;
    });
  };

  /* ---------- 銀行 ---------- */
  UI.bank = function (p) {
    const G = IT.G;
    if (UI.bot) { const k = pickR(['dep', 'wd', 'loan', 'repay']); G.bankOp(p, k, Math.floor(rnd() * 50) * 100); return now(0); }
    return modal(close => {
      const { w, b, f } = win('島嶼銀行'), head = el('div', 'txt'), rows = el('div', 'bank');
      const defs = [['dep', '存入', () => p.cash, '把現金存起來，每週有 2% 利息，也不會被抽稅。'], ['wd', '提出', () => p.dep, '把存款領成現金。'], ['loan', '借款', () => G.loanCap(p), '每週 4% 利息，會滾入本金。'], ['repay', '還款', () => Math.min(p.loan, p.cash), '用現金還貸款。']];
      function draw() {
        head.textContent = p.name + '・現金 ' + fmt(p.cash) + '・存款 ' + fmt(p.dep) + (p.loan ? '・貸款 ' + fmt(p.loan) : '');
        rows.innerHTML = '';
        defs.forEach(d => {
          const max = Math.floor(d[2]() / 100) * 100, r = el('div', 'bankrow'), lab = el('label', '', '<b>' + d[1] + '</b><small>' + d[3] + '</small>'), sl = el('input'), out = el('output'), go = btn(d[1], 'small', () => { G.bankOp(p, d[0], +sl.value); Snd.play('coin'); draw(); UI.refresh(); });
          sl.type = 'range'; sl.min = 0; sl.max = max; sl.step = 100; sl.value = d[0] === 'dep' || d[0] === 'repay' ? max : 0; sl.id = 'bank-' + d[0]; lab.htmlFor = sl.id;
          const upd = () => { out.textContent = fmt(+sl.value); go.disabled = +sl.value <= 0; };
          sl.addEventListener('input', upd); upd(); sl.disabled = max <= 0;
          r.appendChild(lab); r.appendChild(sl); r.appendChild(out); r.appendChild(go); rows.appendChild(r);
        });
      }
      draw(); b.appendChild(head); b.appendChild(rows);
      f.appendChild(btn('離開銀行', 'primary', () => close(0)));
      return w;
    });
  };

  /* ---------- 股市 ---------- */
  function spark(cv, hist, up) {
    const k = cv.getContext('2d'), w = cv.width, h = cv.height, lo = Math.min.apply(null, hist), hi = Math.max.apply(null, hist), sp = hi - lo || 1;
    k.clearRect(0, 0, w, h); k.beginPath();
    hist.forEach((v, i) => { const x = 2 + i * (w - 4) / Math.max(1, hist.length - 1), y = h - 3 - (v - lo) / sp * (h - 6); if (i) k.lineTo(x, y); else k.moveTo(x, y); });
    k.lineWidth = 2; k.strokeStyle = up ? '#d9363e' : '#17803f'; k.stroke();
  }
  UI.stocks = function (p) {
    const G = IT.G, S = G.S;
    if (UI.bot) { const i = Math.floor(rnd() * D.STOCKS.length), r = rnd(), n = 1 + Math.floor(rnd() * 3); if (r < 0.3) G.buyStock(p, i, n); else if (r < 0.5) G.sellStock(p, i, 1); else if (r < 0.8) G.shortStock(p, i, n); else G.coverStock(p, i, 999); return now(0); }
    return modal(close => {
      const { w, b, f } = win('島嶼證券交易所', { wide: 1 }), head = el('div', 'txt'), rule = el('div', 'txt srule'), tb = el('div', 'stocks'), msg = el('div', 'msg');
      const sh = G.shp(p), ops = (a, i, ns, on) => '<span class="ops' + (a === 'x' || a === 'c' ? ' sho' : '') + '">' + ns.map(n => '<button type="button" data-a="' + a + '" data-i="' + i + '" data-n="' + n + '"' + (on ? '' : ' disabled') + '>' + (n > 99 ? '全部' : n) + '</button>').join('') + '</span>';
      w.classList.add('xwide');
      rule.textContent = '一張 100 股。作多每週配息 1.5%。放空要先押一筆等於成交金額的保證金，回補時拿回保證金加上價差（跌了賺、漲了賠，最多賠光保證金）；放空每週付 ' + (D.SHORT_FEE * 100).toFixed(1) + '% 借券費，股價漲到放空均價的 ' + D.SHORT_CALL + ' 倍會被強制回補。同一家公司不能同時作多又放空。每天漲跌停 ' + D.STK_LIMIT * 100 + '%。';
      function draw() {
        head.textContent = p.name + '・可用資金 ' + fmt(G.funds(p)) + '（現金 ' + fmt(p.cash) + ' + 存款 ' + fmt(p.dep) + '）・持股市值 ' + fmt(G.stockVal(p)) + '・放空部位 ' + fmt(G.shortVal(p));
        tb.innerHTML = '<div class="srow shead"><span>公司</span><span>股價</span><span>漲跌</span><span>近 30 天</span><span>部位</span><span>買進</span><span>賣出</span><span>放空</span><span>回補</span></div>' +
          D.STOCKS.map((d, i) => {
            const s = S.stocks[i], up = s.chg >= 0, m = sh[i], n = p.stk[i] || m, pl = m ? (p.shc[i] - s.price) / p.shc[i] * 100 : n ? (s.price - p.cost[i]) / p.cost[i] * 100 : 0;
            return '<div class="srow"><span><b>' + d.name + '</b><small>' + d.sec + (s.force > 0 ? '・消息面' + (s.dir > 0 ? '看漲' : '看跌') : '') + '</small></span><span class="num">' + s.price.toFixed(1) + '</span><span class="num ' + (up ? 'up' : 'down') + '">' + (up ? '▲' : '▼') + Math.abs(s.chg * 100).toFixed(1) + '%</span><span><canvas width="96" height="30" data-i="' + i + '"></canvas></span>' +
              '<span class="num">' + (n ? (m ? '空 ' : '') + n + ' 張<small class="' + (pl >= 0 ? 'up' : 'down') + '">' + (pl >= 0 ? '+' : '') + pl.toFixed(0) + '%</small>' : '—') + '</span>' +
              ops('b', i, [1, 5, 20], !m) + ops('s', i, [1, 999], p.stk[i] > 0) + ops('x', i, [1, 5, 20], !p.stk[i]) + ops('c', i, [1, 999], m > 0) + '</div>';
          }).join('');
        tb.querySelectorAll('canvas').forEach(cv => { const s = S.stocks[+cv.dataset.i]; spark(cv, s.hist, s.hist[s.hist.length - 1] >= s.hist[0]); });
      }
      tb.addEventListener('click', e => {
        const t = e.target.closest('button'); if (!t) return;
        const i = +t.dataset.i, a = t.dataset.a, n = Math.min(+t.dataset.n, a === 's' ? p.stk[i] : a === 'c' ? sh[i] : 999), c0 = a === 's' ? p.cost[i] : p.shc[i];
        const err = (a === 'b' ? G.buyStock : a === 's' ? G.sellStock : a === 'x' ? G.shortStock : G.coverStock)(p, i, n);
        let t2 = '';
        if (!err) {
          const ex = G.lastFill, gain = Math.round((a === 's' ? ex - c0 : c0 - ex) * 100 * n);
          t2 = { b: '買進', s: '賣出', x: '放空', c: '回補' }[a] + ' ' + n + ' 張' + D.STOCKS[i].name + '，成交均價 ' + ex.toFixed(2);
          if (a === 'x') t2 += '，押保證金 ' + fmt(Math.round(ex * 100 * n));
          if (a === 's' || a === 'c') t2 += '，' + (gain >= 0 ? '賺 ' : '賠 ') + fmt(Math.abs(gain));
          t2 += '。';
        }
        msg.textContent = err || t2; Snd.play(err ? 'bad' : 'coin'); draw(); UI.refresh();
      });
      draw(); b.appendChild(head); b.appendChild(tb); b.appendChild(msg); b.appendChild(rule);
      f.appendChild(btn('離開交易所', 'primary', () => close(0)));
      return w;
    });
  };

  /* ---------- 資產總覽 ---------- */
  UI.assets = function (p) {
    const G = IT.G, S = G.S;
    if (UI.bot) return now(0);
    return modal(close => {
      const { w, b, f } = win(p.name + ' 的資產', { wide: 1 }), lots = G.lotsOf(p);
      let h = '<p class="txt"><b>' + D.CHARS[p.ci].kind + '・' + D.CHARS[p.ci].job + '</b>　能力「' + D.CHARS[p.ci].perk.name + '」：' + D.CHARS[p.ci].perk.desc + '</p>';
      h += '<div class="sum"><div><small>現金</small><b>' + fmt(p.cash) + '</b></div><div><small>存款</small><b>' + fmt(p.dep) + '</b></div><div><small>房地產</small><b>' + fmt(G.propVal(p)) + '</b></div><div><small>股票</small><b>' + fmt(G.stockVal(p) + G.shortVal(p)) + '</b></div><div><small>貸款</small><b>' + fmt(-p.loan) + '</b></div><div class="tot"><small>總資產</small><b>' + fmt(G.worth(p)) + '</b></div></div>';
      h += '<h4>土地（' + lots.length + ' 塊）</h4>';
      h += lots.length ? '<div class="tbl"><div class="trow thead"><span>地點</span><span>建築</span><span>現值</span><span>過路費</span></div>' + lots.map(i => '<div class="trow"><span>' + G.map.path[i].name + '</span><span>' + G.lvName(i) + (S.lots[i].boost > 0 ? '・花燈' : '') + '</span><span class="num">' + fmt(G.value(i)) + '</span><span class="num">' + fmt(G.rent(i)) + '</span></div>').join('') + '</div>' : '<p class="txt">還沒有土地。</p>';
      const sh = G.shp(p), held = D.STOCKS.map((d, i) => p.stk[i] ? d.name + ' ' + p.stk[i] + ' 張' : sh[i] ? d.name + ' 放空 ' + sh[i] + ' 張' : '').filter(Boolean);
      h += '<h4>股票</h4><p class="txt">' + (held.length ? held.join('、') : '沒有持股。') + '</p>';
      h += '<h4>收支</h4><p class="txt">累計收入 ' + fmt(p.st.in) + '・累計支出 ' + fmt(p.st.out) + '</p>';
      b.innerHTML = h; f.appendChild(btn('關閉', 'primary', () => close(0)));
      return w;
    });
  };

  /* ---------- 彩券、釣魚 ---------- */
  UI.lottery = function (p, cost) {
    const S = IT.G.S, o = [], mine = IT.G.tk(p), left = D.LOTTO_MAX - mine.length;
    for (let n = 1; n <= 12; n++) if (mine.indexOf(n) < 0) o.push({ label: String(n), value: n });
    o.push({ label: mine.length ? '買好了' : '不買', value: 0 });
    return UI.ask({ title: '彩券行', ch: p.ci, row: 1, text: '獎金池 ' + fmt(S.jackpot) + '，每週結算時從 1 到 12 開出一個號碼。\n一張 ' + fmt(cost) + '，每人每期最多 ' + D.LOTTO_MAX + ' 張，號碼不能重複。' + (mine.length ? '\n你這一期已經有 ' + mine.slice().sort((a, b) => a - b).join('、') + ' 號，還能再買 ' + left + ' 張。' : ''), options: o });
  };
  UI.fishing = function (p) {
    if (UI.bot) return now(rnd());
    return modal(close => {
      const { w, b, f } = win('釣魚場'), track = el('div', 'fish'), mk = el('div', 'fishmk'), t0 = performance.now();
      b.appendChild(el('div', 'txt', esc(p.name) + '，看準浮標漂到正中間的時候收竿。越接近中間，釣到的魚越大。'));
      track.appendChild(el('div', 'fishzone')); track.appendChild(mk); b.appendChild(track);
      let x = 0, live = true;
      (function loop() { if (!live) return; x = 0.5 + 0.5 * Math.sin((performance.now() - t0) / 330); mk.style.left = (x * 100) + '%'; requestAnimationFrame(loop); })();
      f.appendChild(btn('收竿！', 'primary', () => { live = false; close(Math.max(0, 1 - Math.abs(x - 0.5) * 2.4)); }));
      return w;
    });
  };

  /* ---------- 結算畫面 ---------- */
  UI.end = function (rank) {
    const G = IT.G;
    if (fast() || UI.bot) return now(0);
    return modal(close => {
      const { w, b, f } = win('遊戲結束', { wide: 1 }), top = rank[0];
      b.innerHTML = '<div class="winner"><img class="por huge" alt="" src="' + A.portrait(top.ci, 'happy', 200) + '"><div><h3>' + esc(top.name) + ' 獲勝</h3><p>「' + D.CHARS[top.ci].lines.win[0] + '」</p></div></div>' +
        '<div class="tbl"><div class="trow thead"><span>名次</span><span>玩家</span><span>總資產</span><span>土地</span><span>累計收入</span></div>' +
        rank.map((p, k) => '<div class="trow"><span>' + (k + 1) + '</span><span>' + esc(p.name) + '</span><span class="num">' + (p.out ? '破產' : fmt(G.worth(p))) + '</span><span class="num">' + G.lotsOf(p).length + '</span><span class="num">' + fmt(p.st.in) + '</span></div>').join('') + '</div>' + awards(rank);
      f.appendChild(btn('回到標題', 'primary', () => close(0)));
      return w;
    });
  };

  /* ---------- 地契、獎項、小地圖 ---------- */
  function deed(i) {
    const G = IT.G, S = G.S, t = G.map.path[i], l = S.lots[i], big = t.kind === 'big', c = big ? '#f2a71b' : D.DCOLORS[t.d % 12];
    let h = '<div class="deed" style="--dc:' + c + '"><div class="deed-h"><small>' + (big ? '大型用地' : esc(G.map.def.dist[t.d][0])) + '</small><b>' + esc(t.name) + '</b></div><div class="deed-b">' +
      '<div class="deed-r"><span>地價</span><b>' + fmt(G.price(i)) + '</b></div><div class="deed-r"><span>蓋到下一級</span><b>' + (G.isShop(i) ? '不能加蓋' : l.lv >= G.maxLv(i) ? '已蓋滿' : fmt(G.upCost(i)) + (big && !l.fac ? ' 起' : '')) + '</b></div>' +
      '<div class="deed-r"><span>持有人</span><b>' + (l.o >= 0 ? esc(S.players[l.o].name) : '無') + '</b></div>';
    if (G.isShop(i)) {
      const ns = G.shopCount(l.o), rows = []; for (let k = 1; k <= Math.max(6, ns); k++) rows.push('<div' + (k === ns ? ' class="on"' : '') + '><span>全島 ' + k + ' 家</span><b>' + fmt(G.chainRent(k)) + '</b></div>');
      h += '<div class="deed-lv">' + rows.join('') + '</div><p>連鎖店：過路費看持有人全島開了幾家（現在 ' + ns + ' 家），不算同一條街的加成，也不能再加蓋。</p>';
    } else if (!big) {
      let tot = 0; G.map.path.forEach(x => { if (x.kind === 'lot' && x.d === t.d) tot++; });
      const n = G.streetCount(i);
      h += '<div class="deed-lv">' + D.LV.map((nm, lv) => '<div' + (l.o >= 0 && l.lv === lv ? ' class="on"' : '') + '><span>' + nm + '</span><b>' + fmt(G.rentLv(i, lv)) + '</b></div>').join('') + '</div>';
      h += '<p>' + (l.o >= 0 ? '持有人在這條街有 ' + n + ' / ' + tot + ' 塊' + (n > 1 ? '，過路費 ×' + (1 + 0.5 * (n - 1)) : '') + '。' : '這條街共 ' + tot + ' 塊，同一人每多一塊，過路費加五成。') + '</p>';
    } else {
      h += '<div class="deed-lv">' + (l.o >= 0 && l.fac ? [1, 2, 3, 4].map(lv => '<div' + (l.lv === lv ? ' class="on"' : '') + '><span>' + lv + ' 級' + D.FAC[l.fac].name + '</span><b>' + fmt(G.rentLv(i, lv)) + '</b></div>').join('')
        : Object.keys(D.FAC).map(k => '<div><span>' + D.FAC[k].name + ' 1 級</span><b>' + fmt(G.rentLv(i, 1, k)) + '</b></div>').join('')) + '</div>';
      h += '<p>' + (l.fac ? D.FAC[l.fac].desc : '可以蓋旅館、商場、研究所、公園或加油站，最高 4 級，越高級建造費越貴。') + '</p>';
    }
    return h + '</div></div>';
  }
  function awards(rank) {
    const G = IT.G, S = G.S, live = rank.filter(p => !p.out), out = [];
    [['大地主', '土地最多', p => G.lotsOf(p).length, v => v + ' 塊'], ['收租王', '累計收入最高', p => p.st.in, fmt], ['建築師', '蓋得最高', p => G.lotsOf(p).reduce((s, i) => s + S.lots[i].lv, 0), v => '共 ' + v + ' 級'], ['股神', '股票部位最大', p => G.stockVal(p) + G.shortVal(p), fmt], ['集點達人', '點數最多', p => p.pts, v => v + ' 點']].forEach(a => {
      const b = live.slice().sort((x, y) => a[2](y) - a[2](x))[0]; if (b && a[2](b) > 0) out.push('<div class="award"><b>' + a[0] + '</b><span>' + esc(b.name) + '</span><small>' + a[1] + '・' + a[3](a[2](b)) + '</small></div>');
    });
    return out.length ? '<h4>獎項</h4><div class="awards">' + out.join('') + '</div>' : '';
  }
  function miniGeo(m, w, h) { const s = Math.min(w / m.cols, h / m.rows); return { s, ox: (w - m.cols * s) / 2, oy: (h - m.rows * s) / 2 }; }
  function drawMini() {
    const G = IT.G, S = G.S, m = G.map, cv = $('minimap'); if (!m || !S) return;
    const k = cv.getContext('2d'), w = cv.width, h = cv.height, g = miniGeo(m, w, h), s = g.s;
    k.clearRect(0, 0, w, h);
    m.cells.forEach(q => { if (!q.land) return; k.fillStyle = q.deco === 'water' ? '#7fd0e6' : q.deco === 'hill' ? '#6fae5c' : q.sand && q.path < 0 ? '#f1e0b0' : '#9bd67c'; k.fillRect(g.ox + q.x * s, g.oy + q.y * s, s + 0.6, s + 0.6); });
    m.path.forEach(t => {
      const l = S.lots[t.kind === 'ext' ? t.of : t.i], x = g.ox + t.x * s, y = g.oy + t.y * s;
      k.fillStyle = '#3b2a20'; k.fillRect(x, y, s, s);
      k.fillStyle = t.kind === 'sp' ? D.TILE[t.t].c : l.o >= 0 ? D.CHARS[S.players[l.o].ci].color : '#fff7e6'; k.fillRect(x + 1, y + 1, s - 2, s - 2);
      if (t.kind !== 'sp' && l.o >= 0 && l.lv > 0) { k.fillStyle = 'rgba(255,255,255,.85)'; k.fillRect(x + 2, y + s - 2 - (s - 4) * l.lv / 5, 2.5, (s - 4) * l.lv / 5); }
    });
    S.players.forEach(p => {
      if (p.out) return; const t = m.path[p.pos], x = g.ox + (t.x + 0.5) * s, y = g.oy + (t.y + 0.5) * s, cur = p.id === S.cur && !S.over;
      k.beginPath(); k.arc(x, y, s * (cur ? 0.62 : 0.48), 0, Math.PI * 2); k.fillStyle = D.CHARS[p.ci].color; k.fill(); k.lineWidth = cur ? 2.5 : 1.5; k.strokeStyle = cur ? '#ffffff' : '#3b2a20'; k.stroke();
    });
  }

  /* ---------- 格子說明 ---------- */
  function tileInfo(i) {
    const G = IT.G, S = G.S; if (G.map.path[i].kind === 'ext') i = G.map.path[i].of;   // 大型用地的第二格路
    const t = G.map.path[i];
    if (!S || S.over || UI.modalOpen()) return;
    let text;
    if (t.kind !== 'sp') { UI.ask({ title: t.name, deed: i, text: S.lots[i].boost > 0 ? '掛著花燈，過路費加倍，還有 ' + S.lots[i].boost + ' 天。' : '', options: [{ label: '關閉', value: 0 }] }).catch(() => {}); return; }
    if (t.kind === 'sp') text = D.TILE[t.t].info;
    else {
      const l = S.lots[i], own = l.o >= 0 ? S.players[l.o].name : '無';
      text = (t.kind === 'big' ? '大型用地' : G.map.def.dist[t.d][0]) + '・地價 ' + fmt(G.price(i)) + '・蓋到下一級 ' + (l.lv >= G.maxLv(i) ? '已蓋滿' : fmt(G.upCost(i))) + '\n持有人：' + own + '・目前：' + G.lvName(i) + '・過路費 ' + fmt(G.rent(i));
      if (t.kind === 'lot') {
        const n = G.streetCount(i); if (n > 1) text += '\n同一條街持有 ' + n + ' 塊，過路費 ×' + (1 + 0.5 * (n - 1));
        text += '\n\n各級過路費\n' + D.LV.map((nm, lv) => nm + ' ' + fmt(G.rentLv(i, lv))).join('　');
      } else text += '\n\n可以蓋的建築\n' + Object.keys(D.FAC).map(k => D.FAC[k].name + '：' + D.FAC[k].desc).join('\n');
    }
    UI.ask({ title: t.name, text, options: [{ label: '關閉', value: 0 }] }).catch(() => {});
  }

  /* ---------- 畫面切換 ---------- */
  function show(name) { ['title', 'setup', 'hud'].forEach(id => { $(id).hidden = id !== name; }); }
  UI.showTitle = function () { show('title'); $('tLoad').hidden = !IT.G.hasSave(); };
  UI.showGame = function () { lastCash = {}; flash = {}; show('hud'); $('news').textContent = ''; $('ticker').textContent = ''; $('log').innerHTML = ''; overview = false; };

  const setup = { map: 3, cash: 20000, days: 60, veh: D.START_VEH, slots: [{ ci: 0, type: 'human', name: '' }, { ci: 1, type: 'human', name: '' }, { ci: 2, type: 'ai', name: '' }, { ci: 3, type: 'ai', name: '' }] };
  function drawSetup() {
    $('mapList').innerHTML = D.MAPS.map((m, i) => '<button type="button" class="mapcard' + (i === setup.map ? ' sel' : '') + '" data-i="' + i + '"><canvas width="260" height="140"></canvas><b>' + m.name + '</b><small>' + m.desc + '</small></button>').join('');
    $('mapList').querySelectorAll('canvas').forEach((cv, i) => V.thumb(cv, D.buildMap(D.MAPS[i])));
    $('slotList').innerHTML = setup.slots.map((s, k) => {
      const ch = D.CHARS[s.ci];
      return '<div class="slot' + (s.type === 'none' ? ' off' : '') + '" style="--pc:' + ch.color + '"><button type="button" class="chbtn" data-k="' + k + '" title="換角色"><img class="por" alt="" src="' + A.portrait(s.ci, 'normal', 96) + '"><span>換角色</span></button>' +
        '<div class="sinfo"><input id="slotName' + k + '" data-k="' + k + '" maxlength="6" value="' + esc(s.name || ch.name) + '" aria-label="玩家 ' + (k + 1) + ' 名字"><small>' + ch.kind + '・' + ch.job + '・' + ch.style.split('：')[0] + '</small><small><b>' + ch.perk.name + '</b>：' + ch.perk.desc + '</small></div>' +
        '<select id="slotType' + k + '" data-k="' + k + '" aria-label="玩家 ' + (k + 1) + ' 類型"><option value="human"' + (s.type === 'human' ? ' selected' : '') + '>玩家</option><option value="ai"' + (s.type === 'ai' ? ' selected' : '') + '>電腦</option><option value="none"' + (s.type === 'none' ? ' selected' : '') + '>不參加</option></select></div>';
    }).join('');
    $('optCash').value = setup.cash; $('optDays').value = setup.days; $('optVeh').value = setup.veh;
  }
  UI.showSetup = function () { show('setup'); $('setupErr').textContent = ''; drawSetup(); };
  function startFromSetup() {
    const ps = setup.slots.filter(s => s.type !== 'none').map(s => ({ ci: s.ci, name: (s.name || D.CHARS[s.ci].name).trim().slice(0, 6) || D.CHARS[s.ci].name, ai: s.type === 'ai' }));
    if (ps.length < 2) { $('setupErr').textContent = '至少要兩位參加，把「不參加」改成玩家或電腦。'; return; }
    IT.G.newGame({ map: setup.map, players: ps, cash: setup.cash, days: setup.days, veh: setup.veh });
  }
  const HELP = '目標：遊戲天數結束時總資產最高，或是讓所有對手破產。\n\n' +
    '回合：擲骰子前可以先用道具、進股市、看資產。\n' +
    '角色：每個角色有一項專屬能力，開局選角色時可以看到。\n' +
    '交通工具：開局預設每人一台機車（開局設定可以改）。步行每回合擲 1 顆骰，機車最多 2 顆，汽車最多 3 顆，要擲幾顆每回合自己選；車行可以買車或升級。車子可能被圖釘或意外弄壞。\n' +
    '加蓋：買下土地後，要等之後再停到這塊地上才能加蓋，每次停留升一級。\n' +
    '土地：停在無主的地可以買，停在自己的地可以加蓋，停在別人的地要付過路費。同一條街買越多塊，過路費越高；加蓋的費用一級比一級貴，過路費也漲得更快。空地第一次蓋的時候也可以改開連鎖店：過路費不看地價和街道，只看你全島開了幾家，但不能再加蓋。大型用地占四格、面對兩格路，停在哪一格都算停在那塊地上，可以蓋旅館、商場、研究所、公園或加油站，各有不同的效果，蓋到 3 級還會解鎖新功能；研究所等級越高，每週做出來的道具越好。公園不收過路費，對手可以用綠化令把你的設施變成公園。\n' +
    '錢：現金放在身上會被抽稅、被偷；存進銀行有利息。付不出錢時依序動用存款、賣股票、賣地，都不夠就破產。\n' +
    '股市：八家公司每天漲跌，新聞和道具會影響走勢。看漲可以買進，看跌可以放空（先押保證金，跌了回補就賺價差；漲太多會被強制回補）。\n' +
    '道具：用點數在雜貨舖換。點數靠擲骰子、經過起點和集點站累積。\n' +
    '島靈：在路上遊蕩，誰先碰到就跟著誰 7 天，有好有壞。\n' +
    '每 7 天結算一次：發利息與股利、彩券開獎、播報新聞。物價指數會慢慢上漲。\n\n' +
    '操作：左鍵拖曳移動視角，右鍵拖曳或 Q / E 旋轉，滾輪縮放，點任何一格或建築看說明，點小地圖移動鏡頭。空白鍵擲骰子。';

  UI.init = function () {
    V.onTile = tileInfo;
    $('tNew').addEventListener('click', () => { Snd.play('click'); UI.showSetup(); });
    $('tLoad').addEventListener('click', () => { Snd.play('click'); if (!IT.G.load()) UI.showTitle(); });
    $('tHelp').addEventListener('click', () => { UI.ask({ title: '遊戲說明', text: HELP, wide: 1, options: [{ label: '知道了', value: 0, primary: 1 }] }).catch(() => {}); });
    $('sBack').addEventListener('click', () => UI.showTitle());
    $('sStart').addEventListener('click', startFromSetup);
    $('mapList').addEventListener('click', e => { const m = e.target.closest('.mapcard'); if (m) { setup.map = +m.dataset.i; drawSetup(); } });
    $('slotList').addEventListener('click', e => {
      const b = e.target.closest('.chbtn'); if (!b) return;
      const s = setup.slots[+b.dataset.k], used = setup.slots.filter(x => x !== s).map(x => x.ci);
      do { s.ci = (s.ci + 1) % D.CHARS.length; } while (used.indexOf(s.ci) >= 0);
      s.name = ''; drawSetup();
    });
    $('slotList').addEventListener('change', e => {
      const k = e.target.dataset.k; if (k == null) return;
      if (e.target.tagName === 'SELECT') { setup.slots[+k].type = e.target.value; drawSetup(); } else setup.slots[+k].name = e.target.value;
    });
    $('optCash').addEventListener('change', e => { setup.cash = +e.target.value; });
    $('optDays').addEventListener('change', e => { setup.days = +e.target.value; });
    $('optVeh').addEventListener('change', e => { setup.veh = e.target.value; });

    $('btnRoll').addEventListener('click', () => act('roll'));
    $('btnCards').addEventListener('click', () => act('cards'));
    $('btnStocks').addEventListener('click', () => act('stocks'));
    $('btnAssets').addEventListener('click', () => act('assets'));
    $('btnDice').addEventListener('click', () => { if (actRes && actP) { const mx = D.VEH[actP.veh].dice; actP.dice = actP.dice >= mx ? 1 : actP.dice + 1; Snd.play('click'); dock(); } });
    $('btnRotL').addEventListener('click', () => V.rotate(-1));
    $('btnRotR').addEventListener('click', () => V.rotate(1));
    $('btnView').addEventListener('click', () => { overview = !overview; if (overview) V.overview(); else V.follow(IT.G.S.cur); $('btnView').textContent = overview ? '回到棋子' : '看全島'; });
    $('btnSpeed').addEventListener('click', () => { const G = IT.G; G.spd = G.spd >= 4 ? 1 : G.spd * 2; UI.refresh(); });
    $('btnMusic').addEventListener('click', () => { Snd.music(!Snd.musOn); UI.refresh(); });
    $('btnSfx').addEventListener('click', () => { Snd.sfxOn = !Snd.sfxOn; UI.refresh(); });
    $('btnMenu').addEventListener('click', () => {
      UI.ask({ title: '選單', text: '遊戲會在每個回合開始時自動存檔。回到標題後可以從「繼續遊戲」接著玩。', options: [{ label: '繼續遊戲', value: 0, primary: 1 }, { label: '遊戲說明', value: 2 }, { label: '回到標題', value: 1 }] })
        .then(v => { if (v === 1) IT.toTitle(); else if (v === 2) return UI.ask({ title: '遊戲說明', text: HELP, wide: 1, options: [{ label: '知道了', value: 0, primary: 1 }] }); }).catch(() => {});
    });
    $('pickCancel').addEventListener('click', () => V.resolvePick(null));
    $('players').addEventListener('click', e => { const c = e.target.closest('.pc'); if (c && !UI.modalOpen() && IT.G.S) UI.assets(IT.G.S.players[+c.dataset.id]).catch(() => {}); });
    $('minimap').addEventListener('click', e => { const G = IT.G, m = G.map; if (!m) return; const r = e.target.getBoundingClientRect(), g = miniGeo(m, r.width, r.height); V.lookAt((e.clientX - r.left - g.ox) / g.s - 0.5, (e.clientY - r.top - g.oy) / g.s - 0.5); overview = true; $('btnView').textContent = '回到棋子'; });
    $('logToggle').addEventListener('click', () => { $('logbox').classList.toggle('open'); });
    window.addEventListener('keydown', e => { if ((e.code === 'Space') && actRes && !UI.modalOpen() && e.target.tagName !== 'INPUT') { e.preventDefault(); act('roll'); } });
  };
})(window.IT);
