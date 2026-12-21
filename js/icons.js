/* 島嶼大亨 — 格子與設施的圖示：用 canvas 畫的單色圖案，取代原本的單一中文字
   IT.Icon.draw(k, id, cx, cy, size, fg, bg)：在 (cx, cy) 畫一個約 size 見方的圖示。
   fg 是圖案顏色，bg 是底色（用來挖出窗戶、眼睛這類細節）。id 是 D.TILE 的代號、D.FAC 的代號，或 'big'、'lot'。 */
(function (IT) {
  'use strict';
  const PI = Math.PI, I = IT.Icon = {};
  let k, fg, bg;
  const fill = c => { k.fillStyle = c || fg; k.fill(); };
  const rect = (x, y, w, h, c) => { k.fillStyle = c || fg; k.fillRect(x, y, w, h); };
  const rr = (x, y, w, h, r, c) => { k.beginPath(); k.moveTo(x + r, y); k.arcTo(x + w, y, x + w, y + h, r); k.arcTo(x + w, y + h, x, y + h, r); k.arcTo(x, y + h, x, y, r); k.arcTo(x, y, x + w, y, r); k.closePath(); fill(c); };
  const circ = (x, y, r, c) => { k.beginPath(); k.arc(x, y, r, 0, PI * 2); fill(c); };
  const ring = (x, y, r, w, c) => { k.beginPath(); k.arc(x, y, r, 0, PI * 2); k.lineWidth = w; k.strokeStyle = c || fg; k.stroke(); };
  const poly = (p, c) => { k.beginPath(); for (let i = 0; i < p.length; i += 2) { if (i) k.lineTo(p[i], p[i + 1]); else k.moveTo(p[i], p[i + 1]); } k.closePath(); fill(c); };
  const line = (p, w, c) => { k.beginPath(); for (let i = 0; i < p.length; i += 2) { if (i) k.lineTo(p[i], p[i + 1]); else k.moveTo(p[i], p[i + 1]); } k.lineWidth = w; k.lineCap = 'round'; k.lineJoin = 'round'; k.strokeStyle = c || fg; k.stroke(); };
  const star = (x, y, R, r, c) => { const p = []; for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? r : R; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } poly(p, c); };
  const bag = () => { k.beginPath(); k.arc(0, -12, 15, PI, 0); k.lineWidth = 7; k.lineCap = 'round'; k.strokeStyle = fg; k.stroke(); poly([-30, -14, 30, -14, 36, 40, -36, 40]); circ(-15, -3, 4, bg); circ(15, -3, 4, bg); };

  const ICONS = {
    /* 起點：旗子 */
    S() { line([-24, -40, -24, 40], 8); poly([-18, -38, 36, -20, -18, -2]); line([-38, 40, -10, 40], 8); },
    /* 銀行：有柱子的房子 */
    B() { poly([0, -42, 44, -18, -44, -18]); circ(0, -27, 5, bg); rect(-38, -14, 76, 7); [-30, -10, 10, 30].forEach(x => rect(x - 5, -3, 10, 28)); rect(-40, 27, 80, 7); rect(-46, 36, 92, 7); },
    /* 雜貨舖：有遮雨棚的店面 */
    M() {
      poly([-34, -40, 34, -40, 42, -17, -42, -17]); [-31.5, -10.5, 10.5, 31.5].forEach(x => circ(x, -17, 10.5));
      line([-16, -38, -21, -13], 4, bg); line([0, -38, 0, -13], 4, bg); line([16, -38, 21, -13], 4, bg);
      rect(-33, 0, 66, 40); rect(-24, 9, 21, 16, bg); rect(6, 9, 18, 31, bg); rect(-40, 37, 80, 6);
    },
    /* 報社：報紙 */
    N() { rr(-38, -38, 76, 76, 7); rect(-28, -28, 56, 12, bg); rect(-28, -8, 24, 24, bg); [-8, 2, 12].forEach(y => rect(4, y, 24, 5, bg)); rect(-28, 24, 56, 5, bg); },
    /* 機運籤：問號 */
    C() { k.font = '900 104px "Arial Black", "Segoe UI", Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = fg; k.fillText('?', 0, 6); },
    /* 彩券行：票券 */
    L() { k.save(); k.rotate(-0.22); rr(-42, -25, 84, 50, 8); circ(-42, 0, 9, bg); circ(42, 0, 9, bg); star(-12, 0, 17, 7.5, bg); [-16, -5, 6].forEach(y => rect(18, y, 4, 7, bg)); rect(18, 17, 4, 5, bg); k.restore(); },
    /* 診所：十字 */
    H() { rr(-14, -40, 28, 80, 5); rr(-40, -14, 80, 28, 5); },
    /* 迷霧森林：樹和霧 */
    J() { poly([0, -44, 19, -18, -19, -18]); poly([0, -30, 27, 6, -27, 6]); rect(-6, 6, 12, 10); line([-40, 22, 22, 22], 9); line([-20, 38, 40, 38], 9); line([32, 22, 40, 22], 9); line([-40, 38, -32, 38], 9); },
    /* 島靈祠：小精靈 */
    P() { k.beginPath(); k.moveTo(-30, -8); k.arc(0, -8, 30, PI, 0); k.lineTo(30, 38); k.quadraticCurveTo(20, 22, 10, 38); k.quadraticCurveTo(0, 22, -10, 38); k.quadraticCurveTo(-20, 22, -30, 38); k.closePath(); fill(); circ(-11, -8, 6.5, bg); circ(11, -8, 6.5, bg); k.beginPath(); k.ellipse(0, 9, 5, 6.5, 0, 0, PI * 2); fill(bg); },
    /* 稅務所：百分比 */
    T() { line([24, -36, -24, 36], 10); ring(-22, -22, 12, 9); ring(22, 22, 12, 9); },
    /* 釣魚場：魚 */
    G() { k.beginPath(); k.ellipse(-10, 0, 32, 20, 0, 0, PI * 2); fill(); poly([14, 0, 44, -22, 36, 0, 44, 22]); circ(-24, -4, 5, bg); k.beginPath(); k.arc(-10, 0, 13, -0.9, 0.9); k.lineWidth = 5; k.lineCap = 'round'; k.strokeStyle = bg; k.stroke(); },
    /* 集點站：星星 */
    K() { star(0, 2, 44, 19); },
    /* 車行：汽車 */
    V() { rr(-44, -6, 88, 26, 9); poly([-28, -4, -16, -30, 14, -30, 30, -4]); poly([-18, -7, -11, -23, -3, -23, -3, -7], bg); poly([4, -7, 4, -23, 11, -23, 20, -7], bg); circ(-23, 20, 13, bg); circ(23, 20, 13, bg); circ(-23, 20, 8.5); circ(23, 20, 8.5); },

    /* 大型用地：一排大樓 */
    big() {
      rect(-15, -42, 30, 84); rect(-42, -8, 23, 50); rect(19, -22, 23, 64);
      [-34, -20, -6, 8].forEach(y => { rect(-10, y, 7, 8, bg); rect(3, y, 7, 8, bg); }); rect(-5, 26, 10, 16, bg);
      [2, 16, 30].forEach(y => rect(-36, y, 11, 7, bg)); [-12, 2, 16, 30].forEach(y => rect(25, y, 11, 7, bg));
    },
    /* 一般土地：小房子 */
    lot() { poly([0, -42, 44, -2, 30, -2, 30, 40, -30, 40, -30, -2, -44, -2]); rect(-9, 14, 18, 26, bg); },

    /* 設施 */
    hotel() { line([-38, -26, -38, 30], 9); line([38, 4, 38, 30], 9); rect(-38, 6, 76, 14); rr(-30, -10, 22, 13, 5); k.beginPath(); k.moveTo(-4, 6); k.lineTo(-4, -2); k.arcTo(-4, -10, 4, -10, 8); k.lineTo(30, -10); k.arcTo(38, -10, 38, -2, 8); k.lineTo(38, 6); k.closePath(); fill(); },
    mall: bag,
    lab() { rr(-14, -44, 28, 8, 3); poly([-9, -38, 9, -38, 9, -14, 34, 30, 28, 40, -28, 40, -34, 30, -9, -14]); poly([-18, 10, 18, 10, 27, 27, 24, 33, -24, 33, -27, 27], bg); circ(-7, 22, 4.5); circ(8, 19, 3.5); circ(2, 28, 2.5); },
    park() { circ(0, -14, 27); circ(-20, 2, 15); circ(20, 2, 15); rect(-6, 8, 12, 30); line([-30, 40, 30, 40], 7); },
    gas() { rr(-34, -40, 46, 76, 7); rr(-27, -32, 32, 22, 3, bg); rect(-40, 34, 58, 8); line([12, 14, 28, 14, 28, -18, 20, -28], 7); circ(-11, 12, 7, bg); }
  };

  I.has = id => !!ICONS[id];
  I.draw = function (ctx, id, cx, cy, size, f, b) {
    const fn = ICONS[id]; if (!fn) return false;
    k = ctx; fg = f || '#fff'; bg = b || '#000';
    k.save(); k.translate(cx, cy); k.scale(size / 100, size / 100); fn(); k.restore();
    return true;
  };
})(window.IT);
