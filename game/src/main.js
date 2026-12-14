// Emberfall Tactics — the last banner of Ashen Vale.
// Five heroes, two maps, one Ember Warlord. Units act one at a time in speed
// order (the turn-order strip, top right): blue tiles are where the current
// hero can move, red rings are who they can hurt, and the forecast panel
// prices every blow before you commit — damage, hit chance, and the counter
// coming back. Forest hides, hills stretch bows, the river says no, and the
// keep mends whoever holds it. Clear Millbrook Ford, then take the Ember Keep.
//
// Mouse: click a blue tile to move, a red-ringed foe to attack, a green ally
// to heal (Miren). Keys: Space wait · U undo move · H help · R restart map.

import { CLASSES, TERRAIN, HEROES, makeUnit } from './units.js';
import { MAPS, COLS, ROWS } from './maps.js';
import { TILE, BX, BY, tileCenter, drawTile, highlightTile, drawUnit } from './render.js';
import { ensureAudio, sfx } from './audio.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const params = new URLSearchParams(location.search);
const rng = mulberry(Number(params.get('seed') || 11));

const S = {
  t: 0, frozen: false,
  mapIdx: 0, units: [], heroes: [],
  order: [], turnIdx: 0, round: 1,
  phase: 'move',          // move act enemy anim over
  overlay: null,          // help clear victory defeat
  reachable: new Map(),   // "x,y" -> cost, for the current hero
  hover: null,            // {x,y}
  movedFrom: null,
  queue: [],              // [{delay, fn}] sequenced animation steps
  floaters: [],           // damage numbers
  log: [],
  hitboxes: [],
  stats: { kills: 0, fallen: 0, rounds: 0 },
  snapshot: null,
  banner: '', bannerT: 0,
};

const map = () => MAPS[S.mapIdx];
const terrainAt = (x, y) => TERRAIN[map().rows[y][x]];
const key = (x, y) => `${x},${y}`;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const unitAt = (x, y) => S.units.find((u) => u.alive && u.x === x && u.y === y);
const current = () => S.order[S.turnIdx];
const aliveHeroes = () => S.units.filter((u) => u.alive && u.team === 'hero');
const aliveFoes = () => S.units.filter((u) => u.alive && u.team === 'foe');
const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

function logLine(text) { S.log.push(text); if (S.log.length > 30) S.log.shift(); statusEl.textContent = text; }
function banner(text, seconds = 2.2) { S.banner = text; S.bannerT = seconds; }
function after(delay, fn) { S.queue.push({ delay, fn }); }
function floater(x, y, text, colour = '#ffffff', size = 24) {
  S.floaters.push({ x, y, text, colour, size, life: S.frozen ? 99 : 1.25 });
}

// ---------- movement & range ----------

