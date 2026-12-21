/* 島嶼大亨 — 音效與背景音樂：全部用 WebAudio 即時合成 */
(function (IT) {
  'use strict';
  const S = IT.Snd = { sfxOn: true, musOn: false };
  let ac = null, timer = null, step = 0;

  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function tone(f, d, type, vol, when, slide) {
    const a = ctx(); if (!a) return;
    try {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + (when || 0);
      o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol || 0.08, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.03);
    } catch (e) {}
  }
  const seq = (ns, d, type, vol, gap) => ns.forEach((f, i) => tone(f, d, type, vol, i * gap));
  const FX = {
    click: () => tone(660, 0.05, 'square', 0.03),
    step: () => tone(480, 0.05, 'square', 0.025),
    dice: () => { for (let i = 0; i < 6; i++) tone(300 + Math.random() * 600, 0.035, 'square', 0.035, i * 0.055); },
    coin: () => seq([988, 1319], 0.12, 'triangle', 0.08, 0.07),
    pay: () => seq([392, 294], 0.18, 'sawtooth', 0.045, 0.1),
    buy: () => seq([523, 659, 784], 0.12, 'triangle', 0.08, 0.08),
    build: () => seq([196, 262, 330, 392], 0.09, 'square', 0.04, 0.06),
    card: () => tone(880, 0.16, 'sine', 0.08, 0, 1760),
    good: () => seq([659, 784, 1047], 0.14, 'sine', 0.08, 0.09),
    boom: () => { tone(150, 0.5, 'sawtooth', 0.12, 0, 34); tone(90, 0.7, 'square', 0.08, 0.02, 30); for (let i = 0; i < 8; i++) tone(200 + Math.random() * 900, 0.06, 'square', 0.03, i * 0.03); },
    bad: () => seq([330, 277, 220], 0.2, 'sawtooth', 0.04, 0.12),
    news: () => seq([784, 784, 1047], 0.1, 'square', 0.035, 0.11),
    win: () => seq([523, 659, 784, 1047, 784, 1047, 1319], 0.2, 'triangle', 0.09, 0.14)
  };
  S.play = function (n) { if (S.sfxOn && IT.G && IT.G.speed() < 99 && FX[n]) FX[n](); };

  /* 背景音樂：五聲音階的 32 拍循環 */
  const N = { C3: 130.8, G2: 98, A2: 110, F2: 87.3, C4: 261.6, D4: 293.7, E4: 329.6, G4: 392, A4: 440, C5: 523.3, D5: 587.3 };
  const MEL = ['E4', 0, 'G4', 'A4', 0, 'G4', 'E4', 0, 'D4', 0, 'E4', 'G4', 0, 'E4', 'D4', 0, 'C4', 0, 'D4', 'E4', 0, 'G4', 'A4', 0, 'C5', 0, 'A4', 'G4', 0, 'E4', 'D4', 0];
  const BASS = ['C3', 'A2', 'F2', 'G2'];
  function tick() {
    if (!S.musOn) return;
    const m = MEL[step % 32];
    if (m) tone(N[m], 0.34, 'sine', 0.045);
    if (step % 8 === 0) tone(N[BASS[(step / 8 | 0) % 4]], 1.5, 'triangle', 0.05);
    if (step % 4 === 2) tone(N[BASS[(step / 8 | 0) % 4]] * 2, 0.2, 'triangle', 0.025);
    step++;
  }
  S.music = function (on) {
    S.musOn = on;
    if (on && !timer) { ctx(); timer = setInterval(tick, 230); }
    if (!on && timer) { clearInterval(timer); timer = null; }
  };
})(window.IT);
