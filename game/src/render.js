// Drawing Ashen Vale: painted tiles (grass, forest, hill, river, bridge,
// keep), unit tokens with a hand-drawn class glyph each, and the blue/red
// language of tactics — blue is where you can go, red is who you can hurt.

import { CLASSES } from './units.js';

export const TILE = 76;
export const BX = 22;
export const BY = 80;
export const tileCenter = (x, y) => [BX + x * TILE + TILE / 2, BY + y * TILE + TILE / 2];

function hash(n) { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

export function drawTile(ctx, ch, x, y, t) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const alt = (x + y) % 2 === 0;
  // ground
  if (ch === '~') {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, '#3d7ca8'); g.addColorStop(1, '#2a5d84');
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(210,240,255,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 22 + Math.sin(t * 2 + x + i * 2) * 2;
      const wx = px + 8 + hash(x * 9 + y * 4 + i) * 26;
      ctx.beginPath(); ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 13, wy - 4, wx + 26, wy); ctx.stroke();
    }
  } else if (ch === 'R' || ch === 'B') {
    ctx.fillStyle = alt ? '#7d9b5e' : '#74915a'; ctx.fillRect(px, py, TILE, TILE);
    if (ch === 'B') { ctx.fillStyle = '#2a5d84'; ctx.fillRect(px, py, TILE, TILE); }
    ctx.fillStyle = ch === 'B' ? '#9a7648' : '#c2a878';
    ctx.fillRect(px + 14, py, TILE - 28, TILE);
    ctx.fillStyle = 'rgba(90,64,36,0.35)';
    if (ch === 'B') for (let i = 0; i < 5; i++) ctx.fillRect(px + 14, py + 6 + i * 15, TILE - 28, 3);
    else for (let i = 0; i < 6; i++) ctx.fillRect(px + 20 + hash(x * 7 + i) * 30, py + 6 + i * 12, 5, 3);
    if (ch === 'B') { ctx.fillStyle = '#6d5130'; ctx.fillRect(px + 10, py, 5, TILE); ctx.fillRect(px + TILE - 15, py, 5, TILE); }
  } else {
    ctx.fillStyle = alt ? '#7d9b5e' : '#74915a'; ctx.fillRect(px, py, TILE, TILE);
    // grass tufts
    ctx.strokeStyle = 'rgba(46,84,40,0.5)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + hash(x * 31 + y * 17 + i * 7) * (TILE - 16);
      const gy = py + 10 + hash(x * 13 + y * 29 + i * 3) * (TILE - 16);
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 2.5, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 6.5);
      ctx.stroke();
    }
    if (hash(x * 41 + y * 3) > 0.82) { // a wildflower or two
      ctx.fillStyle = hash(x + y) > 0.5 ? '#f2d16b' : '#e8a2c0';
      ctx.beginPath(); ctx.arc(px + 16 + hash(x * 3 + y) * 42, py + 14 + hash(y * 5 + x) * 44, 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  if (ch === 'F') {
    for (const [dx, dy, s] of [[24, 34, 1], [50, 26, 0.8], [38, 52, 0.9]]) {
      pine(ctx, px + dx, py + dy + 16, 34 * s);
    }
  } else if (ch === 'H') {
    ctx.fillStyle = '#a08b62';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 12); ctx.lineTo(px + TILE / 2, py + 16); ctx.lineTo(px + TILE - 8, py + TILE - 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9b78c';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 11, py + 30); ctx.lineTo(px + TILE / 2, py + 16); ctx.lineTo(px + TILE / 2 + 11, py + 30);
    ctx.lineTo(px + TILE / 2 + 4, py + 36); ctx.lineTo(px + TILE / 2 - 4, py + 36);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,72,44,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + TILE / 2, py + 36); ctx.lineTo(px + TILE / 2 - 14, py + TILE - 14); ctx.stroke();
  } else if (ch === 'K') {
    ctx.fillStyle = '#8d8fa3'; ctx.fillRect(px + 8, py + 8, TILE - 16, TILE - 16);
    ctx.fillStyle = '#a7a9bc'; ctx.fillRect(px + 8, py + 8, TILE - 16, 12);
    ctx.fillStyle = '#6e7086';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 16, py + 2, 10, 10);
    ctx.strokeStyle = 'rgba(50,52,70,0.45)'; ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 8, py + 8, TILE - 16, TILE - 16);
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 36); ctx.lineTo(px + TILE - 8, py + 36);
    ctx.moveTo(px + 8, py + 52); ctx.lineTo(px + TILE - 8, py + 52);
    ctx.stroke();
    // banner
    ctx.fillStyle = '#5a4630'; ctx.fillRect(px + TILE / 2 - 1.5, py - 2, 3, 26);
    ctx.fillStyle = '#c94f3d';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 + 1, py); ctx.lineTo(px + TILE / 2 + 19, py + 5); ctx.lineTo(px + TILE / 2 + 1, py + 12);
    ctx.closePath(); ctx.fill();
  }

  ctx.strokeStyle = 'rgba(30,46,32,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function pine(ctx, x, y, h) {
  ctx.fillStyle = '#5a4630'; ctx.fillRect(x - 2.5, y - 6, 5, 7);
  for (let i = 0; i < 3; i++) {
    const w = h * (0.52 - i * 0.13), yy = y - 4 - i * h * 0.3;
    ctx.fillStyle = ['#2f6238', '#38754a', '#41855a'][i];
    ctx.beginPath();
    ctx.moveTo(x - w / 2, yy); ctx.lineTo(x, yy - h * 0.44); ctx.lineTo(x + w / 2, yy);
    ctx.closePath(); ctx.fill();
  }
}