// Dijkstra over terrain costs. Enemies block the way entirely; allies let you
// pass but not stop. Returns Map "x,y" -> movement points spent.
function reachableTiles(unit) {
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const frontier = [[unit.x, unit.y, 0]];
  while (frontier.length) {
    frontier.sort((a, b) => a[2] - b[2]);
    const [x, y, cost] = frontier.shift();
    if (cost > best.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(nx, ny).cost;
      if (step >= 99) continue;
      const occupant = unitAt(nx, ny);
      if (occupant && occupant.team !== unit.team) continue;
      const total = cost + step;
      if (total > unit.move) continue;
      if (total < (best.get(key(nx, ny)) ?? Infinity)) {
        best.set(key(nx, ny), total);
        frontier.push([nx, ny, total]);
      }
    }
  }
  // cannot stop on an ally
  for (const k of [...best.keys()]) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(x, y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

// Weapon reach from a tile: hills stretch ranged weapons by one.
function rangeFrom(unit, x, y) {
  const [lo, hi] = unit.range;
  const bonus = hi > 1 && map().rows[y][x] === 'H' ? 1 : 0;
  return [lo, hi + bonus];
}
function canHitFrom(unit, x, y, target) {
  const [lo, hi] = rangeFrom(unit, x, y);
  const d = dist(x, y, target.x, target.y);
  return d >= lo && d <= hi;
}
function targetsFrom(unit, x, y) {
  return S.units.filter((u) => u.alive && u.team !== unit.team && canHitFrom(unit, x, y, u));
}
function healTargetsFrom(unit, x, y) {
  if (unit.cls !== 'cleric') return [];
  return S.units.filter((u) => u.alive && u.team === unit.team && u.hp < u.maxHp &&
    dist(x, y, u.x, u.y) >= 1 && dist(x, y, u.x, u.y) <= 2);
}

// ---------- combat ----------

function forecast(att, def, fromX = att.x, fromY = att.y) {
  const ground = terrainAt(def.x, def.y);
  const dmg = Math.max(1, att.atk - (def.def + ground.def));
  const hillBonus = map().rows[fromY][fromX] === 'H' ? 10 : 0;
  const hit = Math.max(35, Math.min(100, 92 - ground.evade + hillBonus));
  let counter = null;
  if (canHitFrom(def, def.x, def.y, { x: fromX, y: fromY })) {
    const attGround = terrainAt(fromX, fromY);
    counter = {
      dmg: Math.max(1, def.atk - (att.def + attGround.def)),
      hit: Math.max(35, Math.min(100, 92 - attGround.evade)),
    };
  }
  return { dmg, hit, crit: 10, counter };
}

function gainXp(unit, amount) {
  if (unit.team !== 'hero' || !unit.alive) return;
  unit.xp += amount;
  if (unit.xp >= 100) {
    unit.xp -= 100; unit.level++;
    unit.maxHp += 4; unit.hp = Math.min(unit.maxHp, unit.hp + 10);
    unit.atk += 2; unit.def += 1;
    floater(unit.x, unit.y, 'LEVEL UP!', '#ffd98a', 26);
    logLine(`${unit.name} reaches level ${unit.level}!`);
    sfx.levelup();
  }
}

function strike(att, def, isCounter = false) {
  const f = forecast(att, def);
  att.lunge = 1;
  att.lungeDx = Math.sign(def.x - att.x); att.lungeDy = Math.sign(def.y - att.y);
  if (att.cls === 'archer') sfx.bow();
  else if (att.cls === 'mage' || att.cls === 'hexer') sfx.ember();
  else sfx.sword();

  if (rng() * 100 >= f.hit) {
    floater(def.x, def.y, 'MISS', '#cfe3ef', 22);
    logLine(`${att.name} ${isCounter ? 'counters' : 'attacks'} ${def.name} — missed!`);
    sfx.miss();
    gainXp(att, 12);
    return;
  }
  const crit = rng() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  def.hp -= dmg; def.flash = 0.9;
  floater(def.x, def.y, crit ? `${dmg} CRIT!` : `${dmg}`, crit ? '#ffd166' : def.team === 'hero' ? '#ff8fa3' : '#ffffff', crit ? 30 : 25);
  logLine(`${att.name} ${isCounter ? 'counters' : 'hits'} ${def.name} for ${dmg}${crit ? ' (critical!)' : ''}.`);
  sfx.hurt();
  gainXp(att, 34);

  // the Mage's ember splash scorches the neighbours too
  if (att.cls === 'mage' && !isCounter) {
    for (const other of S.units) {
      if (!other.alive || other.team === att.team || other === def) continue;
      if (dist(other.x, other.y, def.x, def.y) === 1) {
        const splash = Math.max(1, Math.ceil(dmg / 2));
        other.hp -= splash; other.flash = 0.7;
        floater(other.x, other.y, `${splash}`, '#ffb26b', 21);
        logLine(`Ember splash burns ${other.name} for ${splash}.`);
        checkDeath(other, att);
      }
    }
  }
  checkDeath(def, att);
}

function checkDeath(unit, killer) {
  if (unit.hp > 0 || !unit.alive) return;
  unit.hp = 0; unit.alive = false;
  floater(unit.x, unit.y, 'FALLEN', '#ff6b5e', 24);
  logLine(`${unit.name} has fallen!`);
  sfx.death();
  if (unit.team === 'foe') { S.stats.kills++; gainXp(killer, 55); }
  else S.stats.fallen++;
}

function resolveAttack(att, def, done) {
  S.phase = 'anim';
  strike(att, def);
  after(0.55, () => {
    if (def.alive && canHitFrom(def, def.x, def.y, att) && att.alive) {
      strike(def, att, true);
      after(0.55, done);
    } else done();
  });
}

function resolveHeal(cleric, ally, done) {
  S.phase = 'anim';
  const amount = Math.min(12, ally.maxHp - ally.hp);
  ally.hp += amount;
  floater(ally.x, ally.y, `+${amount}`, '#7fe8a0', 26);
  logLine(`${cleric.name} mends ${ally.name} for ${amount}.`);
  sfx.heal();
  gainXp(cleric, 40);
  after(0.55, done);
}

// ---------- turn flow ----------

function startMap(idx, keepHeroes) {
  S.mapIdx = idx;
  S.round = 1; S.queue = []; S.floaters = []; S.overlay = null;
  if (!keepHeroes || !S.heroes.length) {
    S.heroes = HEROES.map(([cls, name], i) => makeUnit(cls, 'hero', name, ...map().heroes[i]));
  } else {
    S.heroes.forEach((h, i) => {
      [h.x, h.y] = map().heroes[i];
      h.hp = h.maxHp; h.alive = true; h.fade = 1;
    });
  }
  for (const h of S.heroes) { h.drawX = h.x; h.drawY = h.y; h.acted = false; }
  const foes = map().foes.map(([cls, name, x, y]) => makeUnit(cls, 'foe', name, x, y, idx + 1));
  S.units = [...S.heroes, ...foes];
  S.snapshot = S.heroes.map((h) => ({ level: h.level, xp: h.xp, maxHp: h.maxHp, atk: h.atk, def: h.def }));
  logLine(`${map().name} — ${map().objective}.`);
  banner(map().name, 2.6);
  startRound();
}

function startRound() {
  S.stats.rounds++;
  for (const u of S.units) u.acted = false;
  S.order = S.units.filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.team === 'hero' ? -1 : 1));
  S.turnIdx = 0;
  beginTurn();
}

