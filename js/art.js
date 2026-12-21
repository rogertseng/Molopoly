/* 島嶼大亨 — 角色繪製：全部用 canvas 向量畫，不依賴圖片檔 */
(function (IT) {
  'use strict';
  const A = IT.Art = {}, cache = {}, PI = Math.PI;

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
    return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')';
  }
  function ell(c, x, y, rx, ry, fill) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, PI * 2); c.fillStyle = fill; c.fill(); }
  function poly(c, p, fill) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fillStyle = fill; c.fill(); }
  A.shade = shade; A.ell = ell; A.poly = poly;

  /* 畫一張臉（沒有 WebGL 時的備用頭像）。以半徑 50 為設計單位，(x,y) 是臉的中心 */
  A.face = function (c, ch, mood, x, y, r) {
    c.save(); c.translate(x, y); c.scale(r / 50, r / 50);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const L = ch.look, dk = '#3b2733', ex = 17, ey = 2;
    ell(c, 0, -4, 50, 48, L.hair);                                             // 後面的頭髮
    c.beginPath(); c.moveTo(-40, -6); c.quadraticCurveTo(-42, 34, 0, 46); c.quadraticCurveTo(42, 34, 40, -6); c.quadraticCurveTo(38, -40, 0, -40); c.quadraticCurveTo(-38, -40, -40, -6); c.fillStyle = L.skin; c.fill();
    poly(c, [-44, -6, -40, -44, 0, -50, 40, -44, 44, -6, 30, -20, 22, -6, 12, -22, 2, -8, -8, -22, -18, -6, -28, -20], L.hair);   // 瀏海
    ell(c, -30, 18, 7, 4, 'rgba(255,115,125,.4)'); ell(c, 30, 18, 7, 4, 'rgba(255,115,125,.4)');
    c.strokeStyle = dk; c.lineWidth = 3.5;
    if (mood === 'happy') [-ex, ex].forEach(px => { c.beginPath(); c.arc(px, ey + 4, 7, PI * 1.12, PI * 1.88); c.stroke(); });
    else {
      [-ex, ex].forEach(px => { ell(c, px, ey, 7.5, 9.5, '#fff'); ell(c, px, ey + 1, 6, 8, L.eye); ell(c, px, ey + 1, 3, 4.5, dk); ell(c, px - 2.5, ey - 3, 2.2, 2.2, '#fff'); c.beginPath(); c.arc(px, ey + 2, 9, PI * 1.15, PI * 1.85); c.stroke(); });
      if (mood === 'sad') { c.lineWidth = 2.5; c.beginPath(); c.moveTo(-ex - 9, ey - 12); c.lineTo(-ex + 6, ey - 17); c.moveTo(ex + 9, ey - 12); c.lineTo(ex - 6, ey - 17); c.stroke(); ell(c, -ex - 8, ey + 16, 2.6, 4.2, '#7fd0f0'); }
    }
    c.lineWidth = 2.5; c.strokeStyle = dk; c.beginPath();
    if (mood === 'happy') { c.arc(0, 22, 8, 0, PI); c.closePath(); c.fillStyle = '#a5303c'; c.fill(); }
    else if (mood === 'sad') c.arc(0, 32, 7, 1.2 * PI, 1.8 * PI);
    else c.arc(0, 20, 7, 0.2 * PI, 0.8 * PI);
    c.stroke();
    if (L.glasses) { c.strokeStyle = L.glasses; c.lineWidth = 2.2; [-ex, ex].forEach(px => { c.beginPath(); c.arc(px, ey, 12, 0, PI * 2); c.stroke(); }); c.beginPath(); c.moveTo(-5, ey); c.lineTo(5, ey); c.stroke(); }
    c.restore();
  };

  /* 方形頭像（含背景與肩膀），回傳 data URL，依角色／表情／尺寸快取 */
  A.portrait = function (ci, mood, size) {
    mood = mood || 'normal'; size = size || 128;
    const key = ci + mood + size; if (cache[key]) return cache[key];
    const ch = IT.D.CHARS[ci], cv = document.createElement('canvas'); cv.width = cv.height = size;
    const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, shade(ch.color, 0.62)); g.addColorStop(1, shade(ch.color, 0.2)); c.fillStyle = g; c.fillRect(0, 0, size, size);
    c.save(); c.translate(size / 2, size * 0.56); c.fillStyle = 'rgba(255,255,255,.2)';
    for (let i = 0; i < 8; i++) { c.rotate(PI / 4); c.beginPath(); c.moveTo(0, 0); c.lineTo(-size * 0.1, -size); c.lineTo(size * 0.1, -size); c.fill(); }
    c.restore();
    ell(c, size / 2, size * 1.04, size * 0.44, size * 0.3, ch.cloth);
    ell(c, size / 2, size * 0.84, size * 0.13, size * 0.09, ch.look.skin);
    A.face(c, ch, mood, size / 2, size * 0.5, size * 0.33);
    return cache[key] = cv.toDataURL();
  };
})(window.IT);