export function highlightTile(ctx, x, y, kind, t) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const colours = {
    move: 'rgba(64,140,255,0.42)', attack: 'rgba(230,57,70,0.45)',
    heal: 'rgba(87,204,120,0.5)', cursor: 'rgba(255,230,150,0.35)',
    path: 'rgba(140,200,255,0.65)', splash: 'rgba(255,140,60,0.5)',
  };
  ctx.fillStyle = colours[kind] || colours.move;
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = kind === 'attack' ? '#ff5a5a' : kind === 'heal' ? '#57cc78' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = kind === 'cursor' ? 3 : 2;
  ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
  if (kind === 'attack') {
    const pulse = 1 + Math.sin(t * 6) * 0.12;
    ctx.strokeStyle = 'rgba(255,90,90,0.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 26 * pulse, 0, Math.PI * 2); ctx.stroke();
  }
}

// A unit token: coloured disc, team ring, class glyph, HP bar, level pips.
export function drawUnit(ctx, unit, t, opts = {}) {
  const cls = CLASSES[unit.cls];
  const [cx, cy] = tileCenter(unit.drawX, unit.drawY);
  const bob = unit.alive && !opts.still ? Math.sin(t * 2.6 + unit.id * 1.7) * 1.6 : 0;
  ctx.save();
  ctx.globalAlpha = unit.fade;

  // shadow + team ring
  ctx.fillStyle = 'rgba(20,34,24,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 27, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.team === 'hero' ? '#57b6ff' : '#ff6b5e';
  ctx.lineWidth = opts.current ? 4 : 2.6;
  ctx.beginPath(); ctx.ellipse(cx, cy + 26, 26, 8.5, 0, 0, Math.PI * 2); ctx.stroke();
  if (opts.current) {
    const pulse = 1 + Math.sin(t * 5) * 0.06;
    ctx.strokeStyle = 'rgba(255,217,138,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 26, 31 * pulse, 10.5 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    // bouncing turn arrow
    const ay = cy - 52 + Math.abs(Math.sin(t * 4.5)) * -7;
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.moveTo(cx - 9, ay); ctx.lineTo(cx + 9, ay); ctx.lineTo(cx, ay + 13); ctx.closePath(); ctx.fill();
  }

  const lungeX = (unit.lungeDx || 0) * unit.lunge * 20;
  const lungeY = (unit.lungeDy || 0) * unit.lunge * 20;
  const ux = cx + lungeX, uy = cy - 4 + bob + lungeY;

  // body disc
  const grad = ctx.createRadialGradient(ux - 9, uy - 12, 6, ux, uy, 30);
  grad.addColorStop(0, cls.accent); grad.addColorStop(0.35, cls.colour); grad.addColorStop(1, shade(cls.colour, -34));
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(ux, uy, 27, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(18,26,38,0.65)'; ctx.lineWidth = 2.4; ctx.stroke();
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,240,230,${Math.min(0.85, unit.flash)})`;
    ctx.beginPath(); ctx.arc(ux, uy, 27, 0, Math.PI * 2); ctx.fill();
  }
  if (unit.acted && unit.team === 'hero' && !opts.current) {
    ctx.fillStyle = 'rgba(24,32,44,0.42)';
    ctx.beginPath(); ctx.arc(ux, uy, 27, 0, Math.PI * 2); ctx.fill();
  }

  drawGlyph(ctx, unit.cls, ux, uy, cls);

  // name + HP bar
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const nameW = ctx.measureText(unit.name).width + 12;
  ctx.fillStyle = 'rgba(12,20,30,0.72)';
  ctx.beginPath(); ctx.roundRect(cx - nameW / 2, cy + 30, nameW, 17, 8); ctx.fill();
  ctx.fillStyle = '#f4f1e6'; ctx.fillText(unit.name, cx, cy + 39);
  const bw = 52, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(12,20,30,0.75)';
  ctx.beginPath(); ctx.roundRect(cx - bw / 2 - 1.5, cy - 40, bw + 3, 10, 5); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#57cc78' : frac > 0.28 ? '#ffd166' : '#e63946';
  if (frac > 0) { ctx.beginPath(); ctx.roundRect(cx - bw / 2, cy - 38.5, bw * frac, 7, 3.5); ctx.fill(); }
  ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.max(0, unit.hp)}`, cx, cy - 34.5);
  // level pips
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i < unit.level; i++) {
    ctx.beginPath(); ctx.arc(cx - (unit.level - 1) * 5 + i * 10, uy + 23, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function shade(hex, amt) {
  const n = [1, 3, 5].map((i) => Math.max(0, Math.min(255, parseInt(hex.slice(i, i + 2), 16) + amt)));
  return `rgb(${n.join(',')})`;
}

// One glyph per class, drawn with strokes so every unit reads at a glance.
function drawGlyph(ctx, cls, x, y, colours) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1.5;
  if (cls === 'knight' || cls === 'warlord') {
    // shield
    ctx.beginPath();
    ctx.moveTo(-11, -13); ctx.lineTo(11, -13); ctx.lineTo(11, 2);
    ctx.quadraticCurveTo(11, 13, 0, 17); ctx.quadraticCurveTo(-11, 13, -11, 2);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 14); ctx.moveTo(-11, -2); ctx.lineTo(11, -2); ctx.stroke();
    if (cls === 'warlord') { // crown over the shield
      ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-10, -16); ctx.lineTo(-10, -22); ctx.lineTo(-4, -17); ctx.lineTo(0, -24);
      ctx.lineTo(4, -17); ctx.lineTo(10, -22); ctx.lineTo(10, -16); ctx.closePath(); ctx.fill();
    }
  } else if (cls === 'archer') {
    ctx.beginPath(); ctx.arc(-3, 0, 15, -1.25, 1.25); ctx.stroke();      // bow
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-3 + Math.cos(-1.25) * 15, Math.sin(-1.25) * 15);
    ctx.lineTo(-3 + Math.cos(1.25) * 15, Math.sin(1.25) * 15); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(15, 0); ctx.stroke(); // arrow
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(8, -5); ctx.moveTo(15, 0); ctx.lineTo(8, 5); ctx.stroke();
  } else if (cls === 'mage' || cls === 'hexer') {
    // pointed hat + staff star
    ctx.beginPath();
    ctx.moveTo(-4, -18); ctx.quadraticCurveTo(6, -8, 5, 2); ctx.lineTo(-13, 2);
    ctx.quadraticCurveTo(-10, -8, -4, -18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-4, 3, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(13, 15); ctx.lineTo(13, -8); ctx.stroke();
    star(ctx, 13, -13, 6.5);
    if (cls === 'hexer') { ctx.fillStyle = colours.colour; ctx.beginPath(); ctx.arc(-4, -6, 3, 0, Math.PI * 2); ctx.fill(); }
  } else if (cls === 'cleric') {
    ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 15); ctx.moveTo(-10, -6); ctx.lineTo(10, -6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
  } else if (cls === 'scout' || cls === 'raider') {
    // crossed daggers
    for (const s of [-1, 1]) {
      ctx.save(); ctx.rotate(s * 0.62);
      ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, -13); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(-4.5, -5); ctx.moveTo(0, -13); ctx.lineTo(4.5, -5); ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(6, 8); ctx.stroke();
      ctx.restore(); ctx.lineWidth = 3.4;
    }
  } else if (cls === 'brute') {
    // horned helm
    ctx.beginPath(); ctx.arc(0, 2, 12, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(12, 2); ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 11, -3);
      ctx.quadraticCurveTo(s * 20, -8, s * 18, -17);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-6, 9); ctx.lineTo(6, 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, 9); ctx.lineTo(-2.5, 14); ctx.moveTo(4, 9); ctx.lineTo(2.5, 14); ctx.stroke();
  }
  ctx.restore();
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}