function checkEnd() {
  if (aliveFoes().length === 0) {
    if (S.mapIdx === MAPS.length - 1) { S.overlay = 'victory'; S.phase = 'over'; sfx.victory(); }
    else { S.overlay = 'clear'; S.phase = 'over'; sfx.victory(); }
    return true;
  }
  if (aliveHeroes().length === 0) {
    S.overlay = 'defeat'; S.phase = 'over'; sfx.defeat();
    return true;
  }
  return false;
}

function beginTurn() {
  if (checkEnd()) return;
  while (S.turnIdx < S.order.length && !S.order[S.turnIdx].alive) S.turnIdx++;
  if (S.turnIdx >= S.order.length) { S.round++; banner(`Round ${S.round}`, 1.6); startRound(); return; }
  const unit = current();
  S.movedFrom = null;
  // the keep mends its holder
  if (map().rows[unit.y][unit.x] === 'K' && unit.hp < unit.maxHp) {
    const amount = Math.min(4, unit.maxHp - unit.hp);
    unit.hp += amount;
    floater(unit.x, unit.y, `+${amount}`, '#7fe8a0', 20);
    logLine(`The keep mends ${unit.name} for ${amount}.`);
  }
  if (unit.team === 'hero') {
    S.phase = 'move';
    S.reachable = reachableTiles(unit);
    logLine(`${unit.name}'s turn — move ${unit.move}, ${CLASSES[unit.cls].name} range ${unit.range[0]}–${unit.range[1]}.`);
  } else {
    S.phase = 'enemy';
    S.reachable = new Map();
    after(0.6, () => enemyAct(unit));
  }
}

function endTurn() {
  const unit = current();
  if (unit) unit.acted = true;
  S.turnIdx++;
  beginTurn();
}

// Enemy brain: take the best attack on offer (kills first, then damage, then
// the frailest target); otherwise advance on the nearest hero. Vex holds his
// keep until a hero comes within six tiles.
function enemyAct(unit) {
  if (!unit.alive || checkEnd()) return;
  const reach = reachableTiles(unit);
  let best = null;
  for (const k of reach.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const target of targetsFrom(unit, x, y)) {
      const f = forecast(unit, target, x, y);
      const expected = f.dmg * f.hit / 100;
      const score = expected + (f.dmg >= target.hp ? 40 : 0) + (target.maxHp - target.hp) * 0.12
        - (f.counter ? f.counter.dmg * 0.35 : 0) + terrainAt(x, y).def * 1.5;
      if (!best || score > best.score) best = { x, y, target, score };
    }
  }
  const heroesNear = aliveHeroes().some((h) => dist(unit.x, unit.y, h.x, h.y) <= 6);
  if (unit.cls === 'warlord' && !best && !heroesNear) {
    logLine('Vex watches from his keep, waiting.');
    after(0.5, endTurn);
    return;
  }
  if (!best) {
    let bestTile = null;
    for (const k of reach.keys()) {
      const [x, y] = k.split(',').map(Number);
      const nearest = Math.min(...aliveHeroes().map((h) => dist(x, y, h.x, h.y)));
      const score = -nearest * 10 + terrainAt(x, y).def * 2 + terrainAt(x, y).evade * 0.05;
      if (!bestTile || score > bestTile.score) bestTile = { x, y, score };
    }
    best = { ...bestTile, target: null };
  }
  const moved = best.x !== unit.x || best.y !== unit.y;
  unit.x = best.x; unit.y = best.y;
  if (moved) sfx.move();
  after(moved ? 0.55 : 0.25, () => {
    if (best.target && best.target.alive && canHitFrom(unit, unit.x, unit.y, best.target)) {
      resolveAttack(unit, best.target, () => after(0.35, endTurn));
    } else {
      if (moved) logLine(`${unit.name} advances.`);
      after(0.3, endTurn);
    }
  });
}

// ---------- player actions ----------

function heroMoveTo(x, y) {
  const unit = current();
  S.movedFrom = { x: unit.x, y: unit.y };
  unit.x = x; unit.y = y;
  S.phase = 'act';
  sfx.move();
  const targets = targetsFrom(unit, x, y);
  const heals = healTargetsFrom(unit, x, y);
  if (!targets.length && !heals.length) {
    logLine(`${unit.name} moves to ${terrainAt(x, y).name.toLowerCase()}. No target in range — Space to wait, U to undo.`);
  }
}

function undoMove() {
  const unit = current();
  if (S.phase !== 'act' || !S.movedFrom || unit.team !== 'hero') return;
  unit.x = S.movedFrom.x; unit.y = S.movedFrom.y;
  unit.drawX = unit.x; unit.drawY = unit.y;
  S.movedFrom = null;
  S.phase = 'move';
  S.reachable = reachableTiles(unit);
  sfx.select();
}

