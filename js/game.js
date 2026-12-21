/* 島嶼大亨 — 遊戲規則與回合流程 */
(function (IT) {
  'use strict';
  const D = IT.D, UI = IT.UI, V = IT.View, Snd = IT.Snd, fmt = IT.fmt;
  const G = IT.G = { S: null, map: null, gen: 0, spd: 1, _z: 0, stopDay: 0, onEnd: null, onStop: null };
  const ABORT = G.ABORT = {}, KEY = 'island-tycoon-v3', OK = [{ label: '好', value: 1, primary: 1 }];
  let S = null, map = null, N = 0;

  const rnd = Math.random, ri = n => Math.floor(Math.random() * n), pickR = a => a[ri(a.length)], r10 = n => Math.round(n / 10) * 10, r1 = n => Math.round(n * 10) / 10;

  /* ---------- 非同步控制：開新局時舊流程全部作廢 ---------- */
  G.speed = () => G.spd;
  G.guard = async function (pr) { const g = G.gen, v = await pr; if (g !== G.gen) throw ABORT; return v; };
  G.sleep = function (ms) {
    if (G.spd >= 99) return G.guard(++G._z % 300 === 0 ? new Promise(r => setTimeout(r, 0)) : Promise.resolve());
    return G.guard(new Promise(r => setTimeout(r, ms / G.spd)));
  };
  G.abort = function () { G.gen++; UI.reset(); };

  /* ---------- 查詢 ---------- */
  const T = i => map.path[i], L = i => S.lots[i], P = id => S.players[id];
  const home = i => T(i).kind === 'ext' ? T(i).of : i;   // 大型用地占兩格路，第二格算在主格上
  const alive = () => S.players.filter(p => !p.out), foes = p => S.players.filter(o => o !== p && !o.out);
  const tk = p => p.tickets || (p.tickets = p.ticket ? [p.ticket] : []);   // 這一期手上的彩券號碼（舊存檔只有一張）
  const funds = p => p.cash + p.dep, AIc = p => D.CHARS[p.ci].ai, perk = p => D.CHARS[p.ci].perk.id;
  const maxLv = i => T(i).kind === 'big' ? 4 : 5;
  /* 加蓋費逐級變貴（D.UP、D.UPBIG）；公園半價。value 是地價加上已經花掉的建造費 */
  const upRate = (i, lv, fac) => { const big = T(i).kind === 'big', a = big ? D.UPBIG : D.UP; return a[Math.min(lv, a.length - 1)] * (big && fac === 'park' ? 0.5 : 1); };
  const price = i => r10(T(i).base * S.index), upCost = (i, fac) => r10(T(i).base * upRate(i, L(i).lv, fac || L(i).fac) * S.index);
  const valueAs = (i, fac) => { const l = L(i); let k = 1; for (let n = 0; n < l.lv; n++) k += upRate(i, n, fac); return r10(T(i).base * k * S.index); };
  const value = i => valueAs(i, L(i).fac);
  const lotsOf = p => { const a = []; for (let i = 0; i < N; i++) if (S.lots[i] && S.lots[i].o === p.id) a.push(i); return a; };
  /* 連鎖店：一般土地的另一種蓋法。固定一級、不能加蓋、不算同一條街的加成，過路費看持有人全島開了幾家 */
  const isShop = i => { const l = S.lots[i]; return !!l && !!l.shop && l.lv > 0; };
  const shopCount = o => { let n = 0; if (o >= 0) for (let j = 0; j < N; j++) if (isShop(j) && S.lots[j].o === o) n++; return n; };
  const chainRent = n => r10(D.CHAIN * n * S.index);
  const tidy = () => S.lots.forEach(l => { if (l && l.shop) { if (l.lv <= 0) l.shop = false; else if (l.lv > 1) l.lv = 1; } });
  const canBuild = i => L(i).lv < maxLv(i) && !isShop(i) && (T(i).kind === 'lot' || !!L(i).fac);
  function streetCount(i) { const t = T(i), o = L(i).o; let n = 0; if (o < 0) return 0; for (let j = 0; j < N; j++) if (T(j).kind === 'lot' && T(j).d === t.d && L(j).o === o && !isShop(j)) n++; return n; }
  function rentLv(i, lv, fac) {
    const t = T(i), l = L(i); let r; fac = fac || l.fac;
    if (t.kind === 'lot') r = isShop(i) && lv === l.lv ? D.CHAIN * shopCount(l.o) : t.base * D.RENT[lv] * (1 + 0.5 * Math.max(0, streetCount(i) - 1));
    else if (lv === 0 || !fac) r = t.base * 0.1;
    else if (fac === 'hotel') r = t.base * D.HOTEL[lv];
    else if (fac === 'mall') r = t.base * lv * (0.15 + 0.05 * (l.o >= 0 ? lotsOf(P(l.o)).length : 1));
    else if (fac === 'park') r = 0;                        // 公園不收錢
    else if (fac === 'gas') r = t.base * 0.55 * lv;       // 機車的價錢；實際收費在 landLot 依交通工具調整
    else r = t.base * 0.2 * lv;
    if (l.boost > 0) r *= 2;
    const fx = t.kind === 'lot' && S.distFx[t.d]; if (fx) r *= fx.mul;
    return r10(r * S.index);
  }
  const rent = i => rentLv(i, L(i).lv);
  const lvName = i => { const l = L(i); return isShop(i) ? '連鎖店' : T(i).kind === 'lot' ? D.LV[l.lv] : (l.lv && l.fac ? l.lv + ' 級' + D.FAC[l.fac].name : '空地'); };
  const propVal = p => lotsOf(p).reduce((s, i) => s + value(i), 0);
  const stockVal = p => p.stk.reduce((s, n, i) => s + n * S.stocks[i].price * 100, 0);
  /* 放空：sh 是各公司放空的張數，shc 是放空均價。押的保證金等於放空時的成交金額，
     所以一張空單現在值「保證金 + 價差」=（2 × 均價 − 現價）× 100，最多賠光保證金 */
  const shp = p => { if (!p.sh) { p.sh = D.STOCKS.map(() => 0); p.shc = D.STOCKS.map(() => 0); } return p.sh; };
  const shortOne = (p, i, pr) => Math.max(0, 2 * p.shc[i] - pr) * 100;
  const shortVal = p => shp(p).reduce((s, n, i) => s + (n ? n * shortOne(p, i, S.stocks[i].price) : 0), 0);
  const shortSize = p => shp(p).reduce((s, n, i) => s + n * S.stocks[i].price * 100, 0);
  const worth = p => Math.round(p.cash + p.dep - p.loan + propVal(p) + stockVal(p) + shortVal(p));
  const loanCap = p => Math.max(0, r10(20000 * S.index) - p.loan);
  const buildCost = (p, i, fac) => r10(upCost(i, fac) * (perk(p) === 'builder' ? 0.75 : 1));
  const cardCost = (p, id) => perk(p) === 'haggle' ? Math.ceil(D.CARDS[id].cost * 0.7 / 5) * 5 : D.CARDS[id].cost;
  Object.assign(G, { price, upCost, value, rent, rentLv, lvName, lotsOf, funds, worth, propVal, isShop, shopCount, chainRent, stockVal, shortVal, shp, maxLv, loanCap, streetCount, alive, foes, canBuild, buildCost, cardCost, tk });

  function say(t) { S.log.unshift(t); if (S.log.length > 80) S.log.pop(); UI.say(t); }
  function talk(p, kind, mood) { if (rnd() < 0.45) UI.bubble(p, pickR(D.CHARS[p.ci].lines[kind]), mood); }
  async function note(p, title, text, mood) {
    say(text);
    if (p.ai) await G.sleep(1100); else await UI.ask({ title, text, ch: p.ci, mood: mood || 'normal', options: OK });
  }
  async function announce(title, text) {
    Snd.play('news'); UI.ticker(text.split('\n')[0]);
    if (alive().some(p => !p.ai)) await UI.ask({ title, text, options: OK, news: 1 }); else await G.sleep(900);
  }

  /* ---------- 金錢 ---------- */
  function gain(p, amt) { amt = Math.round(amt); if (amt <= 0) return; p.cash += amt; V.float('+' + fmt(amt), p.pos, '#17803f'); V.coins(null, p.id); Snd.play('coin'); }
  async function charge(p, amt, to) {
    amt = Math.round(amt); if (amt <= 0 || p.out) return 0;
    if (p.cash < amt) { const d = Math.min(p.dep, amt - p.cash); p.dep -= d; p.cash += d; }
    if (p.cash < amt) {
      let sold = false;
      for (;;) { let b = -1; p.stk.forEach((n, i) => { if (n > 0 && (b < 0 || S.stocks[i].price > S.stocks[b].price)) b = i; }); if (b < 0 || p.cash >= amt) break; G.sellStock(p, b, 1); sold = true; }
      const h = shp(p); for (let i = 0; i < h.length; i++) while (h[i] > 0 && p.cash < amt) { G.coverStock(p, i, 1); sold = true; }
      if (sold) say(p.name + ' 賣股票湊錢');
    }
    if (p.cash < amt) {
      const mine = lotsOf(p).sort((a, b) => value(a) - value(b));
      while (p.cash < amt && mine.length) {
        const i = mine.shift(), v = r10(value(i) * 0.7); p.cash += v; S.lots[i] = { o: -1, lv: 0, fac: null, boost: 0 };
        say(p.name + ' 把' + T(i).name + '以 ' + fmt(v) + ' 賣回銀行'); UI.refresh(); await G.sleep(600);
      }
    }
    const paid = Math.min(p.cash, amt); p.cash -= paid; p.st.out += paid;
    if (to) { to.cash += paid; to.st.in += paid; }
    V.float('-' + fmt(paid), p.pos, '#d9363e'); if (paid > 0) V.coins(p.id, to ? to.id : null); Snd.play('pay');
    if (paid < amt) await bankrupt(p);
    UI.refresh(); return paid;
  }
  async function bankrupt(p) {
    p.out = true; p.cards = []; p.stk = p.stk.map(() => 0); p.sh = null; shp(p); p.bomb = 0; p.spirit = null; p.dep = 0; p.cash = 0;
    say(p.name + ' 破產出局'); UI.bubble(p, pickR(D.CHARS[p.ci].lines.hurt), 'sad'); Snd.play('bad');
    await G.sleep(1200); V.removeToken(p.id);
  }

  /* ---------- 島靈 ---------- */
  function attach(p, id) {
    const s = D.SPIRITS[id]; p.spirit = { id, d: 7 };
    say(s.name + '跟上了 ' + p.name + '：' + s.desc + '（7 天）'); Snd.play(s.good ? 'good' : 'bad');
    UI.bubble(p, s.good ? '好兆頭！' : '走開啦……', s.good ? 'happy' : 'sad');
  }
  function spawnSpirit() {
    const used = new Set(S.spirits.map(s => s.id)), ids = Object.keys(D.SPIRITS).filter(k => !used.has(k));
    let pos, guardN = 0;
    do { pos = ri(N); } while (++guardN < 200 && (S.players.some(p => !p.out && p.pos === pos) || S.spirits.some(s => s.pos === pos)));
    S.spirits.push({ id: pickR(ids), pos });
  }
  const mines = () => S.mines || (S.mines = []);
  const gap = (a, b) => Math.min((a - b + N) % N, (b - a + N) % N);
  /* 被炸傷：車子報廢、送診所。回傳被炸壞的車名（沒車就是空字串） */
  function hurt(p, d) { const v = p.veh !== 'walk' ? D.VEH[p.veh].name : ''; if (v) setVeh(p, 'walk'); toClinic(p, Math.max(d, p.skip)); UI.bubble(p, pickR(['好痛……', '轟的一聲……', '眼前一片黑……']), 'sad'); return v; }
  async function explode(p) {
    p.bomb = 0; const at = p.pos, hit = foes(p).filter(q => gap(q.pos, at) <= 1), v = p.veh !== 'walk' ? D.VEH[p.veh].name : '';
    V.boom(at); Snd.play('boom');
    await note(p, '定時炸彈', p.name + ' 身上的定時炸彈爆炸了，被炸傷送診所休養 3 回合' + (v ? '，' + v + '也炸壞了' : '') + '。' + (hit.length ? '\n' + hit.map(q => q.name).join('、') + ' 站得太近被波及，休養 2 回合，有車的車也炸壞了。' : ''), 'sad');
    hurt(p, 3); hit.forEach(q => hurt(q, 2)); UI.refresh();
  }
  function toClinic(p, d) { if (map.clinic >= 0) { p.pos = map.clinic; V.place(p.id, p.pos); } p.skip = d; p.skipWhy = '在診所休養'; }
  function giveCard(p) {
    if (p.cards.length >= D.HAND) { say(p.name + ' 手上滿了，拿不下新道具'); return; }
    const id = pickR(D.SHOP_IDS); p.cards.push(id); say(p.name + ' 拿到' + D.CARDS[id].name);
  }

  /* ---------- 股市 ---------- */
  function tickStocks() {
    S.stocks.forEach((s, i) => {
      const d = D.STOCKS[i]; let ch;
      if (s.force > 0) { ch = s.dir * (0.06 + rnd() * 0.04); s.force--; }
      else { s.trend = s.trend * 0.6 + (rnd() - 0.5) * 0.05; ch = s.trend + (rnd() - 0.48) * 0.05 + (d.p * S.index - s.price) / (d.p * S.index) * 0.012; const fx = S.secFx[d.sec]; if (fx) ch += fx.v; }
      ch = Math.max(-0.1, Math.min(0.1, ch));
      s.price = Math.max(5, r1(s.price * (1 + ch))); s.chg = ch; s.open = s.price; s.hist.push(s.price); if (s.hist.length > 30) s.hist.shift();
    });
    for (const p of alive()) shp(p).forEach((n, i) => {      // 軋空：漲太多就強制回補
      if (n > 0 && S.stocks[i].price >= p.shc[i] * D.SHORT_CALL) { const c = p.shc[i]; G.coverStock(p, i, n); say(p.name + ' 放空的' + D.STOCKS[i].name + '漲過頭，' + n + ' 張被強制回補，賠掉 ' + fmt(Math.round(Math.min(c, G.lastFill - c) * 100 * n))); }
    });
  }
  /* 一筆交易會推動股價：成交在推動前後的中間價；當天股價不會超出開盤的漲跌停範圍 */
  function quote(i, n, dir) {
    const s = S.stocks[i], o = s.open || (s.open = s.price);
    const p1 = Math.max(5, r1(Math.min(o * (1 + D.STK_LIMIT), Math.max(o * (1 - D.STK_LIMIT), s.price * (1 + dir * D.STK_K * n)))));
    return { s, p1, ex: (s.price + p1) / 2 };
  }
  function pay(p, cost) { if (p.cash < cost) { const d = cost - p.cash; p.dep -= d; p.cash += d; } p.cash -= cost; }
  G.tickStocks = tickStocks;
  G.buyStock = function (p, i, n) {
    if (n <= 0) return ''; if (shp(p)[i] > 0) return '你正在放空這家公司，要先回補才能買進。';
    const q = quote(i, n, 1), cost = Math.round(q.ex * 100 * n);
    if (funds(p) < cost) return '資金不足，買不起 ' + n + ' 張。';
    pay(p, cost); p.cost[i] = (p.cost[i] * p.stk[i] + q.ex * n) / (p.stk[i] + n); p.stk[i] += n; q.s.price = q.p1; G.lastFill = q.ex; return '';
  };
  G.sellStock = function (p, i, n) {
    n = Math.min(n, p.stk[i]); if (n <= 0) return '你沒有這家公司的股票。';
    const q = quote(i, n, -1);
    p.cash += Math.round(q.ex * 100 * n); p.stk[i] -= n; if (!p.stk[i]) p.cost[i] = 0; q.s.price = q.p1; G.lastFill = q.ex; return '';
  };
  G.shortStock = function (p, i, n) {
    const h = shp(p); if (n <= 0) return ''; if (p.stk[i] > 0) return '手上還有這家公司的股票，要先賣掉才能放空。';
    const q = quote(i, n, -1), cost = Math.round(q.ex * 100 * n);
    if (funds(p) < cost) return '保證金不足，沒辦法放空 ' + n + ' 張。';
    pay(p, cost); p.shc[i] = (p.shc[i] * h[i] + q.ex * n) / (h[i] + n); h[i] += n; q.s.price = q.p1; G.lastFill = q.ex; return '';
  };
  G.coverStock = function (p, i, n) {
    const h = shp(p); n = Math.min(n, h[i]); if (n <= 0) return '你沒有放空這家公司。';
    const q = quote(i, n, 1);
    p.cash += Math.round(shortOne(p, i, q.ex) * n); h[i] -= n; if (!h[i]) p.shc[i] = 0; q.s.price = q.p1; G.lastFill = q.ex; return '';
  };

  /* ---------- 銀行、雜貨舖 ---------- */
  G.bankOp = function (p, kind, amt) {
    amt = Math.floor(amt); if (amt <= 0) return '';
    if (kind === 'dep') { amt = Math.min(amt, p.cash); p.cash -= amt; p.dep += amt; }
    else if (kind === 'wd') { amt = Math.min(amt, p.dep); p.dep -= amt; p.cash += amt; }
    else if (kind === 'loan') { amt = Math.min(amt, loanCap(p)); p.loan += amt; p.cash += amt; }
    else if (kind === 'repay') { amt = Math.min(amt, p.loan, p.cash); p.loan -= amt; p.cash -= amt; }
    return '';
  };
  async function bank(p) {
    if (!p.ai) { await UI.bank(p); UI.refresh(); return; }
    const keep = AIc(p).reserve * 2 * S.index;
    if (p.loan > 0) { const a = Math.min(p.loan, Math.max(0, funds(p) - keep * 2)); if (a > 0) { if (p.cash < a) { const d = a - p.cash; p.dep -= d; p.cash += d; } p.cash -= a; p.loan -= a; say(p.name + ' 還了貸款 ' + fmt(a)); } }
    if (p.cash > keep * 1.5) { const a = Math.floor((p.cash - keep) / 100) * 100; p.cash -= a; p.dep += a; say(p.name + ' 在銀行存了 ' + fmt(a)); }
    else if (p.cash < keep * 0.5 && p.dep > 0) { const a = Math.min(p.dep, Math.ceil((keep - p.cash) / 100) * 100); p.dep -= a; p.cash += a; say(p.name + ' 從銀行提了 ' + fmt(a)); }
    UI.refresh(); await G.sleep(500);
  }
  G.buyCard = function (p, id) {
    const cd = D.CARDS[id];
    if (p.cards.length >= D.HAND) return '手上已經 ' + D.HAND + ' 張了。'; if (p.pts < cardCost(p, id)) return '點數不夠。';
    p.pts -= cardCost(p, id); p.cards.push(id); return '';
  };
  async function shop(p) {
    if (!p.ai) { await UI.shop(p); UI.refresh(); return; }
    for (let k = 0; k < 2; k++) {
      const can = D.SHOP_IDS.filter(id => cardCost(p, id) <= p.pts && !p.cards.includes(id));
      if (!can.length || p.cards.length >= 5) break;
      const id = pickR(can); G.buyCard(p, id); say(p.name + ' 在雜貨舖換了' + D.CARDS[id].name);
    }
    await G.sleep(500);
  }

  /* ---------- 新聞（全島事件） ---------- */
  const distName = d => map.def.dist[d][0];
  const NEWS = [
    async () => { const sec = pickR(D.SECTORS), up = rnd() < 0.55; S.secFx[sec] = { v: up ? 0.05 : -0.05, d: 3 }; return sec + '類股' + (up ? '傳出好消息，接下來 3 天看漲。' : '爆出壞消息，接下來 3 天看跌。'); },
    async () => { const i = ri(S.stocks.length); S.stocks[i].force = 2; S.stocks[i].dir = 1; return D.STOCKS[i].name + '宣布擴大營業，股價連漲 2 天。'; },
    async () => { const d = ri(map.def.dist.length); let n = 0; for (let i = 0; i < N; i++) if (T(i).kind === 'lot' && T(i).d === d && L(i).lv > 0) { L(i).lv--; n++; } return '颱風掃過' + distName(d) + '，' + (n ? n + ' 棟建築各降一級。' : '幸好那裡還沒有建築。'); },
    async () => { const d = ri(map.def.dist.length); S.distFx[d] = { mul: 1.5, d: 5 }; return distName(d) + '舉辦祭典，5 天內過路費變成 1.5 倍。'; },
    async () => { const cap = r10(3000 * S.index); alive().forEach(p => { p.dep += Math.min(cap, r10(p.dep * 0.05)); }); return '銀行週年慶，每位玩家的存款多 5%（上限 ' + fmt(cap) + '）。'; },
    async () => { for (const p of alive()) { const a = r10(propVal(p) * 0.03); if (a) await charge(p, a); } return '房屋稅開徵，每位玩家繳了房地產現值的 3%。'; },
    async () => { const d = ri(map.def.dist.length); let n = 0; for (let i = 0; i < N; i++) if (T(i).kind === 'lot' && T(i).d === d && L(i).o >= 0 && L(i).lv < 5 && !isShop(i)) { L(i).lv++; n++; } return distName(d) + '完成道路拓寬，' + (n ? '有主的 ' + n + ' 塊地各升一級。' : '可惜那裡的地都還沒人買。'); },
    async () => { S.index = r1(S.index + 0.1); return '物價上漲，物價指數來到 ' + S.index.toFixed(1) + '。地價、過路費和薪水都跟著漲。'; },
    async () => { const a = alive().slice().sort((x, y) => worth(y) - worth(x)); if (a.length < 2) return '今天風平浪靜。'; const amt = r10(a[0].cash * 0.05); a[0].cash -= amt; a[a.length - 1].cash += amt; return '島民互助日，' + a[0].name + ' 捐了 ' + fmt(amt) + ' 給 ' + a[a.length - 1].name + '。'; },
    async () => { const a = r10(5000 * S.index); S.jackpot += a; return '彩券行加碼，獎金池多了 ' + fmt(a) + '，現在是 ' + fmt(S.jackpot) + '。'; },
    async () => { alive().forEach(p => { if (p.cards.length < D.HAND) p.cards.push(pickR(D.SHOP_IDS)); }); return '雜貨舖大放送，每位玩家拿到一張道具。'; },
    async () => '今天風平浪靜，沒有什麼大新聞。'
  ];
  async function news() { const text = await pickR(NEWS)(); say('【快報】' + text); UI.refresh(); await announce('島嶼快報', text); }

  /* ---------- 機運籤（個人事件） ---------- */
  const X = n => r10(n * S.index);
  const CHANCE = [
    { t: () => '在沙灘撿到漂流瓶，裡面有 ' + fmt(X(1500)) + '。', m: 'happy', f: async p => gain(p, X(1500)) },
    { t: () => '幫鄰居修屋頂，領到工錢 ' + fmt(X(1000)) + '。', m: 'happy', f: async p => gain(p, X(1000)) },
    { t: () => '歌唱比賽拿到冠軍，獎金 ' + fmt(X(2500)) + '。', m: 'happy', f: async p => gain(p, X(2500)) },
    { t: () => '鞋底磨破，買新鞋花了 ' + fmt(X(800)) + '。', m: 'sad', f: async p => { await charge(p, X(800)); } },
    { t: p => p.veh === 'walk' ? '抽中車行週年慶頭獎，得到一台機車。' : '抽中車行週年慶頭獎，你已經有車，折現 ' + fmt(X(1500)) + '。', m: 'happy', f: async p => { if (p.veh === 'walk') setVeh(p, 'scooter'); else gain(p, X(1500)); } },
    { t: p => p.veh === 'walk' ? '路上踩到香蕉皮，滑了一跤，幸好沒事。' : '車子在半路拋錨，只好丟在路邊改用走的。', m: 'sad', f: async p => { if (p.veh !== 'walk') setVeh(p, 'walk'); } },
    { t: () => '手機掉進海裡，重買花了 ' + fmt(X(1200)) + '。', m: 'sad', f: async p => { await charge(p, X(1200)); } },
    { t: () => '請全島吃剉冰，付給每位玩家 ' + fmt(X(300)) + '。', m: 'sad', f: async p => { for (const o of foes(p)) { if (p.out) break; await charge(p, X(300), o); } } },
    { t: () => '今天生日，每位玩家包 ' + fmt(X(500)) + ' 給你。', m: 'happy', f: async p => { for (const o of foes(p)) await charge(o, X(500), p); } },
    { t: () => '搭上順路的牛車，再往前 3 步。', f: async p => { if (await walk(p, 3) && !p.out) await land(p); } },
    { t: () => '忘了帶鑰匙，往回走 2 步。', f: async p => { p.dir = -p.dir; const ok = await walk(p, 2); p.dir = -p.dir; if (ok && !p.out) await land(p); } },
    { t: () => '吃壞肚子，送診所休養 2 回合。', m: 'sad', f: async p => toClinic(p, 2) },
    { t: () => '雜貨舖老闆送你一張道具。', m: 'happy', f: async p => giveCard(p) },
    { t: () => '口袋破了洞，掉了一張道具。', m: 'sad', f: async p => { if (p.cards.length) { const k = ri(p.cards.length); say(p.name + ' 弄丟了' + D.CARDS[p.cards[k]].name); p.cards.splice(k, 1); } else say('還好 ' + p.name + ' 手上沒有道具'); } },
    { t: () => '集點卡蓋滿了，得到 80 點。', m: 'happy', f: async p => { p.pts += 80; } },
    { t: p => { p.tmp = ri(D.STOCKS.length); return '遠房親戚送你一張' + D.STOCKS[p.tmp].name + '的股票。'; }, m: 'happy', f: async p => { const i = p.tmp, s = S.stocks[i]; if (shp(p)[i] > 0) { p.cash += Math.round(s.price * 100); say(p.name + ' 正在放空這家公司，直接把股票換成現金'); return; } p.cost[i] = (p.cost[i] * p.stk[i] + s.price) / (p.stk[i] + 1); p.stk[i]++; } },
    { t: () => '工班剛好有空，幫你的一塊地免費加蓋。', m: 'happy', f: async p => { const a = lotsOf(p).filter(canBuild); if (a.length) { const i = pickR(a); L(i).lv++; say(T(i).name + '升為' + lvName(i)); V.burst(i); } else say('可惜 ' + p.name + ' 沒有可以加蓋的地'); } },
    { t: () => '接到通知，直接回起點領薪水。', f: async p => { p.pos = 0; V.place(p.id, 0); gain(p, X(D.SALARY)); } }
  ];
  async function chance(p) { const ev = pickR(CHANCE), text = ev.t(p); await note(p, '機運籤', p.name + '抽到：' + text, ev.m); await ev.f(p); }

  /* ---------- 彩券、釣魚 ---------- */
  async function lottery(p) {
    const cost = X(500);
    if (funds(p) < cost) { say(p.name + ' 買不起彩券'); return; }
    const mine = tk(p);
    if (mine.length >= D.LOTTO_MAX) { say(p.name + ' 這一期已經買滿 ' + D.LOTTO_MAX + ' 張彩券'); return; }
    /* 同一期可以買好幾張不同號碼，買到上限、錢不夠或自己喊停為止 */
    for (let k = 0; mine.length < D.LOTTO_MAX; k++) {
      if (funds(p) < cost) { if (k) say(p.name + ' 的錢不夠再買了'); break; }
      let n = 0;
      if (p.ai) { if (rnd() < (k ? 0.3 : 0.7) && (!k || funds(p) - cost >= AIc(p).reserve * S.index)) do { n = 1 + ri(12); } while (mine.indexOf(n) >= 0); }
      else n = await UI.lottery(p, cost);
      if (!n || mine.indexOf(n) >= 0) break;
      await charge(p, cost); if (p.out) return; S.jackpot += cost; mine.push(n); say(p.name + ' 買了 ' + n + ' 號彩券，獎金池 ' + fmt(S.jackpot));
    }
  }
  async function fishing(p) {
    const sc = p.ai ? rnd() : await UI.fishing(p);
    const prize = (sc > 0.9 ? X(3000) : sc > 0.7 ? X(1500) : sc > 0.4 ? X(600) : 0) * (perk(p) === 'angler' ? 2 : 1);
    const fish = sc > 0.9 ? '一條大鮪魚' : sc > 0.7 ? '一尾石斑' : sc > 0.4 ? '幾條小魚' : '';
    if (prize) gain(p, prize);
    await note(p, '釣魚場', prize ? p.name + ' 釣到' + fish + '，賣了 ' + fmt(prize) + '。' : p.name + ' 只釣到一隻破鞋。', prize ? 'happy' : 'sad');
  }

  /* ---------- 車行 ---------- */
  function setVeh(p, k) { p.veh = k; p.dice = D.VEH[k].dice; }
  async function garage(p) {
    const cur = D.VEH_ORDER.indexOf(p.veh), opts = ['scooter', 'car'].map(k => ({ k, c: X(D.VEH[k].price), ok: D.VEH_ORDER.indexOf(k) > cur && funds(p) >= X(D.VEH[k].price) }));
    let k = '';
    if (p.ai) { const a = AIc(p); if (opts[1].ok && funds(p) - opts[1].c >= a.reserve * 3 * S.index) k = 'car'; else if (opts[0].ok && funds(p) - opts[0].c >= a.reserve * 1.5 * S.index) k = 'scooter'; }
    else k = await UI.ask({ title: '車行', ch: p.ci, text: '你現在是' + D.VEH[p.veh].name + '，每回合最多擲 ' + D.VEH[p.veh].dice + ' 顆骰。\n有車之後，每回合要擲幾顆可以自己決定。',
      options: opts.map(o => ({ label: '買' + D.VEH[o.k].name + '　' + fmt(o.c), desc: D.VEH[o.k].desc + (D.VEH_ORDER.indexOf(o.k) <= cur ? (o.k === p.veh ? ' 你已經有了。' : ' 你的車比這個好。') : funds(p) < o.c ? ' 錢不夠。' : ''), value: o.k, disabled: !o.ok })).concat([{ label: '不買', value: '' }]) });
    if (!k) { if (p.ai) say(p.name + ' 在車行逛了一圈'); return; }
    await charge(p, X(D.VEH[k].price)); if (p.out) return;
    setVeh(p, k); say(p.name + ' 買了一台' + D.VEH[k].name + '，每回合最多可以擲 ' + D.VEH[k].dice + ' 顆骰'); Snd.play('buy'); talk(p, 'buy', 'happy');
  }

  /* ---------- 移動與停留 ---------- */
  async function stepOn(p) {
    const i = p.pos, si = S.spirits.findIndex(s => s.pos === i);
    if (si >= 0) { const id = S.spirits[si].id; S.spirits.splice(si, 1); attach(p, id); spawnSpirit(); }
    const mi = mines().indexOf(i);
    if (mi >= 0) { S.mines.splice(mi, 1); V.boom(i); Snd.play('boom'); const v = p.veh !== 'walk' ? D.VEH[p.veh].name : ''; await note(p, '地雷', p.name + ' 踩到地雷被炸傷，送診所休養 3 回合' + (v ? '，' + v + '也炸壞了' : '') + '。', 'sad'); hurt(p, 3); return 'halt'; }
    const ni = S.nets.indexOf(i);
    if (ni >= 0) { S.nets.splice(ni, 1); await note(p, '捕獸網', p.name + ' 踩進捕獸網，被送到診所休養 3 回合。', 'sad'); toClinic(p, 3); return 'halt'; }
    const rk = S.rocks.indexOf(i);
    if (rk >= 0) { S.rocks.splice(rk, 1); say(p.name + ' 被落石擋在' + T(i).name); return 'stop'; }
    return '';
  }
  async function walk(p, n) {
    for (let k = 0; k < n; k++) {
      p.pos = (p.pos + p.dir + N) % N; Snd.play('step'); await V.hopTo(p.id, p.pos);
      if (T(p.pos).t === 'S' && p.dir === 1) { const s = X(D.SALARY * (perk(p) === 'salary' ? 1.5 : 1)); gain(p, s); p.pts += 20; say(p.name + ' 經過起點，領薪水 ' + fmt(s)); }
      const r = await stepOn(p); if (r === 'halt') return false;
      if (k < n - 1 && !(k === n - 2 && home((p.pos + p.dir + N) % N) === p.pos)) { await passGas(p); if (p.out) return false; }   // 下一步就停在同一塊地的另一格：不重複收
      if (p.bomb > 0) { const o = foes(p).find(q => q.pos === p.pos && !q.bomb); if (o) { o.bomb = p.bomb; p.bomb = 0; say(p.name + ' 經過 ' + o.name + ' 身邊，定時炸彈跳到 ' + o.name + ' 身上'); UI.bubble(o, '怎麼丟給我！', 'sad'); UI.refresh(); await G.sleep(500); } }
      if (r === 'stop') break;
      if (T(p.pos).t === 'B' && k < n - 1) await bank(p);
    }
    return true;
  }
  async function landLot(p, i) {
    const t = T(i), l = L(i);
    if (l.o < 0) {
      const c = r10(price(i) * (perk(p) === 'cut' ? 0.9 : 1));
      if (funds(p) < c) { say(p.name + ' 買不起' + t.name); return; }
      const buy = p.ai ? funds(p) - c >= AIc(p).reserve * S.index
        : await UI.ask({ title: '要買下這塊地嗎？', deed: i, text: (t.kind === 'big' ? '大型用地，占兩格路，別人停在哪一格都要付錢。買下後可以蓋旅館、商場、研究所、公園或加油站。' : '同一條街買越多塊，過路費越高。') + (perk(p) === 'cut' ? '\n一刀砍價：只要 ' + fmt(c) + '。' : '') + '\n\n' + p.name + ' 有現金 ' + fmt(p.cash) + '、存款 ' + fmt(p.dep) + '。\n買下後要等下次再停到這裡才能加蓋。', options: [{ label: '買下', value: 1, primary: 1 }, { label: '不買', value: 0 }] });
      if (!buy) return;
      await charge(p, c); if (p.out) return;
      l.o = p.id; p.st.lots++; say(p.name + ' 買下' + t.name); Snd.play('buy'); V.burst(i); talk(p, 'buy', 'happy'); return;
    }
    if (l.o === p.id) {
      if (l.fac === 'park' && l.lv > 0) { const n = 30 * l.lv; p.pts += n; say(p.name + ' 在自己的公園散步，拿到 ' + n + ' 點'); V.float('+' + n + ' 點', i, '#a86400'); }
      if (isShop(i)) { say(p.name + ' 回到自己的連鎖店' + t.name + '巡店（全島 ' + shopCount(p.id) + ' 家）'); return; }
      if (l.lv >= maxLv(i)) { say(t.name + '已經蓋到頂了'); return; }
      const free = !!p.spirit && p.spirit.id === 'mouse';
      let fac = l.fac, shopPick = 0;
      if (t.kind === 'big' && !fac) {
        if (p.ai) {
          const nl = lotsOf(p).filter(j => T(j).kind === 'lot').length, r = rnd();
          fac = nl >= 6 ? (r < 0.7 ? 'mall' : 'lab') : r < 0.25 ? 'lab' : r < 0.45 ? 'gas' : 'hotel';
          if (!free && funds(p) - buildCost(p, i, fac) < AIc(p).reserve * S.index) return;
        } else {
          if (!free && funds(p) < buildCost(p, i, 'park')) { say(p.name + ' 的錢不夠在' + t.name + '蓋東西'); return; }
          fac = await UI.ask({ title: t.name + '：要蓋什麼？', deed: i, text: (free ? '建造費由工匠鼠代付。' : '') + '之後每次停留可以再升一級，越高級越貴，最高 4 級。',
            options: Object.keys(D.FAC).map(k => ({ label: D.FAC[k].name, desc: D.FAC[k].desc + (free ? ' ' : ' 建造費 ' + fmt(buildCost(p, i, k)) + '・') + '一級過路費 ' + fmt(rentLv(i, 1, k)), value: k })).concat([{ label: '先不蓋', value: '' }]) });
          if (!fac) return;
        }
      }
      const c = free ? 0 : buildCost(p, i, fac);
      if (funds(p) < c) { say(p.name + ' 的錢不夠加蓋' + t.name); return; }
      if (t.kind === 'big' && !l.fac) { /* 第一次蓋：上面已經選好要蓋什麼 */ } else {
        const first = t.kind === 'lot' && l.lv === 0, ns = shopCount(p.id) + 1;
        const up = p.ai ? ((free || funds(p) - c >= AIc(p).reserve * S.index * AIc(p).build) ? (first && streetCount(i) < 2 && t.base <= (ns > 2 ? 2200 : 1300) && rnd() < 0.7 ? 2 : 1) : 0)
          : first ? await UI.ask({ title: '要蓋什麼？', deed: i, text: '這是你的空地。兩種蓋法的建造費一樣' + (free ? '，這次由工匠鼠代付。' : '，都是 ' + fmt(c) + '。'),
            options: [{ label: '蓋木屋', desc: '過路費 ' + fmt(rentLv(i, 1)) + '。同一條街你的地越多越貴，之後可以一路加蓋到地標。', value: 1, primary: 1 },
              { label: '開連鎖店', desc: '過路費 ' + fmt(chainRent(ns)) + '。看你全島開了幾家（這會是第 ' + ns + ' 家），每多一家全部的店都漲；但不能再加蓋，也不算同一條街的加成。', value: 2 }, { label: '先不要', value: 0 }] })
          : await UI.ask({ title: '要加蓋嗎？', deed: i, text: '這是你的地，目前是' + lvName(i) + '。\n' + (free ? '工匠鼠幫你免費加蓋' : '花 ' + fmt(c) + ' 加蓋') + '之後，過路費從 ' + fmt(rent(i)) + ' 變成 ' + fmt(rentLv(i, l.lv + 1)) + '。', options: [{ label: '加蓋', value: 1, primary: 1 }, { label: '先不要', value: 0 }] });
        if (!up) return; shopPick = up;
      }
      if (c) await charge(p, c); if (p.out) return;
      l.fac = fac; l.lv++; if (t.kind === 'lot' && l.lv === 1) l.shop = shopPick === 2;
      say(isShop(i) ? p.name + ' 在' + t.name + '開了連鎖店，全島第 ' + shopCount(p.id) + ' 家' : p.name + ' 把' + t.name + '蓋成' + lvName(i)); Snd.play('build'); V.burst(i); return;
    }
    const o = P(l.o); let r = rent(i);
    if (l.fac === 'park' && l.lv > 0) { say(p.name + ' 在 ' + o.name + ' 的' + t.name + '公園散步，不用付錢'); return; }
    if (o.skip > 0 && (o.skipWhy.indexOf('診所') >= 0 || o.skipWhy.indexOf('迷霧') >= 0 || o.skipWhy.indexOf('旅館') >= 0)) { say(o.name + ' 不在家，' + p.name + ' 這次免付過路費'); return; }
    if (p.spirit && p.spirit.id === 'turtle') { say('護身龜替 ' + p.name + ' 擋下了' + t.name + '的過路費 ' + fmt(r)); return; }
    if (perk(p) === 'dodge' && rnd() < 0.25) { say(p.name + ' 神出鬼沒，溜過了' + t.name + '，沒付過路費 ' + fmt(r)); UI.bubble(p, '咻——', 'happy'); return; }
    if (l.fac === 'gas') r = r10(r * (D.GAS[p.veh] || D.GAS.walk));   // 加油站：車越好付越多
    if (perk(o) === 'plunder') r = r10(r * 1.2);
    const k = p.cards.indexOf('vip');
    if (k >= 0 && r >= 400 * S.index) { p.cards.splice(k, 1); await note(p, '貴賓券', p.name + ' 用貴賓券抵掉了' + t.name + '的過路費 ' + fmt(r) + '。', 'happy'); return; }
    if (p.spirit && p.spirit.id === 'cloud') r *= 2;
    if (o.spirit && o.spirit.id === 'frog') r *= 2;
    await note(p, '過路費', p.name + ' 停在 ' + o.name + ' 的' + t.name + '（' + lvName(i) + '），付過路費 ' + fmt(r) + (l.fac === 'gas' ? '（' + D.VEH[p.veh || 'walk'].name + '的價錢）' : '') + '。', 'sad');
    await charge(p, r, o); talk(o, 'gain', 'happy'); if (!p.out) talk(p, 'pay', 'sad');
    if (l.fac === 'hotel' && l.lv >= 3 && !p.out) { const n = l.lv - 2; p.skip += n; p.skipWhy = '住在旅館'; say(p.name + ' 被留在' + t.name + '住 ' + n + ' 晚'); }
    if (l.fac === 'mall' && l.lv >= 3 && !o.out) { const n = 20 * (l.lv - 2); o.pts += n; say(o.name + ' 的商場集點活動，多拿 ' + n + ' 點'); }
  }
  G.landLot = landLot;
  G.land = p => land(p);
  async function land(p) {
    const i = p.pos, t = T(i);
    if (t.kind === 'ext') return landLot(p, t.of);
    if (t.kind !== 'sp') return landLot(p, i);
    switch (t.t) {
      case 'S': { const b = X(D.SALARY / 2); gain(p, b); say(p.name + ' 剛好停在起點，多領 ' + fmt(b)); break; }
      case 'B': await bank(p); break;
      case 'M': await shop(p); break;
      case 'N': await news(); break;
      case 'C': await chance(p); break;
      case 'L': await lottery(p); break;
      case 'H': if (p.spirit && !D.SPIRITS[p.spirit.id].good) { say('診所幫 ' + p.name + ' 趕走了' + D.SPIRITS[p.spirit.id].name); p.spirit = null; Snd.play('good'); } else say(p.name + ' 路過診所，順便量了血壓'); break;
      case 'J': p.skip = 2; p.skipWhy = '在迷霧森林迷路'; await note(p, '迷霧森林', p.name + ' 在迷霧森林迷路，要 2 回合才走得出來。', 'sad'); break;
      case 'P': { const good = rnd() < 0.6; attach(p, pickR(Object.keys(D.SPIRITS).filter(k => !!D.SPIRITS[k].good === good))); await G.sleep(800); break; }
      case 'T': { const a = r10(p.cash * 0.1); await note(p, '稅務所', p.name + ' 繳了手上現金的一成：' + fmt(a) + '。', 'sad'); await charge(p, a); break; }
      case 'G': await fishing(p); break;
      case 'V': await garage(p); break;
      case 'K': { const n = 40 + ri(5) * 10; p.pts += n; say(p.name + ' 在集點站拿到 ' + n + ' 點'); Snd.play('coin'); V.float('+' + n + ' 點', i, '#a86400'); break; }
    }
  }

  /* 研究所每週做出來的道具：等級越高越好。1 級基礎（50 點以下）、2 級中階（70 點以下）、
     3 級任何雜貨舖道具或工程機器人、4 級兩張，其中一張一定是研究所限定 */
  function labCards(lv) {
    const pool = max => D.SHOP_IDS.filter(id => D.CARDS[id].cost <= max);
    if (lv <= 1) return [pickR(pool(50))];
    if (lv === 2) return [pickR(pool(70))];
    if (lv === 3) return [rnd() < 0.5 ? 'robot' : pickR(D.SHOP_IDS)];
    return [pickR(D.SHOP_IDS), rnd() < 0.5 ? 'quake' : 'robot'];
  }
  /* 3 級以上的加油站：有車的人路過不停也要付油錢 */
  async function passGas(p) {
    const l = S.lots[p.pos]; if (!l || l.fac !== 'gas' || l.lv < 3 || l.o < 0 || l.o === p.id || p.veh === 'walk') return;
    const o = P(l.o); if (o.out || o.skip > 0) return;
    const f = r10(rent(p.pos) * (D.GAS[p.veh] || 1) * (l.lv >= 4 ? 0.15 : 0.1)); if (f <= 0) return;
    say(p.name + ' 路過 ' + o.name + ' 的' + T(p.pos).name + '，順道加油付了 ' + fmt(f)); await charge(p, f, o);
  }

  /* ---------- 道具卡 ---------- */
  function tileOk(p, id, i) {
    const l = S.lots[i];
    switch (id) {
      case 'rock': case 'net': case 'mine': return T(i).t !== 'S' && !S.rocks.includes(i) && !S.nets.includes(i) && !mines().includes(i);
      case 'ferry': return i !== p.pos;
      case 'termite': case 'quake': return !!l && l.o >= 0 && l.o !== p.id && l.lv > 0;
      case 'green': return !!l && l.o >= 0 && l.o !== p.id && l.lv > 0 && !!l.fac && l.fac !== 'park';
      case 'remodel': return !!l && l.o === p.id && (T(i).kind === 'lot' ? l.lv === 1 : l.lv > 0 && !!l.fac);
      case 'lantern': return !!l && l.o === p.id && l.boost <= 0;
      case 'crew': case 'robot': return !!l && l.o === p.id && canBuild(i);
    }
    return false;
  }
  function usable(p, id) {
    const t = D.CARDS[id].t;
    if (t === 'auto') return '這張會在該付過路費時自動使用，不用手動打出。';
    if (t === 'here') { const h = home(p.pos), l = S.lots[h]; if (!l || l.o < 0 || l.o === p.id) return '要站在對手的地上才能用。'; return funds(p) < value(h) ? '資金不夠買下這塊地。' : ''; }
    if (t === 'foeLot' || t === 'ownLot') { for (let i = 0; i < N; i++) if (tileOk(p, id, i)) return ''; return t === 'ownLot' ? '你現在沒有可以用這張卡的地。' : id === 'green' ? '對手沒有可以綠化的設施。' : '對手沒有建築可以拆。'; }
    if (t === 'anyone') return alive().some(o => o.spirit) ? '' : '現在沒有人身上有島靈。';
    if (id === 'nail') return foes(p).some(o => o.veh !== 'walk') ? '' : '對手都沒有車。';
    if (id === 'bomb') return foes(p).some(o => !o.bomb) ? '' : '對手身上都已經有炸彈了。';
    if (t === 'foe') return foes(p).length ? '' : '沒有對手可以指定。';
    return '';
  }
  G.usable = usable;
  G.garage = garage;
  async function apply(p, id, tg) {
    let o; Snd.play('card');
    switch (id) {
      case 'compass': p.fixed = tg; say(p.name + ' 拿出指路羅盤，決定走 ' + tg + ' 步'); break;
      case 'ferry': p.warp = tg; say(p.name + ' 買了到' + T(tg).name + '的渡船票'); break;
      case 'wind': p.dir = -p.dir; say(p.name + ' 乘著回頭風掉頭走'); break;
      case 'nap': p.stay = true; say(p.name + ' 鋪開午睡墊，這回合原地不動'); break;
      case 'whistle': { o = P(tg); const a = p.pos; p.pos = o.pos; o.pos = a; V.place(p.id, p.pos); V.place(o.id, o.pos); say(p.name + ' 吹了調包哨，和 ' + o.name + ' 交換位置'); break; }
      case 'rock': S.rocks.push(tg); say(p.name + ' 在' + T(tg).name + '放了落石'); break;
      case 'net': S.nets.push(tg); say(p.name + ' 在' + T(tg).name + '設了捕獸網'); break;
      case 'mine': mines().push(tg); say(p.name + ' 在' + T(tg).name + '埋了地雷'); break;
      case 'bomb': o = P(tg); o.bomb = D.BOMB_TURNS; say(p.name + ' 把定時炸彈掛在 ' + o.name + ' 身上，' + D.BOMB_TURNS + ' 回合後爆炸'); UI.bubble(o, '這什麼東西！', 'sad'); break;
      case 'boots': o = P(tg); o.slow = 3; say(p.name + ' 把泥巴靴套在 ' + o.name + ' 腳上'); UI.bubble(o, '黏住了啦！', 'sad'); break;
      case 'tea': o = P(tg); o.skip += 2; o.skipWhy = '喝了安眠茶'; say(p.name + ' 請 ' + o.name + ' 喝安眠茶，暫停 2 回合'); UI.bubble(o, '好睏……', 'sad'); break;
      case 'termite': { const l = L(tg); l.lv--; if (l.lv === 0) l.fac = null; say(p.name + ' 放白蟻把' + T(tg).name + '啃成' + lvName(tg)); V.burst(tg); break; }
      case 'magpie': o = P(tg);
        if (o.cards.length) { const c = o.cards.splice(ri(o.cards.length), 1)[0]; if (p.cards.length < D.HAND) p.cards.push(c); say('喜鵲從 ' + o.name + ' 手上叼走了' + D.CARDS[c].name); }
        else say(o.name + ' 手上沒有道具，喜鵲白跑一趟'); break;
      case 'nail': o = P(tg); say(p.name + ' 撒了圖釘，' + o.name + ' 的' + D.VEH[o.veh].name + '爆胎報廢'); setVeh(o, 'walk'); UI.bubble(o, '我的車！', 'sad'); break;
      case 'audit': { o = P(tg); const a = r10(o.cash * 0.15); say(p.name + ' 寄查帳單給 ' + o.name + '，要補繳 ' + fmt(a)); await charge(o, a); break; }
      case 'seize': { const i = home(p.pos), l = L(i), v = value(i); o = P(l.o); await charge(p, v, o); if (!p.out) { l.o = p.id; say(p.name + ' 用強購令以 ' + fmt(v) + ' 買走 ' + o.name + ' 的' + T(i).name); V.burst(i); } break; }
      case 'potluck': { const a = alive(), avg = Math.round(a.reduce((s, q) => s + q.cash, 0) / a.length); a.forEach(q => { q.cash = avg; }); say(p.name + ' 煮了大鍋飯，所有人的現金平分成 ' + fmt(avg)); break; }
      case 'bell': o = P(tg); if (o.spirit) { say(p.name + ' 搖鈴趕走了 ' + o.name + ' 身上的' + D.SPIRITS[o.spirit.id].name); o.spirit = null; } break;
      case 'lantern': L(tg).boost = 5; say(p.name + ' 在' + T(tg).name + '掛上花燈，過路費加倍 5 天'); break;
      case 'green': { const l = L(tg), was = lvName(tg); o = P(l.o); l.fac = 'park'; say(p.name + ' 發出綠化令，' + o.name + ' 的' + T(tg).name + '從' + was + '變成' + lvName(tg) + '，再也收不到過路費'); V.burst(tg); UI.bubble(o, '我的搖錢樹！', 'sad'); break; }
      case 'remodel': {
        if (T(tg).kind === 'lot') { const l0 = L(tg); l0.shop = !isShop(tg); say(p.name + ' 把' + T(tg).name + (l0.shop ? '改成連鎖店，全島 ' + shopCount(p.id) + ' 家' : '改回木屋')); V.burst(tg); Snd.play('build'); break; }
        const l = L(tg), diff = k => Math.max(0, valueAs(tg, k) - value(tg));
        const nf = p.ai ? (['hotel', 'mall', 'gas'].find(k => k !== l.fac && funds(p) - diff(k) >= AIc(p).reserve * S.index) || '')
          : await UI.ask({ title: '改建' + T(tg).name, deed: tg, text: '現在是' + lvName(tg) + '，要改成什麼？等級不變。',
            options: Object.keys(D.FAC).filter(k => k !== l.fac).map(k => ({ label: D.FAC[k].name, desc: (diff(k) ? '要補差價 ' + fmt(diff(k)) + '・' : '') + '過路費 ' + fmt(rentLv(tg, l.lv, k)), value: k })).concat([{ label: '取消', value: '' }]) });
        if (!nf || funds(p) < diff(nf)) { p.cards.push(id); say(nf ? p.name + ' 的錢不夠補差價，改建取消' : p.name + ' 決定先不改建'); break; }
        const d = diff(nf); if (d) await charge(p, d); if (p.out) break;
        l.fac = nf; say(p.name + ' 把' + T(tg).name + '改建成' + lvName(tg) + (d ? '，補了 ' + fmt(d) : '')); V.burst(tg); Snd.play('build'); break;
      }
      case 'robot': { const l = L(tg); l.lv = Math.min(maxLv(tg), l.lv + 2); say(p.name + ' 派出工程機器人，把' + T(tg).name + '一口氣蓋成' + lvName(tg)); V.burst(tg); Snd.play('build'); break; }
      case 'quake': {
        const t = T(tg), hit = [];
        if (t.kind === 'big') { const l = L(tg); l.lv = Math.max(0, l.lv - 2); if (l.lv === 0) l.fac = null; hit.push(tg); }
        else for (let j = 0; j < N; j++) { const l = S.lots[j]; if (l && T(j).kind === 'lot' && T(j).d === t.d && l.o >= 0 && l.o !== p.id && l.lv > 0) { l.lv--; hit.push(j); } }
        hit.forEach(j => V.burst(j)); Snd.play('boom');
        say(p.name + ' 啟動地震儀，' + (t.kind === 'big' ? t.name + '震成' + lvName(tg) : t.name.replace(/ \d+ 號$/, '') + '有 ' + hit.length + ' 棟建築各降一級')); break;
      }
      case 'crew': L(tg).lv++; say(p.name + ' 派工班把' + T(tg).name + '蓋成' + lvName(tg)); V.burst(tg); Snd.play('build'); break;
      case 'good': case 'bad': { const s = S.stocks[tg]; s.force = 3; s.dir = id === 'good' ? 1 : -1; say(p.name + ' 放出' + D.STOCKS[tg].name + '的' + (id === 'good' ? '好' : '壞') + '消息'); break; }
    }
    UI.refresh();
  }
  async function useCard(p, k) {
    const id = p.cards[k], cd = D.CARDS[id], why = usable(p, id); let tg = null;
    if (why) { await UI.ask({ title: cd.name, text: why, options: OK }); return; }
    switch (cd.t) {
      case 'steps': tg = await UI.ask({ title: cd.name, text: '這回合要走幾步？', row: 1, options: [1, 2, 3, 4, 5, 6].map(n => ({ label: String(n), value: n })).concat([{ label: '取消', value: 0 }]) }); if (!tg) return; break;
      case 'tile': case 'foeLot': case 'ownLot': tg = await UI.pickTile(cd.name + '：在地圖上點一格發亮的格子', i => tileOk(p, id, i)); if (tg == null) return; break;
      case 'foe': tg = await UI.pickPlayer(cd.name, cd.desc, id === 'nail' ? foes(p).filter(o => o.veh !== 'walk') : id === 'bomb' ? foes(p).filter(o => !o.bomb) : foes(p)); if (tg == null) return; break;
      case 'anyone': tg = await UI.pickPlayer(cd.name, cd.desc, alive().filter(o => o.spirit)); if (tg == null) return; break;
      case 'stock': tg = await UI.pickStock(cd.name, cd.desc); if (tg == null) return; break;
    }
    p.cards.splice(k, 1); await apply(p, id, tg);
  }

  /* ---------- 電腦玩家 ---------- */
  function score(p, j) {
    j = home(j); const l = S.lots[j], t = T(j);
    if (l) {
      if (l.o < 0) return funds(p) - price(j) >= AIc(p).reserve * S.index ? 400 : 0;
      if (l.o === p.id) return canBuild(j) ? 300 : 0;
      const o = P(l.o); if (o.skip > 0 || (p.spirit && p.spirit.id === 'turtle')) return 0; return -rent(j);
    }
    return { K: 200, P: 100, T: -300, J: -600, G: 150 }[t.t] || 0;
  }
  function danger(p, dir) { let s = 0; for (let k = 1; k <= 6; k++) s += Math.max(0, -score(p, (p.pos + dir * k + N * 2) % N)); return s; }
  function aiStocks(p) {
    for (let i = 0; i < S.stocks.length; i++) {
      const s = S.stocks[i];
      if (p.stk[i] > 0 && (s.price > p.cost[i] * 1.3 || (s.chg < -0.04 && rnd() < 0.5))) { const n = p.stk[i]; G.sellStock(p, i, n); say(p.name + ' 賣出 ' + n + ' 張' + D.STOCKS[i].name); }
    }
    const spare = funds(p) - AIc(p).reserve * 3 * S.index; if (spare <= 0) return;
    let b = -1; S.stocks.forEach((s, i) => { const v = s.force > 0 ? s.dir : s.chg; if (v > 0.01 && (b < 0 || v > (S.stocks[b].force > 0 ? S.stocks[b].dir : S.stocks[b].chg))) b = i; });
    if (b < 0) return;
    const n = Math.min(5, Math.floor(spare * 0.4 / (S.stocks[b].price * 100)));
    if (n > 0 && !G.buyStock(p, b, n)) say(p.name + ' 買進 ' + n + ' 張' + D.STOCKS[b].name);
  }
  function aiShorts(p) {
    const h = shp(p);
    for (let i = 0; i < S.stocks.length; i++) {
      const s = S.stocks[i], c = p.shc[i];
      if (h[i] > 0 && (s.price < c * 0.82 || s.price > c * 1.15 || (s.force > 0 && s.dir > 0))) { const n = h[i]; G.coverStock(p, i, n); say(p.name + ' 回補 ' + n + ' 張' + D.STOCKS[i].name); }
    }
    const spare = funds(p) - AIc(p).reserve * 3 * S.index; if (spare <= 0 || rnd() > 0.5) return;
    const sig = s => s.force > 0 ? s.dir : s.chg;
    let b = -1; S.stocks.forEach((s, i) => { if (!p.stk[i] && sig(s) < -0.025 && (b < 0 || sig(s) < sig(S.stocks[b]))) b = i; });
    if (b < 0) return;
    const n = Math.min(5, Math.floor(spare * 0.3 / (S.stocks[b].price * 100)));
    if (n > 0 && !G.shortStock(p, b, n)) say(p.name + ' 放空 ' + n + ' 張' + D.STOCKS[b].name);
  }
  async function aiPre(p) {
    const a = AIc(p);
    if (rnd() < a.stock) { aiStocks(p); aiShorts(p); }
    for (const id of p.cards.slice()) {
      if (p.out) return;
      const fs = foes(p); if (!fs.length) break;
      if (!p.cards.includes(id) || usable(p, id)) continue;
      const rich = fs.slice().sort((x, y) => worth(y) - worth(x))[0];
      let tg = null, use = false;
      switch (id) {
        case 'compass': { let best = 1, bs = -1e9, worst = 0; for (let n = 1; n <= 6; n++) { const s = score(p, (p.pos + p.dir * n + N) % N); if (s > bs) { bs = s; best = n; } if (s < worst) worst = s; } if (!p.stay && p.warp < 0 && (worst <= -1500 * S.index || bs >= 400)) { tg = best; use = true; } break; }
        case 'rock': { const m = lotsOf(p).filter(i => L(i).lv > 0 && tileOk(p, id, i)).sort((x, y) => rent(y) - rent(x)); if (m.length && rnd() < a.card) { tg = m[0]; use = true; } break; }
        case 'net': case 'mine': if (rnd() < a.card * 0.7) { tg = (rich.pos + rich.dir * (1 + ri(6)) + N) % N; use = tileOk(p, id, tg); } break;
        case 'boots': case 'tea': case 'audit': if (rnd() < a.card * 0.6) { tg = rich.id; use = true; } break;
        case 'bomb': { const o = fs.filter(q => !q.bomb && gap(q.pos, p.pos) > 2).sort((x, y) => worth(y) - worth(x))[0]; if (o && rnd() < a.card * 0.7) { tg = o.id; use = true; } break; }
        case 'magpie': if (rich.cards.length && rnd() < a.card * 0.6) { tg = rich.id; use = true; } break;
        case 'nail': { const o = fs.filter(q => q.veh !== 'walk').sort((x, y) => worth(y) - worth(x))[0]; if (o && rnd() < a.card * 0.7) { tg = o.id; use = true; } break; }
        case 'whistle': if (danger(p, p.dir) > 2500 * S.index) { const o = fs.slice().sort((x, y) => danger(p, p.dir) - 0)[0]; tg = o.id; use = rnd() < a.card; } break;
        case 'green': { let b = -1; for (let i = 0; i < N; i++) if (tileOk(p, id, i) && (b < 0 || rent(i) > rent(b))) b = i; if (b >= 0) { tg = b; use = true; } break; }
        case 'remodel': { const m = lotsOf(p).filter(i => L(i).fac === 'park' && L(i).lv > 0); if (!m.length) { const h = lotsOf(p).filter(i => T(i).kind === 'lot' && L(i).lv === 1 && !isShop(i) && streetCount(i) < 2 && shopCount(p.id) >= 2); if (h.length) { tg = h[0]; use = true; } break; } if (m.length && funds(p) - (valueAs(m[0], 'hotel') - value(m[0])) >= a.reserve * S.index) { tg = m[0]; use = true; } break; }
        case 'quake':
        case 'termite': { let b = -1; for (let i = 0; i < N; i++) if (tileOk(p, id, i) && L(i).lv >= 2 && (b < 0 || rent(i) > rent(b))) b = i; if (b >= 0) { tg = b; use = true; } break; }
        case 'lantern': { const m = lotsOf(p).filter(i => tileOk(p, id, i) && L(i).lv >= 2).sort((x, y) => rent(y) - rent(x)); if (m.length) { tg = m[0]; use = true; } break; }
        case 'robot':
        case 'crew': { const m = lotsOf(p).filter(i => tileOk(p, id, i)).sort((x, y) => T(y).base - T(x).base); if (m.length) { tg = m[0]; use = true; } break; }
        case 'seize': use = funds(p) - value(home(p.pos)) >= a.reserve * S.index; break;
        case 'ferry': { let b = -1; for (let i = 0; i < N; i++) if (S.lots[i] && L(i).o < 0 && price(i) <= funds(p) - a.reserve * S.index && (b < 0 || T(i).base > T(b).base)) b = i; if (b >= 0 && !p.stay && !p.fixed && rnd() < a.card) { tg = b; use = true; } break; }
        case 'wind': use = danger(p, p.dir) > danger(p, -p.dir) + 1500 * S.index; break;
        case 'nap': { const h = home(p.pos), l = S.lots[h]; use = !!l && l.o === p.id && canBuild(h) && funds(p) - upCost(h) >= a.reserve * S.index && !p.fixed && p.warp < 0; break; }
        case 'potluck': { const avg = fs.reduce((s, q) => s + q.cash, 0) / fs.length; use = p.cash < avg * 0.5; break; }
        case 'bell': if (p.spirit && !D.SPIRITS[p.spirit.id].good) { tg = p.id; use = true; } else if (rich.spirit && D.SPIRITS[rich.spirit.id].good) { tg = rich.id; use = true; } break;
        case 'good': { let b = -1; p.stk.forEach((n, i) => { if (n > 0 && (b < 0 || n > p.stk[b])) b = i; }); if (b >= 0 && S.stocks[b].force <= 0) { tg = b; use = true; } break; }
        case 'bad': { let b = -1; shp(p).forEach((n, i) => { if (n > 0 && (b < 0 || n > p.sh[b])) b = i; }); if (b < 0) rich.stk.forEach((n, i) => { if (n > 0 && !p.stk[i] && (b < 0 || n > rich.stk[b])) b = i; }); if (b >= 0 && S.stocks[b].force <= 0) { tg = b; use = true; } break; }
      }
      if (use) { p.cards.splice(p.cards.indexOf(id), 1); await apply(p, id, tg); await G.sleep(900); }
    }
    const mx = D.VEH[p.veh].dice; p.dice = mx === 1 ? 1 : (danger(p, p.dir) > 1500 * S.index || rnd() < 0.6 ? mx : 1);
  }

  /* ---------- 回合 ---------- */
  async function humanPre(p) {
    for (;;) {
      UI.refresh();
      const a = await UI.waitAction(p);
      if (a === 'roll') return;
      if (a === 'cards') { const k = await UI.hand(p); if (k != null) await useCard(p, k); }
      else if (a === 'stocks') await UI.stocks(p);
      else if (a === 'assets') await UI.assets(p);
      if (p.out) return;
    }
  }
  async function turn(p) {
    await turnBody(p);
    if (!p.out && !S.over && p.bomb > 0) { p.bomb--; UI.refresh(); if (p.bomb <= 0) await explode(p); }   // 定時炸彈每過一個回合倒數一次
  }
  async function turnBody(p) {
    tidy();
    S.cur = p.id; V.follow(p.id); UI.refresh();
    if (p.skip > 0) { p.skip--; say(p.name + ' ' + p.skipWhy + '，這回合暫停' + (p.skip ? '（還要 ' + p.skip + ' 回合）' : '')); await G.sleep(1000); return; }
    if (p.spirit) {
      if (p.spirit.id === 'moth' && rnd() < 0.4) { say('瞌睡蛾讓 ' + p.name + ' 睡過頭，這回合暫停'); UI.bubble(p, 'Zzz……', 'sad'); await G.sleep(1100); return; }
      if (p.spirit.id === 'cat') { const a = r10(p.cash * 0.05); if (a > 0) { p.cash -= a; say('偷吃貓叼走了 ' + p.name + ' 的 ' + fmt(a)); V.float('-' + fmt(a), p.pos, '#d9363e'); } }
    }
    UI.banner(p.name + ' 的回合', p.ci); if (rnd() < 0.3) talk(p, 'turn', 'normal');
    if (p.ai) { await G.sleep(700); await aiPre(p); } else await humanPre(p);
    if (p.out) return;
    if (p.warp >= 0) {
      const d = p.warp; p.warp = -1; p.fixed = 0; p.stay = false; p.pos = d; V.place(p.id, d); say(p.name + ' 搭船抵達' + T(d).name); await G.sleep(500);
      if (await stepOn(p) !== 'halt') await land(p);
      UI.refresh(); await G.sleep(p.ai ? 700 : 300); return;
    }
    let n;
    if (p.stay) { p.stay = false; p.fixed = 0; n = 0; }
    else if (p.fixed) { n = p.fixed; p.fixed = 0; }
    else { const ds = await UI.dice(Math.max(1, Math.min(p.dice, D.VEH[p.veh].dice))); n = ds.reduce((a, b) => a + b, 0); say(p.name + ' 擲出 ' + ds.join(' + ') + (ds.length > 1 ? ' = ' + n : '')); }
    if (p.slow > 0 && n > 0) { p.slow--; n = 1; say('泥巴靴黏住了 ' + p.name + '，只能走 1 步'); }
    p.pts += 5 + n;
    if (await walk(p, n) && !p.out) await land(p);
    UI.refresh(); await G.sleep(p.ai ? 700 : 300);
  }
  async function weekly() {
    const wk = Math.floor((S.day - 1) / 7), lines = [];
    for (const p of alive()) {
      const it = Math.round(p.dep * (perk(p) === 'saver' ? 0.04 : 0.02)), lo = Math.round(p.loan * 0.04), dv = Math.round(stockVal(p) * (perk(p) === 'dividend' ? 0.03 : 0.015));
      const fee = Math.round(shortSize(p) * D.SHORT_FEE);
      p.dep += it; p.loan += lo; p.cash += dv; if (fee) { await charge(p, fee); if (p.out) continue; }
      let s = p.name + '：存款利息 +' + fmt(it); if (dv) s += '、股利 +' + fmt(dv); if (fee) s += '、放空借券費 ' + fmt(fee); if (lo) s += '、貸款利息 ' + fmt(lo) + ' 滾入本金';
      const got = []; lotsOf(p).forEach(i => { if (L(i).fac === 'lab') labCards(L(i).lv).forEach(id => { if (p.cards.length < D.HAND) { p.cards.push(id); got.push(D.CARDS[id].name); } }); });
      if (got.length) s += '、研究所送來' + got.join('、');
      lines.push(s);
    }
    const win = 1 + ri(12), ws = alive().filter(p => tk(p).indexOf(win) >= 0);
    if (ws.length) { const share = Math.round(S.jackpot / ws.length); ws.forEach(p => { p.cash += share; }); lines.push('彩券開出 ' + win + ' 號，' + ws.map(p => p.name).join('、') + ' 中獎，' + (ws.length > 1 ? '各得 ' : '獨得 ') + fmt(share)); S.jackpot = X(5000); }
    else { if (alive().some(p => tk(p).length)) lines.push('彩券開出 ' + win + ' 號，沒有人中獎，獎金繼續累積'); S.jackpot += X(3000); }
    S.players.forEach(p => { p.tickets = []; p.ticket = 0; });
    if (wk % 3 === 0) { S.index = r1(S.index + 0.1); lines.push('物價上漲，物價指數來到 ' + S.index.toFixed(1)); }
    lines.forEach(say); UI.refresh();
    await announce('第 ' + wk + ' 週結算', lines.join('\n'));
    await news();
  }
  async function endDay() {
    S.day++; tickStocks();
    for (let i = 0; i < N; i++) { const l = S.lots[i]; if (l && l.boost > 0) l.boost--; }
    for (const k in S.distFx) if (--S.distFx[k].d <= 0) delete S.distFx[k];
    for (const k in S.secFx) if (--S.secFx[k].d <= 0) delete S.secFx[k];
    for (const p of alive()) if (p.spirit && --p.spirit.d <= 0) { say(D.SPIRITS[p.spirit.id].name + '離開了 ' + p.name); p.spirit = null; }
    for (const s of S.spirits) s.pos = (s.pos + ri(5) - 2 + N) % N;
    if ((S.day - 1) % 7 === 0) await weekly();
    if (S.opt.days && S.day > S.opt.days && !S.over) { S.day = S.opt.days; await finish(); }
    UI.refresh();
  }
  async function finish() {
    if (S.over) { if (IT.fail) IT.fail(new Error('finish twice')); return; }
    S.over = true; clearSave();
    const rank = S.players.slice().sort((a, b) => (a.out - b.out) || (worth(b) - worth(a)));
    say('遊戲結束，' + rank[0].name + ' 獲勝'); Snd.play('win'); UI.refresh();
    if (G.spd < 99) { V.fireworks(true); V.emote(rank[0].id, 'happy'); }
    if (G.onEnd) { G.onEnd(rank); return; }
    await UI.end(rank); IT.toTitle();
  }
  async function run() {
    const my = S;   // 換了新的一局，這個迴圈就要停
    try {
      while (S === my && !S.over) {
        const p = S.players[S.cur];
        if (!p.out) { save(); await turn(p); }
        if (S !== my) return;
        if (alive().length <= 1) { await finish(); break; }
        let nx = S.cur;
        do { nx++; if (nx >= S.players.length) { nx = 0; await endDay(); if (S !== my || S.over) break; } } while (S.players[nx].out);
        if (S !== my || S.over) break;
        S.cur = nx;
        if (G.stopDay && S.day >= G.stopDay) { G.stopDay = 0; G.spd = 1; UI.refresh(); if (G.onStop) G.onStop(); return; }
      }
    } catch (e) { if (e !== ABORT) { console.error(e); if (IT.fail) IT.fail(e); } }
  }
  G.resume = run;

  /* ---------- 開局、存檔 ---------- */
  function save() { if (G.spd >= 99) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function clearSave() { try { localStorage.removeItem(KEY); } catch (e) {} }
  G.hasSave = function () { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
  function begin() {
    N = map.n; V.setMap(map); V.demo(false);
    S.players.forEach(p => { if (!p.out) V.place(p.id, p.pos); });
    UI.showGame(); UI.refresh(); run();
  }
  function blank(mapIdx, players, days) {
    map = G.map = D.buildMap(D.MAPS[mapIdx]); N = map.n;
    S = G.S = { v: 4, map: mapIdx, day: 1, index: 1, cur: 0, over: false, log: [], opt: { days }, players,
      lots: map.path.map(t => t.kind === 'lot' || t.kind === 'big' ? { o: -1, lv: 0, fac: null, boost: 0 } : null), rocks: [], nets: [], mines: [], spirits: [],
      stocks: D.STOCKS.map(s => ({ price: s.p, hist: [s.p], chg: 0, trend: 0, force: 0, dir: 1 })), secFx: {}, distFx: {}, jackpot: 5000 };
    for (let i = 0, k = Math.max(3, Math.min(5, Math.round(N / 22))); i < k; i++) spawnSpirit();
    for (let i = 0; i < 14; i++) tickStocks();
  }
  G.newGame = function (cfg) {
    G.abort();
    blank(cfg.map, cfg.players.map((c, i) => ({ id: i, ci: c.ci, name: c.name, ai: c.ai, cash: cfg.cash, dep: cfg.cash, loan: 0, pts: 60, pos: 0, dir: 1, skip: 0, skipWhy: '', slow: 0, cards: [], stk: D.STOCKS.map(() => 0), cost: D.STOCKS.map(() => 0), sh: D.STOCKS.map(() => 0), shc: D.STOCKS.map(() => 0), spirit: null, tickets: [], out: false, fixed: 0, stay: false, warp: -1, dice: D.VEH[cfg.veh || D.START_VEH].dice, veh: cfg.veh || D.START_VEH, st: { in: 0, out: 0, lots: 0 } })), cfg.days);
    S.players.forEach(p => { if (perk(p) === 'angler') p.cards.push(pickR(D.SHOP_IDS), pickR(D.SHOP_IDS)); });
    begin();
  };
  G.load = function () {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!d || d.v !== 4 || !D.MAPS[d.map] || d.over) { clearSave(); return false; }   // v4：地圖加長、大型用地占兩格路，舊存檔的格子對不上
    G.abort(); map = G.map = D.buildMap(D.MAPS[d.map]); S = G.S = d; begin(); return true;
  };
  /* 標題畫面的展示用島嶼：隨機蓋一些房子，不進行遊戲 */
  G.demoState = function () {
    G.abort();
    const order = [0, 1, 2, 3, 4, 5].sort(() => rnd() - 0.5);
    blank(0, [0, 1, 2, 3].map(i => ({ id: i, ci: order[i], name: '', ai: true, out: false, pos: 0, dir: 1, veh: D.VEH_ORDER[i % 3], spirit: null, stk: [], cost: [], cards: [], cash: 0, dep: 0, loan: 0 })), 0);
    S.over = true; S.players.forEach(p => { p.pos = ri(N); });
    S.lots.forEach((l, i) => { if (l && rnd() < 0.75) { l.o = ri(4); l.lv = ri(maxLv(i) + 1); l.shop = T(i).kind === 'lot' && l.lv === 1 && rnd() < 0.6; if (T(i).kind === 'big' && l.lv) l.fac = pickR(Object.keys(D.FAC)); } });
    V.setMap(map); S.players.forEach(p => V.place(p.id, p.pos)); V.demo(true);
  };
})(window.IT);
