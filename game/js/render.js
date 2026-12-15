'use strict';
/* Nursery Fuse Escape renderer: a dark nursery seen from above, lit only by
   a flashlight. Reads the simulation state and draws it; it never changes
   the rules. */
const RENDER = (() => {
  const VW = 840, VH = 600;            // canvas size game.js starts with
  const T = DATA.tile;
  const MX = 40, MY = 104;             // map origin on the stage
  const SW = 920, SH = 770;            // stage size
  const { TAU, rnd } = FX;
  const INK = '#0b0710';
  const SERIF = "Georgia,'Times New Roman',serif";
  const FONT = "'Trebuchet MS','Segoe UI',sans-serif";
  const look = { level: -1, face: 0, px: 0, py: 0, got: 0, hp: 100, phase: '', hurt: 0, msg: '' };
  let fog = null, fctx = null;

  // ---------- the room (cached per level and window size) ----------
  function wall(s, x, y) { return x < 0 || y < 0 || x >= s.W || y >= s.H || s.grid[y][x] === '#'; }
  function paintRoom(c, s, v) {
    c.fillStyle = '#07050b'; c.fillRect(v.x, v.y, v.w, v.h);
    // floorboards
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (wall(s, x, y)) continue;
      const px = MX + x * T, py = MY + y * T, n = x * 17 + y * 29 + s.level * 7;
      for (let b = 0; b < 4; b++) {
        const shade = 0.75 + rnd(n + b) * 0.25;
        c.fillStyle = `rgb(${Math.round(112 * shade)},${Math.round(80 * shade)},${Math.round(62 * shade)})`;
        c.fillRect(px, py + b * 10, T, 10);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(px, py + b * 10 + 9, T, 1);
        c.fillRect(px + ((rnd(n + b + 9) * T) | 0), py + b * 10, 1, 10);
      }
    }
    // rugs
    const rugs = s.level === 0 ? [[9, 9, 7, 1], [1, 5, 3, 1]] : [[13, 13, 4, 1], [6, 7, 5, 1]];
    for (const [rx, ry, rw, rh] of rugs) {
      const px = MX + rx * T + 3, py = MY + ry * T + 5, w = rw * T - 6, h = rh * T - 10;
      FX.box(c, px, py, w, h, 6); c.fillStyle = '#5a2f4a'; c.fill();
      c.strokeStyle = '#d7a6c4'; c.lineWidth = 2; FX.box(c, px + 4, py + 4, w - 8, h - 8, 4); c.stroke();
      for (let i = 0; i < w / 14; i++) { c.fillStyle = i % 2 ? '#9d5f86' : '#7a3f66'; c.fillRect(px + 8 + i * 14, py + h / 2 - 3, 7, 6); }
    }
    // scattered toys on open floor
    let toy = 0;
    for (let y = 1; y < s.H - 1; y++) for (let x = 1; x < s.W - 1; x++) {
      const n = x * 53 + y * 11 + s.level * 3;
      if (wall(s, x, y) || rnd(n) > 0.07) continue;
      const px = MX + x * T + 8 + rnd(n + 1) * 18, py = MY + y * T + 8 + rnd(n + 2) * 18;
      if (toy++ % 2) {
        c.save(); c.translate(px, py); c.rotate(rnd(n + 3) - 0.5);
        FX.box(c, -6, -6, 12, 12, 2); FX.ink(c, ['#b5474d', '#3f6fa8', '#c9a23a'][n % 3], 1.2, INK);
        c.fillStyle = 'rgba(255,255,255,.75)'; c.font = `700 9px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('ABC'[n % 3], 0, 0.5); c.restore();
      } else {
        FX.disc(c, px, py, 5); FX.ink(c, '#d8d0c0', 1.2, INK);
        c.strokeStyle = '#a33'; c.lineWidth = 1.5; c.beginPath(); c.arc(px, py, 5, -0.5, 1.2); c.stroke();
      }
    }
    // walls: dark top with a wallpaper face where they meet the floor below
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (!wall(s, x, y)) continue;
      const px = MX + x * T, py = MY + y * T, n = x * 7 + y * 13;
      c.fillStyle = '#2a1d33'; c.fillRect(px, py, T, T);
      c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(px, py, T, 3);
      c.strokeStyle = '#3d2c4a'; c.lineWidth = 1; c.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
    }
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (!wall(s, x, y) || wall(s, x, y + 1)) continue;
      const px = MX + x * T, py = MY + (y + 1) * T, n = x * 7 + y * 13;
      c.fillStyle = '#8f7a8f'; c.fillRect(px, py - 14, T, 16);
      for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? 'rgba(196,140,170,.55)' : 'rgba(140,170,196,.45)'; c.fillRect(px + k * 10, py - 14, 5, 13); }
      c.fillStyle = '#4b3245'; c.fillRect(px, py - 2, T, 4);
      if (rnd(n) < 0.3) { c.fillStyle = 'rgba(30,20,30,.55)'; c.beginPath(); c.moveTo(px + 8, py - 14); c.lineTo(px + 20, py - 14); c.lineTo(px + 14, py - 5); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(px, py + 2, T, 6);
    }
  }
  function room(ctx, s, v) {
    const c = FX.layer('room' + s.level, v.w, v.h, cc => { cc.translate(-v.x, -v.y); paintRoom(cc, s, v); });
    ctx.drawImage(c, v.x, v.y, v.w, v.h);
  }

  // ---------- objects ----------
  function fuse(ctx, f, i, t) {
    const x = MX + f.x, y = MY + f.y + Math.sin(t * 2.5 + i) * 2;
    FX.glow(ctx, x, y, 34, 'rgba(255,214,90,.9)', 0.45 + Math.sin(t * 6 + i) * 0.15);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.5);
    FX.box(ctx, -11, -5, 22, 10, 3); FX.ink(ctx, FX.fade(ctx, 0, -5, 0, 5, ['#fff3c4', '#e0b13c', '#8d6512']), 1.6, INK);
    for (const s of [-1, 1]) { FX.box(ctx, s * 11 - (s > 0 ? 0 : 4), -6, 4, 12, 1); FX.ink(ctx, '#c0c8d0', 1.2, INK); }
    ctx.fillStyle = '#ff7043'; ctx.fillRect(-2, -5, 4, 10);
    ctx.restore();
  }
  function door(ctx, d, t) {
    const x = MX + d.x, y = MY + d.y;
    if (d.open) {
      FX.glow(ctx, x, y, 90, 'rgba(120,255,170,.9)', 0.5 + Math.sin(t * 3) * 0.1);
      FX.box(ctx, x - 17, y - 19, 34, 38, 4); FX.ink(ctx, '#d4ffe0', 2, '#1b5e20');
      FX.text(ctx, 'EXIT', x, y + 1, { size: 12, weight: 900, color: '#1b5e20' });
    } else {
      FX.box(ctx, x - 17, y - 19, 34, 38, 4); FX.ink(ctx, FX.fade(ctx, 0, y - 19, 0, y + 19, ['#6b4a3a', '#3e2a20']), 2, INK);
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 12, y - 14, 24, 12); ctx.strokeRect(x - 12, y + 1, 24, 12);
      ctx.strokeStyle = '#b0b8c0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y - 1, 5, Math.PI, 0); ctx.stroke();
      FX.box(ctx, x - 7, y - 1, 14, 11, 2); FX.ink(ctx, '#c62828', 1.4, INK);
      ctx.fillStyle = INK; FX.disc(ctx, x, y + 4, 1.6); ctx.fill();
    }
  }
  function doll(ctx, d, i, t, p) {
    const x = MX + d.x, y = MY + d.y, near = Math.hypot(d.x - p.x, d.y - p.y) < 120;
    const tw = near && !FX.view.calm ? (rnd(Math.floor(t * 20) + i) - 0.5) * 3 : 0;
    FX.shadow(ctx, x + 2, y + 9, 12, 5, 0.5);
    ctx.save(); ctx.translate(x + tw, y + Math.sin(t * 4 + i) * 1.2);
    ctx.beginPath(); ctx.moveTo(-12, 12); ctx.quadraticCurveTo(-10, -2, 0, -2); ctx.quadraticCurveTo(10, -2, 12, 12); ctx.closePath();
    FX.ink(ctx, FX.fade(ctx, 0, -2, 0, 12, ['#c8a3c8', '#7b4f7d']), 1.6, INK);
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-11, 10); ctx.lineTo(11, 10); ctx.stroke();
    ctx.fillStyle = '#5b3a1e'; FX.disc(ctx, 0, -8, 11); ctx.fill();
    FX.disc(ctx, 0, -7, 8.5); FX.ink(ctx, FX.fade(ctx, -8, -14, 8, 2, ['#fbf4ef', '#d9cbc4']), 1.4, INK);
    ctx.strokeStyle = 'rgba(60,40,40,.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(3, -14); ctx.lineTo(1, -9); ctx.lineTo(4, -6); ctx.stroke();
    ctx.fillStyle = 'rgba(230,120,140,.5)'; FX.disc(ctx, -5, -4, 2); ctx.fill(); FX.disc(ctx, 5, -4, 2); ctx.fill();
    ctx.fillStyle = INK; FX.disc(ctx, -3.2, -8, 2); ctx.fill(); FX.disc(ctx, 3.2, -8, 2); ctx.fill();
    ctx.restore();
  }
  function dollEyes(ctx, d, i, t, p) {
    const dist = Math.hypot(d.x - p.x, d.y - p.y), a = FX.clamp(1 - dist / 420, 0.15, 1);
    const blink = Math.floor(t * 0.7 + i * 0.37) % 5 === 0 && (t * 0.7 + i * 0.37) % 1 < 0.12;
    if (blink) return;
    const x = MX + d.x, y = MY + d.y - 8 + Math.sin(t * 4 + i) * 1.2;
    for (const s of [-1, 1]) { FX.glow(ctx, x + s * 3.2, y, 9, '#ff2a2a', a); ctx.fillStyle = `rgba(255,70,70,${a})`; FX.disc(ctx, x + s * 3.2, y, 1.4); ctx.fill(); }
  }
  function kid(ctx, p, t) {
    const x = MX + p.x, y = MY + p.y, a = look.face, step = p.moving ? Math.sin(t * 14) : 0;
    FX.shadow(ctx, x + 2, y + 8, 12, 6, 0.5);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if (p.hurtT > 0 && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#2b2440';
    for (const s of [-1, 1]) { FX.box(ctx, -2 + step * s * 5, s * 4 - 3, 9, 6, 3); FX.ink(ctx, '#c9d6ff', 1.2, INK); }
    FX.box(ctx, -9, -10, 15, 20, 7); FX.ink(ctx, FX.fade(ctx, -9, 0, 6, 0, ['#6c86c9', '#9db4f0']), 1.6, INK);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 3; k++) { FX.disc(ctx, -5 + k * 4, -6 + k * 5, 1.4); ctx.fill(); }
    seg(ctx, 2, 7, 12, 6, 3.5, '#f2c9a0');
    FX.box(ctx, 10, 3, 9, 6, 2); FX.ink(ctx, '#d7dbe0', 1.2, INK);
    FX.disc(ctx, -1, 0, 7.5); FX.ink(ctx, '#f2c9a0', 1.5, INK);
    ctx.fillStyle = '#4a2c1a'; ctx.beginPath(); ctx.arc(-2, 0, 7.8, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
    ctx.restore();
  }
  function seg(ctx, x1, y1, x2, y2, w, color) {
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = w + 2.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  // ---------- flashlight darkness ----------
  function hole(g, x, y, r, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.75})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function darkness(ctx, s, v) {
    const c = ctx.canvas, p = s.p;
    if (!fog || fog.width !== c.width || fog.height !== c.height) { fog = document.createElement('canvas'); fog.width = c.width; fog.height = c.height; fctx = fog.getContext('2d'); }
    const g = fctx, san = p.sanity / p.maxSanity;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, fog.width, fog.height);
    g.fillStyle = 'rgba(3,1,8,.95)'; g.fillRect(0, 0, fog.width, fog.height);
    g.setTransform(v.k, 0, 0, v.k, -v.x * v.k, -v.y * v.k);
    g.globalCompositeOperation = 'destination-out';
    let flick = 1;
    if (!v.calm && san < 0.45) flick = rnd(Math.floor(v.t * 18)) < 0.12 + (0.45 - san) * 0.6 ? 0.45 : 1;
    const x = MX + p.x, y = MY + p.y, r = (70 + 80 * san) * flick;
    hole(g, x, y, r, 1);
    // flashlight cone
    const a = look.face, len = (170 + 140 * san) * flick, spread = 0.5;
    const gr = g.createRadialGradient(x, y, 10, x, y, len);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.7, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.arc(x, y, len, a - spread, a + spread); g.closePath(); g.fill();
    for (const f of s.fuses) if (!f.got) hole(g, MX + f.x, MY + f.y, 46, 0.7);
    if (s.door) hole(g, MX + s.door.x, MY + s.door.y, s.door.open ? 120 : 40, s.door.open ? 0.9 : 0.35);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fog, 0, 0); ctx.restore();
    // warm tint inside the beam
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.12 * flick;
    ctx.fillStyle = '#ffd9a0'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, len * 0.8, a - spread, a + spread); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ---------- HUD ----------
  function hud(ctx, s) {
    const v = FX.view, p = s.p, top = Math.max(v.y + 12, 12), got = s.fuses.filter(f => f.got).length;
    FX.box(ctx, MX - 6, top, SW - (MX - 6) * 2, 78, 16); FX.ink(ctx, 'rgba(18,10,24,.9)', 2, 'rgba(215,166,196,.35)');
    FX.text(ctx, DATA.levels[s.level].name.toUpperCase(), MX + 16, top + 28, { size: 26, align: 'left', font: SERIF, color: '#f3c9de' });
    FX.text(ctx, `Score ${s.score}`, MX + 16, top + 58, { size: 17, align: 'left', color: '#bfa8c8', weight: 600 });
    for (let i = 0; i < s.fuses.length; i++) {
      const x = SW / 2 - (s.fuses.length - 1) * 19 + i * 38, y = top + 39, on = i < got;
      ctx.globalAlpha = on ? 1 : 0.28;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.5);
      FX.box(ctx, -12, -6, 24, 12, 3); FX.ink(ctx, on ? '#ffd65a' : '#6a5a70', 1.6, INK);
      ctx.restore(); ctx.globalAlpha = 1;
      if (on) FX.glow(ctx, x, y, 22, 'rgba(255,214,90,.9)', 0.35);
    }
    const bx = SW - MX - 232;
    FX.text(ctx, 'HEALTH', bx - 10, top + 25, { size: 14, align: 'right', color: '#ff9e9e' });
    FX.bar(ctx, bx, top + 15, 226, 20, p.hp / p.maxHp, ['#ff8a80', '#d32f2f']);
    FX.text(ctx, 'SANITY', bx - 10, top + 55, { size: 14, align: 'right', color: '#c9a7ff' });
    FX.bar(ctx, bx, top + 45, 226, 20, p.sanity / p.maxSanity, ['#d1b3ff', '#6a3fb5']);
  }
  function toast(ctx, s) {
    if (!(s.msgT > 0)) return;
    const a = Math.min(1, s.msgT * 2);
    ctx.globalAlpha = a;
    FX.text(ctx, s.msg, SW / 2, MY + s.H * T + 34, { size: 26, font: SERIF, weight: 700, color: '#ffe082', line: 'rgba(0,0,0,.85)', width: 6, fit: SW - 80 });
    ctx.globalAlpha = 1;
  }

  // ---------- title and end screens ----------
  function nightRoom(ctx, v, t) {
    const c = FX.layer('nightroom', v.w, v.h, g => {
      g.translate(-v.x, -v.y);
      g.fillStyle = FX.fade(g, 0, v.y, 0, v.y + v.h, ['#120a1c', '#1d1129', '#0b0610']); g.fillRect(v.x, v.y, v.w, v.h);
      for (let x = v.x - (v.x % 44); x < v.x + v.w; x += 44) { g.fillStyle = 'rgba(160,120,170,.06)'; g.fillRect(x, v.y, 20, SH * 0.72 - v.y); }
      g.fillStyle = '#2a1a22'; g.fillRect(v.x, SH * 0.72, v.w, v.y + v.h - SH * 0.72);
      for (let y = SH * 0.72; y < v.y + v.h; y += 16) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(v.x, y, v.w, 1.5); }
      // window with moonlight
      g.fillStyle = '#2b3d66'; g.fillRect(140, 120, 180, 220);
      g.fillStyle = '#dfe8ff'; FX.disc(g, 260, 180, 30); g.fill();
      g.strokeStyle = '#120a1c'; g.lineWidth = 10; g.strokeRect(140, 120, 180, 220); g.beginPath(); g.moveTo(230, 120); g.lineTo(230, 340); g.moveTo(140, 230); g.lineTo(320, 230); g.stroke();
      // crib silhouette
      g.fillStyle = '#0a0610'; g.fillRect(880, 420, 300, 14); g.fillRect(880, 520, 300, 14);
      for (let i = 0; i <= 12; i++) g.fillRect(880 + i * 24, 420, 6, 112);
      g.fillRect(872, 380, 14, 200); g.fillRect(1174, 380, 14, 200);
    });
    ctx.drawImage(c, v.x, v.y, v.w, v.h);
    FX.glow(ctx, 260, 180, 220, 'rgba(170,190,255,.7)', 0.25);
    // moonbeam on the floor
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(150,170,255,.06)';
    ctx.beginPath(); ctx.moveTo(140, 340); ctx.lineTo(320, 340); ctx.lineTo(560, SH); ctx.lineTo(220, SH); ctx.fill(); ctx.restore();
    // a mobile swaying over the crib
    const sway = Math.sin(t * 0.8) * 0.12;
    ctx.save(); ctx.translate(1030, 250); ctx.rotate(sway);
    ctx.strokeStyle = '#3a2a40'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -120); ctx.lineTo(0, 0); ctx.moveTo(-80, 0); ctx.lineTo(80, 0); ctx.stroke();
    [['#e89bb8', -80], ['#9bc4e8', -27], ['#e8d79b', 27], ['#b89be8', 80]].forEach(([col, x], i) => {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 34 + i % 2 * 12); ctx.stroke();
      ctx.save(); ctx.translate(x, 46 + i % 2 * 12); ctx.rotate(Math.sin(t * 1.3 + i) * 0.4);
      ctx.fillStyle = col; ctx.globalAlpha = 0.55; FX.poly(ctx, [0, -12, 4, -4, 12, -4, 5, 2, 8, 11, 0, 5, -8, 11, -5, 2, -12, -4, -4, -4]); ctx.fill(); ctx.restore();
    });
    ctx.restore();
    // a doll sitting in the crib, eyes lit
    const dx = 1030, dy = 470;
    doll(ctx, { x: dx - MX, y: dy - MY }, 0, t, { x: 1e4, y: 1e4 });
    for (const s of [-1, 1]) FX.glow(ctx, dx + s * 3.2, dy - 8, 12, '#ff2a2a', 0.6 + Math.sin(t * 2) * 0.3);
  }
  function drawTitle(ctx) {
    const v = FX.begin(ctx, SW + 360, SH), t = v.t;
    nightRoom(ctx, v, t);
    const cx = (SW + 360) / 2 - 140;
    ctx.save(); ctx.translate(cx, 120);
    const jit = v.calm ? 0 : (rnd(Math.floor(t * 8)) < 0.1 ? 3 : 0);
    FX.text(ctx, 'NURSERY', jit, 0, { size: 84, font: SERIF, weight: 700, color: '#f3c9de', line: INK, width: 10 });
    FX.text(ctx, 'FUSE ESCAPE', 0, 78, { size: 58, font: SERIF, weight: 700, color: '#ffd65a', line: INK, width: 8 });
    ctx.restore();
    FX.text(ctx, 'Find the fuses. Do not wake the dolls.', cx, 262, { size: 26, font: SERIF, color: '#d9c4e3' });
    const py = 300;
    FX.box(ctx, cx - 320, py, 640, 250, 20); FX.ink(ctx, 'rgba(16,8,24,.88)', 2, 'rgba(215,166,196,.4)');
    const lines = [['Collect every fuse to open the exit door.', '#ffffff'], ['The dolls hunt you through the dark.', '#ffffff'], ['Being near them drains your sanity.', '#c9a7ff'], ['Lose all health or sanity and it is over.', '#ff9e9e']];
    lines.forEach(([l, col], i) => FX.text(ctx, l, cx, py + 40 + i * 34, { size: 22, color: col }));
    FX.text(ctx, 'WASD or arrow keys to move', cx, py + 200, { size: 22, weight: 800, color: '#f3c9de' });
    const pulse = v.calm ? 1 : 0.78 + Math.sin(t * 3) * 0.22;
    ctx.globalAlpha = pulse;
    FX.text(ctx, 'Press Enter to begin', cx, py + 300, { size: 38, font: SERIF, weight: 700, color: '#ffd65a', line: INK, width: 7 });
    ctx.globalAlpha = 1;
    FX.vignette(ctx, 0.85);
  }
  function drawEnd(ctx, s) {
    const v = FX.view, cx = SW / 2, cy = MY + s.H * T / 2, win = s.phase === 'win';
    const a = win ? 1 : Math.min(1, (s.overT || 0) * 1.5);
    ctx.fillStyle = win ? `rgba(4,20,10,${0.75 * a})` : `rgba(30,0,4,${0.8 * a})`; ctx.fillRect(v.x, v.y, v.w, v.h);
    ctx.globalAlpha = a;
    FX.box(ctx, cx - 320, cy - 140, 640, 280, 24); FX.ink(ctx, 'rgba(14,8,20,.95)', 3, win ? '#81c784' : '#e57373');
    FX.text(ctx, win ? 'YOU SURVIVED' : 'GAME OVER', cx, cy - 60, { size: 66, font: SERIF, weight: 700, color: win ? '#a5d6a7' : '#ff8a80', line: INK, width: 8 });
    if (!win && s.msg) FX.text(ctx, s.msg, cx, cy - 6, { size: 24, font: SERIF, color: '#f3c9de' });
    FX.text(ctx, `Score ${s.score}`, cx, cy + 42, { size: 36, weight: 900, color: '#ffffff' });
    FX.text(ctx, 'Press Enter for the title screen', cx, cy + 100, { size: 24, color: '#ffd65a' });
    ctx.globalAlpha = 1;
  }

  // ---------- frame ----------
  function watch(s) {
    const p = s.p, dt = FX.view.dt;
    if (look.phase !== s.phase) { if (s.phase === 'play' && look.phase === 'title') FX.clear(); look.phase = s.phase; }
    if (look.level !== s.level) { look.level = s.level; look.px = p.x; look.py = p.y; look.got = 0; look.hp = p.hp; }
    const dx = p.x - look.px, dy = p.y - look.py;
    if (Math.hypot(dx, dy) > 0.3) { const want = Math.atan2(dy, dx); let d = want - look.face; d = Math.atan2(Math.sin(d), Math.cos(d)); look.face += d * FX.ease(14); }
    look.px = p.x; look.py = p.y;
    const got = s.fuses.filter(f => f.got).length;
    if (got > look.got) {
      FX.burst(18, 200, { x: MX + p.x, y: MY + p.y, life: 0.6, size: 3, color: '#ffd65a', kind: 'spark' });
      FX.emit({ x: MX + p.x, y: MY + p.y - 18, vy: -40, life: 1, size: 20, color: '#ffe082', kind: 'text', str: '+150' });
    }
    if (p.hp < look.hp) { look.hurt = 0.5; FX.emit({ x: MX + p.x, y: MY + p.y, life: 0.45, size: 10, grow: 140, color: '#ff5252', kind: 'ring', width: 6 }); }
    look.got = got; look.hp = p.hp;
    look.hurt = Math.max(0, look.hurt - dt);
    if (s.msg) look.msg = s.msg;
  }
  function draw(ctx, s) {
    if (s.phase === 'title' || !s.p) { look.phase = s.phase; drawTitle(ctx); return; }
    const v = FX.begin(ctx, SW, SH), t = v.t, p = s.p;
    watch(s);
    ctx.fillStyle = '#07050b'; ctx.fillRect(v.x, v.y, v.w, v.h);
    ctx.save();
    if (s.shake > 0 && !v.calm) ctx.translate((Math.random() - 0.5) * s.shake * 24, (Math.random() - 0.5) * s.shake * 24);
    room(ctx, s, v);
    if (s.door) door(ctx, s.door, t);
    s.fuses.forEach((f, i) => { if (!f.got) fuse(ctx, f, i, t); });
    s.dolls.forEach((d, i) => doll(ctx, d, i, t, p));
    kid(ctx, p, t);
    for (const pt of s.parts) { ctx.globalAlpha = Math.min(1, pt.t * 3); ctx.fillStyle = pt.color; FX.disc(ctx, MX + pt.x, MY + pt.y, pt.r); ctx.fill(); }
    ctx.globalAlpha = 1;
    darkness(ctx, s, v);
    s.dolls.forEach((d, i) => dollEyes(ctx, d, i, t, p));
    FX.particles(ctx);
    ctx.restore();
    // low sanity: red pulse at the edges
    const san = p.sanity / p.maxSanity;
    if (san < 0.5) FX.vignette(ctx, (0.5 - san) * 1.4 * (v.calm ? 0.7 : 0.75 + Math.sin(t * 5) * 0.25), '#5a0010');
    if (look.hurt > 0) { ctx.fillStyle = `rgba(200,0,20,${look.hurt * 0.35})`; ctx.fillRect(v.x, v.y, v.w, v.h); }
    FX.vignette(ctx, 0.6);
    hud(ctx, s);
    toast(ctx, s);
    if (s.phase === 'levelclear') {
      const a = Math.min(1, s.overT * 2);
      ctx.fillStyle = `rgba(0,0,0,${0.6 * a})`; ctx.fillRect(v.x, v.y, v.w, v.h);
      ctx.globalAlpha = a;
      FX.text(ctx, 'YOU ESCAPED!', SW / 2, MY + s.H * T / 2 - 10, { size: 64, font: SERIF, weight: 700, color: '#a5d6a7', line: INK, width: 8 });
      FX.text(ctx, '+400', SW / 2, MY + s.H * T / 2 + 46, { size: 30, weight: 900, color: '#ffe082' });
      ctx.globalAlpha = 1;
    }
    if (s.phase === 'over' || s.phase === 'win') drawEnd(ctx, s);
  }
  return { draw, VW, VH };
})();