function clickTile(x, y) {
  ensureAudio();
  if (S.overlay || S.frozen) return;
  const unit = current();
  if (!unit || unit.team !== 'hero' || S.phase === 'anim' || S.phase === 'enemy') return;
  const clicked = unitAt(x, y);

  if (S.phase === 'move') {
    if (clicked && clicked.team === 'foe' && canHitFrom(unit, unit.x, unit.y, clicked)) {
      resolveAttack(unit, clicked, () => after(0.3, endTurn));
    } else if (clicked && clicked.team === 'hero' && healTargetsFrom(unit, unit.x, unit.y).includes(clicked)) {
      resolveHeal(unit, clicked, () => after(0.3, endTurn));
    } else if (x === unit.x && y === unit.y) {
      S.movedFrom = { x, y }; S.phase = 'act'; sfx.select();
    } else if (S.reachable.has(key(x, y))) {
      heroMoveTo(x, y);
    }
  } else if (S.phase === 'act') {
    if (clicked && clicked.team === 'foe' && canHitFrom(unit, unit.x, unit.y, clicked)) {
      resolveAttack(unit, clicked, () => after(0.3, endTurn));
    } else if (clicked && clicked.team === 'hero' && healTargetsFrom(unit, unit.x, unit.y).includes(clicked)) {
      resolveHeal(unit, clicked, () => after(0.3, endTurn));
    } else if (clicked === unit && unit.cls === 'cleric' && unit.hp < unit.maxHp) {
      resolveHeal(unit, unit, () => after(0.3, endTurn));
    }
  }
}

// ---------- update ----------

function update(dt) {
  S.t += dt;
  if (S.bannerT > 0) S.bannerT -= dt;
  for (const u of S.units) {
    u.drawX += (u.x - u.drawX) * Math.min(1, dt * 7);
    u.drawY += (u.y - u.drawY) * Math.min(1, dt * 7);
    if (u.lunge > 0) u.lunge = Math.max(0, u.lunge - dt * 3.2);
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.2);
    if (!u.alive && u.fade > 0) u.fade = Math.max(0, u.fade - dt * 0.9);
  }
  for (const f of S.floaters) f.life -= dt;
  S.floaters = S.floaters.filter((f) => f.life > 0);
  if (S.frozen) return;
  if (S.queue.length) {
    S.queue[0].delay -= dt;
    if (S.queue[0].delay <= 0) {
      const step = S.queue.shift();
      step.fn();
    }
  }
}

// ---------- drawing helpers ----------

function pill(x, y, w, h, fill = 'rgba(12,20,30,0.78)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; ctx.stroke();
}
function text(str, x, y, size = 16, colour = '#f4f1e6', weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = colour; ctx.fillText(str, x, y);
}
function button(x, y, w, h, label, enabled, action) {
  ctx.fillStyle = enabled ? '#b5533c' : 'rgba(90,100,115,0.5)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, 16, enabled ? '#fff7e8' : '#aeb9c4', 800, 'center');
  if (enabled) S.hitboxes.push({ x, y, w, h, action });
}

// ---------- side panel ----------

const PANEL_X = 806, PANEL_W = 452;

