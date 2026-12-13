'use strict';
// Nursery Fuse Escape — canvas renderer.
// Top-down horror maze: wallpapered nursery/playroom walls, floorboards,
// porcelain dolls, glowing fuses, kid with flashlight, sanity vignette.
const RENDER = (() => {
  const VW = 840, VH = 600;
  const FX = (typeof window !== 'undefined' ? window.FX : require('./fx.js'));
  let T = 0;

  function draw(ctx, s) {
    T += 1 / 60;
    const T_ = DATA.tile;
    ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, VW, VH);
    if (s.phase === 'title') return drawTitle(ctx, s);
    if (s.phase === 'over' || s.phase === 'win' || s.phase === 'levelclear') return drawEnd(ctx, s);
    const levelName = DATA.levels[s.level] ? DATA.levels[s.level].name : 'Nursery';
    const nursery = levelName === 'Nursery';

    ctx.save();
    if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake * 16, (Math.random() - 0.5) * s.shake * 16);

    // ---- floor ----
    const floorA = nursery ? '#241a20' : '#1e1a26';
    const floorB = nursery ? '#2a2028' : '#262030';
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (s.grid[y][x] === '#') continue;
      ctx.fillStyle = ((x + y) % 2) ? floorA : floorB;
      ctx.fillRect(x * T_, y * T_, T_, T_);
      // floorboard seams
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
      ctx.strokeRect(x * T_ + 0.5, y * T_ + 0.5, T_ - 1, T_ - 1);
    }
    // scattered rug in open areas (deterministic)
    ctx.fillStyle = nursery ? 'rgba(140,40,60,0.20)' : 'rgba(60,60,140,0.18)';
    for (let y = 1; y < s.H - 1; y++) for (let x = 1; x < s.W - 1; x++) {
      if (s.grid[y][x] === '.' && ((x * 7 + y * 13) % 29 === 0)) {
        ctx.fillRect(x * T_ + 4, y * T_ + 4, T_ - 8, T_ - 8);
      }
    }

    // ---- walls: nursery wallpaper / playroom painted panels ----
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      if (s.grid[y][x] !== '#') continue;
      const px = x * T_, py = y * T_;
      ctx.fillStyle = nursery ? '#3a2f3a' : '#2c2a3e';
      ctx.fillRect(px, py, T_, T_);
      // wallpaper stripes / damask dots
      ctx.fillStyle = nursery ? 'rgba(220,180,200,0.10)' : 'rgba(160,160,220,0.10)';
      if (nursery) {
        for (let i = 0; i < 3; i++) ctx.fillRect(px + 6 + i * 12, py + 4, 4, T_ - 8);
      } else {
        ctx.beginPath(); ctx.arc(px + T_ / 2, py + T_ / 2, 5, 0, 7); ctx.fill();
      }
      // wainscot bottom edge where floor below
      if (y + 1 < s.H && s.grid[y + 1][x] !== '#') {
        ctx.fillStyle = nursery ? '#4a2430' : '#3a3450';
        ctx.fillRect(px, py + T_ - 10, T_, 10);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(px, py + T_ - 10, T_, 2);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, T_ - 1, T_ - 1);
    }

    // ---- door ----
    if (s.door) {
      const dx = s.door.x - 16, dy = s.door.y - 20;
      if (s.door.open) {
        // glowing exit
        FX.glow(ctx, s.door.x, s.door.y, 60, '#ffd54f', 0.5 + 0.15 * Math.sin(T * 3));
        ctx.fillStyle = '#ffe082'; ctx.fillRect(dx, dy, 32, 40);
        ctx.fillStyle = '#c8a030'; ctx.fillRect(dx, dy, 32, 5); ctx.fillRect(dx, dy + 35, 32, 5);
        FX.text(ctx, 'EXIT', s.door.x, s.door.y + 4, 11, '#5a3a00', { bold: true });
      } else {
        ctx.fillStyle = '#4a3020'; ctx.fillRect(dx, dy, 32, 40);
        ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = 2; ctx.strokeRect(dx, dy, 32, 40);
        ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(s.door.x + 8, s.door.y, 3, 0, 7); ctx.fill();
        FX.text(ctx, 'LOCK', s.door.x, s.door.y + 14, 8, '#8a7a5a');
      }
    }

    // ---- fuses: little ceramic fuse boxes ----
    for (const f of s.fuses) {
      if (f.got) continue;
      const pu = 1 + Math.sin(T * 5 + f.x) * 0.15;
      FX.glow(ctx, f.x, f.y, 26 * pu, '#ffd54f', 0.4);
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffd54f'; ctx.fillRect(-6 * pu, -6 * pu, 12 * pu, 12 * pu);
      ctx.fillStyle = '#fff8d0'; ctx.fillRect(-3 * pu, -3 * pu, 6 * pu, 6 * pu);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,213,79,0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(f.x, f.y, 10 * pu, 0, 7); ctx.stroke();
    }

    // ---- dolls ----
    for (const d of s.dolls) {
      const wob = Math.sin(T * 3 + d.x) * 0.08;
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(wob);
      // porcelain body
      ctx.fillStyle = d.hitT > 0 ? '#ffffff' : '#d8d2c8';
      ctx.beginPath(); ctx.arc(0, -8, 10, 0, 7); ctx.fill(); // head
      ctx.beginPath(); ctx.ellipse(0, 8, 9, 12, 0, 0, 7); ctx.fill(); // dress
      // dress shading
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.ellipse(0, 12, 7, 6, 0, 0, 7); ctx.fill();
      // hair
      ctx.fillStyle = '#4a3020';
      ctx.beginPath(); ctx.arc(0, -11, 8, Math.PI, 0); ctx.fill();
      // button eyes — glowing red when hunting
      const hunt = d.path && d.path.length > 0;
      FX.glow(ctx, -3.5, -9, hunt ? 8 : 4, '#ff3030', hunt ? 0.7 : 0.3);
      ctx.fillStyle = hunt ? '#ff3030' : '#222';
      ctx.beginPath(); ctx.arc(-3.5, -9, 1.8, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(3.5, -9, 1.8, 0, 7); ctx.fill();
      // stitched mouth
      ctx.strokeStyle = '#7a5a4a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(3, -4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -2); ctx.stroke();
      // arms
      ctx.strokeStyle = '#d8d2c8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-12, 10 + Math.sin(T * 4 + d.y) * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(12, 10 - Math.sin(T * 4 + d.y) * 2); ctx.stroke();
      ctx.restore();
    }

    // ---- particles ----
    for (const pt of s.parts) {
      ctx.globalAlpha = Math.min(1, pt.t * 2);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r || 2.5, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // ---- darkness + flashlight ----
    const p = s.p;
    const dim = Math.max(0.5, 1 - (p.sanity / p.maxSanity) * 0.3);
    ctx.fillStyle = `rgba(2,3,8,${dim * 0.85})`;
    ctx.fillRect(0, 0, VW, VH);
    // punch light holes: player + fuses + door
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    let g = ctx.createRadialGradient(p.x, p.y, 20, p.x, p.y, 210);
    g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(p.x - 220, p.y - 220, 440, 440);
    for (const f of s.fuses) {
      if (f.got) continue;
      const gf = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, 60);
      gf.addColorStop(0, 'rgba(0,0,0,0.8)'); gf.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gf; ctx.fillRect(f.x - 60, f.y - 60, 120, 120);
    }
    if (s.door) {
      const gd = ctx.createRadialGradient(s.door.x, s.door.y, 6, s.door.x, s.door.y, 90);
      gd.addColorStop(0, 'rgba(0,0,0,0.85)'); gd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gd; ctx.fillRect(s.door.x - 90, s.door.y - 90, 180, 180);
    }
    ctx.restore();

    // ---- player: kid in pajamas with flashlight ----
    const pr = DATA.player.radius;
    ctx.save(); ctx.translate(p.x, p.y);
    if (p.hurtT > 0 && ((p.hurtT * 12) | 0) % 2 === 0) ctx.globalAlpha = 0.4;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(0, pr * 0.8, pr, pr * 0.4, 0, 0, 7); ctx.fill();
    // body — striped pajama kid
    ctx.fillStyle = '#90caf9';
    ctx.beginPath(); ctx.arc(0, 0, pr, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5a7ab8'; ctx.lineWidth = 2; ctx.stroke();
    // head
    ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(0, -pr * 0.55, pr * 0.55, 0, 7); ctx.fill();
    // hair
    ctx.fillStyle = '#4a2c14'; ctx.beginPath(); ctx.arc(0, -pr * 0.72, pr * 0.5, Math.PI, 0); ctx.fill();
    // eyes wide (fear)
    ctx.fillStyle = '#1a2430';
    ctx.beginPath(); ctx.arc(-pr * 0.2, -pr * 0.5, pr * 0.1, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(pr * 0.2, -pr * 0.5, pr * 0.1, 0, 7); ctx.fill();
    // flashlight in hand
    ctx.fillStyle = '#37474f'; ctx.fillRect(pr * 0.5, -pr * 0.3, pr * 0.9, pr * 0.4);
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(pr * 1.35, -pr * 0.22, pr * 0.3, pr * 0.24);
    ctx.restore();

    // sanity vignette pulse
    if (p.sanity < 35) {
      ctx.strokeStyle = `rgba(239,83,80,${0.35 + Math.sin(T * 6) * 0.18})`; ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, VW, VH);
    }

    hud(ctx, s);
    FX.vignette(ctx, VW, VH, 0.45);
  }

  function hud(ctx, s) {
    const p = s.p;
    FX.panel(ctx, 10, 8, VW - 20, 46, { radius: 10, fill: 'rgba(8,6,14,0.88)', border: 'rgba(239,154,154,0.3)' });
    FX.text(ctx, DATA.levels[s.level].name.toUpperCase(), 20, 20, 14, '#ef9a9a', { align: 'left', bold: true });
    FX.text(ctx, `FUSES ${s.fuses.filter(f => f.got).length}/${s.fuses.length}`, 20, 38, 12, '#ffd54f', { align: 'left' });
    FX.text(ctx, `SCORE ${s.score || 0}`, VW - 20, 20, 13, '#ffd54f', { align: 'right', bold: true });
    // bars right
    const bw = 200, bx = VW - bw - 20;
    FX.bar(ctx, bx, 12, bw, 11, p.hp / p.maxHp, { fg: '#ef5350', fg2: '#ff8a80', bg: 'rgba(120,30,30,0.5)' });
    FX.bar(ctx, bx, 29, bw, 10, p.sanity / p.maxSanity, { fg: '#7e57c2', fg2: '#9575cd', bg: 'rgba(60,30,90,0.5)' });
    FX.text(ctx, 'HP', bx - 10, 17, 9, '#ef9a9a', { align: 'right' });
    FX.text(ctx, 'SANITY', bx - 10, 34, 9, '#b39ddb', { align: 'right' });
    if (s.msgT > 0 && s.msg) {
      FX.text(ctx, s.msg, VW / 2, VH - 14, 15, '#ffd54f', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.9)', alpha: Math.min(1, s.msgT) });
    }
    if (s.phase === 'levelclear') {
      FX.darkness(ctx, VW, VH, 0.55);
      FX.text(ctx, 'YOU ESCAPED!', VW / 2, VH / 2 - 16, 40, '#ffd54f', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.85)' });
      FX.text(ctx, 'The nursery sleeps again…', VW / 2, VH / 2 + 22, 15, '#c8d4e8');
    }
  }

  function drawTitle(ctx, s) {
    // haunted nursery wallpaper
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#1c1420'); g.addColorStop(1, '#0a060c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    // wallpaper pattern
    ctx.fillStyle = 'rgba(220,180,200,0.05)';
    for (let x = 0; x < VW; x += 48) for (let y = 0; y < VH; y += 48) {
      ctx.beginPath(); ctx.arc(x + 24, y + 24, 6, 0, 7); ctx.fill();
    }
    // rocking chair silhouette + doll eyes
    ctx.fillStyle = '#0d0810';
    ctx.fillRect(VW * 0.18, VH * 0.55, 90, 14); ctx.fillRect(VW * 0.18 + 10, VH * 0.55 - 60, 14, 60); ctx.fillRect(VW * 0.18 + 66, VH * 0.55 - 60, 14, 60);
    FX.glow(ctx, VW * 0.62, VH * 0.4, 24, '#ff3030', 0.5 + 0.3 * Math.sin(T * 2));
    FX.glow(ctx, VW * 0.66, VH * 0.4, 24, '#ff3030', 0.5 + 0.3 * Math.sin(T * 2 + 1));
    ctx.fillStyle = '#ff5050';
    ctx.beginPath(); ctx.arc(VW * 0.62, VH * 0.4, 4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(VW * 0.66, VH * 0.4, 4, 0, 7); ctx.fill();
    FX.text(ctx, 'NURSERY FUSE ESCAPE', VW / 2, VH * 0.2, 50, '#ef9a9a', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.85)', shadow: true });
    FX.text(ctx, 'Find the fuses. Do not wake the dolls.', VW / 2, VH * 0.31, 18, '#78909c');
    FX.text(ctx, 'WASD/ARROWS move · collect all fuses · reach the exit', VW / 2, VH * 0.52, 14, '#c8d4e8');
    FX.text(ctx, 'dolls hunt you — watch your SANITY (purple bar)', VW / 2, VH * 0.57, 13, '#b39ddb');
    FX.text(ctx, '— PRESS ENTER —', VW / 2, VH * 0.78, 18, '#ffd54f', { bold: true });
    FX.vignette(ctx, VW, VH, 0.6);
  }

  function drawEnd(ctx, s) {
    ctx.fillStyle = 'rgba(4,4,8,0.85)'; ctx.fillRect(0, 0, VW, VH);
    const win = s.phase === 'win';
    FX.panel(ctx, VW / 2 - 280, VH / 2 - 100, 560, 200, { radius: 16, fill: 'rgba(12,8,16,0.95)', border: win ? '#ffd54f' : '#ef5350' });
    FX.text(ctx, win ? 'YOU SURVIVED' : 'GAME OVER', VW / 2, VH / 2 - 56, 42, win ? '#ffd54f' : '#ef5350', { bold: true });
    FX.text(ctx, `SCORE ${s.score || 0}`, VW / 2, VH / 2 - 8, 19, '#eef2fa');
    FX.text(ctx, win ? 'The dolls keep their silence.' : 'Something small hums a lullaby.', VW / 2, VH / 2 + 26, 14, '#8fa0bc');
    FX.text(ctx, 'ENTER — title', VW / 2, VH / 2 + 76, 15, '#ffd54f', { bold: true });
  }

  return { draw, VW, VH };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