function drawPanel() {
  pill(PANEL_X, 80, PANEL_W, 608, 'rgba(16,24,38,0.88)');
  const px = PANEL_X + 18;
  text('⚔ TURN ORDER', px, 104, 14, '#ffd98a', 800);
  text(`Round ${S.round}`, PANEL_X + PANEL_W - 18, 104, 14, '#cfe3ef', 800, 'right');

  // initiative chips: speed order, current ringed in gold, fallen crossed out
  const order = S.order.length ? S.order : S.units;
  order.forEach((u, i) => {
    const step = Math.min(38.5, (PANEL_W - 72) / Math.max(1, order.length - 1));
    const cx = px + 18 + i * step, cy = 140;
    const cls = CLASSES[u.cls];
    ctx.globalAlpha = u.alive ? 1 : 0.35;
    ctx.fillStyle = cls.colour;
    ctx.beginPath(); ctx.arc(cx, cy, Math.min(17, step / 2 - 1.5), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = i === S.turnIdx ? '#ffd98a' : u.team === 'hero' ? '#57b6ff' : '#ff6b5e';
    ctx.lineWidth = i === S.turnIdx ? 3.5 : 2;
    ctx.stroke();
    text(u.name[0], cx, cy + 1, 15, '#ffffff', 900, 'center');
    // mini HP
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(cx - 15, cy + 21, 30, 4);
    ctx.fillStyle = u.hp / u.maxHp > 0.4 ? '#57cc78' : '#e63946';
    ctx.fillRect(cx - 15, cy + 21, 30 * Math.max(0, u.hp / u.maxHp), 4);
    if (!u.alive) {
      ctx.strokeStyle = '#ff6b5e'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(cx - 11, cy - 11); ctx.lineTo(cx + 11, cy + 11);
      ctx.moveTo(cx + 11, cy - 11); ctx.lineTo(cx - 11, cy + 11); ctx.stroke();
    }
    if (i === S.turnIdx && u.alive) text('▼', cx, cy - 27, 13, '#ffd98a', 900, 'center');
    ctx.globalAlpha = 1;
  });

  const unit = current();
  const hoverUnit = S.hover ? unitAt(S.hover.x, S.hover.y) : null;
  const shown = hoverUnit || unit;
  let y = 196;
  if (shown) {
    const cls = CLASSES[shown.cls];
    ctx.fillStyle = cls.colour;
    ctx.beginPath(); ctx.arc(px + 26, y + 24, 25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = shown.team === 'hero' ? '#57b6ff' : '#ff6b5e'; ctx.lineWidth = 3; ctx.stroke();
    text(shown.name[0], px + 26, y + 25, 24, '#ffffff', 900, 'center');
    text(`${shown.name} · ${cls.name} Lv${shown.level}`, px + 64, y + 12, 20, '#ffffff', 800);
    text(shown.team === 'hero' ? 'Banner of Ashen Vale' : 'Ember Court', px + 64, y + 36, 13.5,
      shown.team === 'hero' ? '#8fd0ff' : '#ff9d94', 700);
    // HP bar
    const bw = PANEL_W - 36;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(px, y + 58, bw, 16, 8); ctx.fill();
    const frac = Math.max(0, shown.hp / shown.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#57cc78' : frac > 0.28 ? '#ffd166' : '#e63946';
    if (frac > 0) { ctx.beginPath(); ctx.roundRect(px, y + 58, bw * frac, 16, 8); ctx.fill(); }
    text(`HP ${Math.max(0, shown.hp)} / ${shown.maxHp}`, px + bw / 2, y + 67, 13, '#10202f', 900, 'center');
    y += 88;
    const stats = [
      ['ATK', shown.atk], ['DEF', shown.def], ['MOVE', shown.move],
      ['RANGE', `${shown.range[0]}–${shown.range[1]}`], ['SPEED', shown.speed],
    ];
    stats.forEach(([k, v], i) => {
      const sx = px + i * ((PANEL_W - 36) / 5);
      text(k, sx + 34, y, 11.5, '#9fc3d8', 800, 'center');
      text(`${v}`, sx + 34, y + 20, 19, '#ffffff', 800, 'center');
    });
    y += 44;
    text(cls.role, px, y, 14.5, '#d8e6ef', 600);
    y += 26;
    const ground = terrainAt(shown.x, shown.y);
    text(`Standing on ${ground.name}: ${ground.note}`, px, y, 14, '#a8c8a0', 600);
    y += 30;
  }

  // forecast / prompt box
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath(); ctx.roundRect(px, y, PANEL_W - 36, 92, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.stroke();
  const heroTurn = unit && unit.team === 'hero' && (S.phase === 'move' || S.phase === 'act');
  if (heroTurn && hoverUnit && hoverUnit.team === 'foe' && canHitFrom(unit, unit.x, unit.y, hoverUnit)) {
    const f = forecast(unit, hoverUnit);
    text(`⚔ ${unit.name} → ${hoverUnit.name}`, px + 16, y + 20, 17, '#ffd98a', 800);
    text(`Damage ${f.dmg}${unit.cls === 'mage' ? ' + splash' : ''} · Hit ${f.hit}% · Crit ${f.crit}%`,
      px + 16, y + 46, 16, '#ffffff', 700);
    text(f.counter ? `Counter: ${f.counter.dmg} dmg at ${f.counter.hit}% — ${f.dmg >= hoverUnit.hp ? 'but it dies first!' : 'brace for it.'}`
                   : 'No counterattack — out of their reach.',
      px + 16, y + 70, 14.5, f.counter && f.dmg < hoverUnit.hp ? '#ff9d94' : '#7fe8a0', 700);
  } else if (heroTurn && hoverUnit && hoverUnit.team === 'hero' && unit.cls === 'cleric' && hoverUnit.hp < hoverUnit.maxHp) {
    text(`✚ ${unit.name} mends ${hoverUnit.name}`, px + 16, y + 20, 17, '#7fe8a0', 800);
    text(`Heals ${Math.min(12, hoverUnit.maxHp - hoverUnit.hp)} HP. No counter to kindness.`, px + 16, y + 48, 15.5, '#ffffff', 700);
  } else if (heroTurn) {
    const targets = targetsFrom(unit, unit.x, unit.y);
    text(S.phase === 'move' ? `${unit.name} to move — blue tiles are reach.` : `${unit.name} to act.`,
      px + 16, y + 20, 16.5, '#ffd98a', 800);
    text(targets.length
      ? `Red rings: ${targets.map((t) => t.name).join(', ')}. Hover for the forecast.`
      : S.phase === 'move' ? 'Move first, then strike. Forest hides, hills stretch bows.'
                           : 'No target in range. Wait, or undo the move.',
      px + 16, y + 48, 14.5, '#d8e6ef', 600);
    text(`Objective: ${map().objective}`, px + 16, y + 72, 13.5, '#9fc3d8', 600);
  } else if (unit && unit.team === 'foe') {
    text(`🔥 ${unit.name} is moving…`, px + 16, y + 20, 16.5, '#ff9d94', 800);
    text('The Ember Court takes its turn. Hold the bridge, mind the hexes.', px + 16, y + 48, 14.5, '#d8e6ef', 600);
    text(`Objective: ${map().objective}`, px + 16, y + 72, 13.5, '#9fc3d8', 600);
  }
  y += 108;

  const canWait = heroTurn;
  button(px, y, 128, 42, '⏳ Wait', canWait, () => { if (canWait) endTurn(); });
  button(px + 142, y, 128, 42, '↩ Undo', S.phase === 'act' && !!S.movedFrom, undoMove);
  button(px + 284, y, 132, 42, '? Help', true, () => { S.overlay = 'help'; });
  y += 60;

  text('BATTLE LOG', px, y, 13, '#ffd98a', 800);
  y += 22;
  for (const line of S.log.slice(-5)) {
    text(line.length > 58 ? line.slice(0, 57) + '…' : line, px, y, 13.5, '#c4d6e2', 600);
    y += 21;
  }
}

function drawTopBar() {
  pill(16, 12, 430, 54);
  text('🔥 Emberfall Tactics', 32, 40, 20, '#ffd98a', 800);
  text(map().name, 432, 40, 13, '#cfe3ef', 700, 'right');
  pill(462, 12, 150, 54);
  text(`Round ${S.round}`, 537, 40, 19, '#ffffff', 800, 'center');
  pill(626, 12, 162, 54);
  text(`🛡 ${aliveHeroes().length} heroes`, 640, 40, 14.5, '#8fd0ff', 800);
  text(`🔥 ${aliveFoes().length} foes`, 776, 40, 14.5, '#ff9d94', 800, 'right');
}

function drawOverlay() {
  if (!S.overlay) return;
  ctx.fillStyle = 'rgba(8,14,24,0.62)'; ctx.fillRect(0, 0, W, H);
  const x = 330, y = 130, w = 620, h = S.overlay === 'help' ? 470 : 430;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#fdf6e3'); grad.addColorStop(1, '#f0dfba');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#8a6742'; ctx.lineWidth = 3; ctx.stroke();

  if (S.overlay === 'help') {
    text('⚔ How to command', x + 30, y + 38, 27, '#4a3520', 800);
    const rows = [
      ['Turn order', 'Units act one at a time, fastest first (top right).'],
      ['Blue tiles', 'Where the current hero can move this turn.'],
      ['Red rings', 'Foes in weapon range. Hover one for the forecast.'],
      ['Forecast', 'Damage, hit %, crit — and the counter coming back.'],
      ['Forest / Hill', '+2 DEF & evade in trees; hills stretch bows +1.'],
      ['Keep', '+3 DEF and mends 4 HP each round you hold it.'],
      ['Miren (Cleric)', 'Click a wounded ally within 2 tiles to heal 12.'],
      ['Orin (Mage)', 'Ember splash burns neighbours of the target too.'],
      ['Levels', 'Hits and kills earn XP. Level-ups heal and strengthen.'],
      ['Keys', 'Space wait · U undo move · H help · R restart map.'],
    ];
    rows.forEach(([k, v], i) => {
      const ry = y + 88 + i * 38;
      if (i % 2 === 0) { ctx.fillStyle = 'rgba(138,103,66,0.1)'; ctx.fillRect(x + 16, ry - 16, w - 32, 34); }
      text(k, x + 30, ry, 16, '#3d2c1a', 800);
      text(v, x + 196, ry, 15, '#5a4630', 600);
    });
    button(x + w / 2 - 90, y + h - 58, 180, 42, 'To battle', true, () => { S.overlay = null; });
    return;
  }

  const titles = {
    clear: ['🏆 The ford is ours!', 'The raiding party breaks and runs for the hills. Your heroes mend, level, and march on the Ember Keep — where Vex is waiting on his own keep tile.'],
    victory: ['👑 Vex has fallen!', 'The Ember Court scatters like sparks from a kicked fire. Ashen Vale keeps its banner, and five names are carved over the millbrook bridge.'],
    defeat: ['🌑 The banner falls…', 'The vale goes quiet under ember ash. But banners have been raised again before — regroup and retake the field.'],
  };
  const [title, body] = titles[S.overlay];
  text(title, W / 2, y + 56, 34, '#4a3520', 800, 'center');
  // wrap body
  ctx.font = '600 16.5px "Segoe UI", system-ui, sans-serif';
  const words = body.split(' ');
  let line = '', ly = y + 104;
  for (const word of words) {
    if (ctx.measureText(line + word).width > w - 90) {
      text(line.trim(), W / 2, ly, 16.5, '#5a4630', 600, 'center'); ly += 26; line = '';
    }
    line += word + ' ';
  }
  text(line.trim(), W / 2, ly, 16.5, '#5a4630', 600, 'center');

  const stats = [
    ['Rounds fought', S.stats.rounds], ['Foes defeated', S.stats.kills],
    ['Heroes fallen', S.stats.fallen], ['Heroes standing', aliveHeroes().length],
  ];
  stats.forEach(([k, v], i) => {
    const ry = ly + 48 + i * 34;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(138,103,66,0.1)'; ctx.fillRect(x + 60, ry - 15, w - 120, 32); }
    text(k, x + 84, ry, 16, '#5a4630', 700);
    text(`${v}`, x + w - 84, ry, 17, '#3d2c1a', 800, 'right');
  });
  const label = S.overlay === 'clear' ? 'March on the Ember Keep →'
    : S.overlay === 'victory' ? 'Play the campaign again' : 'Regroup and retry';
  button(x + w / 2 - 150, y + h - 62, 300, 46, label, true, () => {
    if (S.overlay === 'clear') startMap(1, true);
    else if (S.overlay === 'victory') { S.stats = { kills: 0, fallen: 0, rounds: 0 }; S.heroes = []; startMap(0, false); }
    else retryMap();
  });
}

function retryMap() {
  S.heroes.forEach((h, i) => {
    const snap = S.snapshot[i];
    Object.assign(h, snap, { hp: snap.maxHp, alive: true, fade: 1 });
  });
  startMap(S.mapIdx, true);
}

// ---------- render ----------

function render() {
  const sx = canvas.width / W, sy = canvas.height / H;
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  S.hitboxes = [];
  // backdrop: dusk vale gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1c2739'); bg.addColorStop(0.6, '#27354a'); bg.addColorStop(1, '#17222f');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  drawTopBar();

  // board frame
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath(); ctx.roundRect(BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); ctx.fill();
  ctx.strokeStyle = '#8a6742'; ctx.lineWidth = 2.5; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, map().rows[y][x], x, y, S.t);

  const unit = current();
  const heroTurn = unit && unit.team === 'hero' && (S.phase === 'move' || S.phase === 'act');
  if (heroTurn && S.phase === 'move') {
    for (const k of S.reachable.keys()) {
      const [x, y] = k.split(',').map(Number);
      if (x === unit.x && y === unit.y) continue;
      highlightTile(ctx, x, y, 'move', S.t);
    }
    // weapon reach from here, faint
    const [lo, hi] = rangeFrom(unit, unit.x, unit.y);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = dist(x, y, unit.x, unit.y);
      if (d >= lo && d <= hi && !S.reachable.has(key(x, y))) {
        ctx.fillStyle = 'rgba(230,57,70,0.16)';
        ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
  }
  if (heroTurn) {
    for (const target of targetsFrom(unit, unit.x, unit.y)) highlightTile(ctx, target.x, target.y, 'attack', S.t);
    for (const ally of healTargetsFrom(unit, unit.x, unit.y)) highlightTile(ctx, ally.x, ally.y, 'heal', S.t);
    // mage splash preview around the hovered foe
    const hoverUnit = S.hover ? unitAt(S.hover.x, S.hover.y) : null;
    if (unit.cls === 'mage' && hoverUnit && hoverUnit.team === 'foe' && canHitFrom(unit, unit.x, unit.y, hoverUnit)) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = hoverUnit.x + dx, ny = hoverUnit.y + dy;
        if (inBounds(nx, ny)) highlightTile(ctx, nx, ny, 'splash', S.t);
      }
    }
  }
  if (S.hover && inBounds(S.hover.x, S.hover.y) && !S.overlay) {
    highlightTile(ctx, S.hover.x, S.hover.y, 'cursor', S.t);
  }

  // units, back row first
  const sorted = [...S.units].filter((u) => u.fade > 0).sort((a, b) => a.drawY - b.drawY);
  for (const u of sorted) drawUnit(ctx, u, S.t, { current: u === unit && S.phase !== 'over' });

  // damage floaters
  for (const f of S.floaters) {
    const [cx, cy] = tileCenter(f.x, f.y);
    const rise = S.frozen ? 4 : (1.25 - f.life) * 44;
    ctx.globalAlpha = S.frozen ? 1 : Math.min(1, f.life * 2);
    ctx.font = `900 ${f.size}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,16,24,0.85)';
    ctx.strokeText(f.text, cx, cy - 52 - rise);
    ctx.fillStyle = f.colour; ctx.fillText(f.text, cx, cy - 52 - rise);
    ctx.globalAlpha = 1;
  }

  drawPanel();

  if (S.bannerT > 0 && S.banner) {
    ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(S.banner).width + 64;
    pill((806 - w) / 2 + 8, 92, w, 52, 'rgba(90,32,24,0.88)');
    text(S.banner, 411, 119, 30, '#ffe9c9', 800, 'center');
  }

  drawOverlay();
}

// ---------- input ----------

function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointermove', (e) => {
  const p = toGame(e);
  const tx = Math.floor((p.x - BX) / TILE), ty = Math.floor((p.y - BY) / TILE);
  S.hover = inBounds(tx, ty) ? { x: tx, y: ty } : null;
});
canvas.addEventListener('pointerdown', (e) => {
  const p = toGame(e);
  ensureAudio();
  const hit = S.hitboxes.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { hit.action(); return; }
  if (S.overlay === 'help') { S.overlay = null; return; }
  const tx = Math.floor((p.x - BX) / TILE), ty = Math.floor((p.y - BY) / TILE);
  if (inBounds(tx, ty)) clickTile(tx, ty);
});
window.addEventListener('keydown', (e) => {
  ensureAudio();
  const k = e.key.toLowerCase();
  if (k === 'h') S.overlay = S.overlay === 'help' ? null : 'help';
  else if (k === 'u') undoMove();
  else if (k === 'r' && !S.overlay) retryMap();
  else if ((k === ' ' || k === 'enter') && !S.overlay) {
    e.preventDefault();
    const unit = current();
    if (unit && unit.team === 'hero' && (S.phase === 'move' || S.phase === 'act')) endTurn();
  }
});

// ---------- screenshot states (?shot=…) & opening ----------

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
}
function setOrder(first) {
  S.order = [first, ...S.units.filter((u) => u.alive && u !== first)
    .sort((a, b) => b.speed - a.speed || (a.team === 'hero' ? -1 : 1))];
  S.turnIdx = 0;
}
const byName = (name) => S.units.find((u) => u.name === name);

const shot = params.get('shot');
startMap(0, false);
if (shot === 'battle') {
  S.frozen = true; S.round = 3;
  // mid-battle at the ford: Sable on the hill, foes pressing the bridge
  place(byName('Wren'), 7, 5, 17); place(byName('Sable'), 4, 1, 20);
  place(byName('Miren'), 4, 6, 21); place(byName('Orin'), 6, 6, 14);
  place(byName('Bram'), 8, 5, 24);
  const foes = S.units.filter((u) => u.team === 'foe');
  place(foes[0], 7, 3, 13); place(foes[1], 5, 2, 26); place(foes[2], 7, 2, 18);
  place(foes[3], 9, 4, 21); place(foes[4], 3, 2, 19); place(foes[5], 6, 0, 11);
  byName('Bram').level = 2; byName('Sable').level = 2;
  setOrder(byName('Sable'));
  S.phase = 'move'; S.reachable = reachableTiles(byName('Sable'));
  S.hover = { x: 5, y: 2 };
  S.log = ['Bram holds the bridgehead against the Brute.', 'Orin\'s ember splash burns two raiders.',
           'Sable takes the hill — her bow reaches further now.', 'Sable\'s turn — move 4, Archer range 2–3.'];
  banner('', 0);
} else if (shot === 'ember') {
  S.frozen = true; S.round = 4;
  place(byName('Wren'), 4, 4, 12); place(byName('Sable'), 4, 5, 16);
  place(byName('Miren'), 5, 6, 9); place(byName('Orin'), 6, 4, 18);
  place(byName('Bram'), 8, 4, 21);
  const foes = S.units.filter((u) => u.team === 'foe');
  place(foes[0], 7, 3, 15); place(foes[1], 6, 2, 24); place(foes[2], 8, 2, 18);
  place(foes[3], 8, 3, 10); place(foes[4], 3, 2, 19); place(foes[5], 6, 0, 11);
  byName('Orin').level = 2;
  setOrder(byName('Orin'));
  S.phase = 'act'; S.movedFrom = { x: 5, y: 5 };
  S.hover = { x: 7, y: 3 };
  floater(7, 3, '12', '#ffffff', 25); floater(8, 3, '6', '#ffb26b', 21); floater(4, 4, '+12', '#7fe8a0', 24);
  S.log = ['Miren mends Wren for 12.', 'The Hexer curses Bram for 5.', 'Orin\'s turn — the raiders are clustered…'];
  banner('', 0);
} else if (shot === 'keep') {
  startMap(1, true);
  S.frozen = true; S.round = 4;
  S.heroes.forEach((h) => { h.level = 2; h.maxHp += 4; h.atk += 2; h.def += 1; });
  place(byName('Wren'), 2, 4, 19); place(byName('Sable'), 2, 5, 20);
  place(byName('Miren'), 4, 6, 17); place(byName('Orin'), 6, 5, 13);
  place(byName('Bram'), 5, 4, 27);
  const foes = S.units.filter((u) => u.team === 'foe');
  place(foes[0], 5, 1, 38); place(foes[1], 4, 2, 30); place(foes[2], 6, 2, 22);
  place(foes[3], 3, 1, 18); place(foes[4], 7, 1, 12);
  place(foes[5], 2, 3, 15); place(foes[6], 8, 3, 21);
  setOrder(byName('Bram'));
  S.phase = 'move'; S.reachable = reachableTiles(byName('Bram'));
  S.hover = { x: 5, y: 2 };
  S.log = ['Vex watches from his keep, waiting.', 'Sable\'s arrow finds the Hexer for 8.',
           'Bram\'s turn — move 4, Knight range 1–1.'];
  banner('', 0);
} else if (shot === 'victory') {
  startMap(1, true);
  S.frozen = true; S.round = 9;
  S.heroes.forEach((h, i) => { h.level = 3; h.maxHp += 8; h.atk += 4; h.def += 2; place(h, 3 + i, 3, [19, 23, 16, 21, 29][i]); });
  for (const foe of S.units.filter((u) => u.team === 'foe')) { foe.alive = false; foe.hp = 0; foe.fade = 0; }
  S.stats = { kills: 13, fallen: 0, rounds: 17 };
  S.overlay = 'victory'; S.phase = 'over';
  banner('', 0);
} else {
  S.overlay = 'help';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
