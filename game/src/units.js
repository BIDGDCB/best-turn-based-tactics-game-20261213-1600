// The companies of Ashen Vale: five banner-bearers against the Ember Court.
// Every class is a different tactical question — the Knight holds a tile, the
// Archer owns the space two tiles out, the Mage punishes a crowd, the Cleric
// buys time, and the Scout is everywhere at once. Terrain answers back:
// forest hides, hills extend a bow, water says no, and a keep mends its holder.

export const CLASSES = {
  knight:  { name: 'Knight',   hp: 30, atk: 10, def: 5, move: 4, range: [1, 1], speed: 5,  colour: '#4a7fc9', accent: '#dbe9fb', role: 'Holds the line. Counterattacks hard.' },
  archer:  { name: 'Archer',   hp: 20, atk: 9,  def: 2, move: 4, range: [2, 3], speed: 8,  colour: '#57a05a', accent: '#e2f2d8', role: 'Range 2–3. Hills stretch the bow.' },
  mage:    { name: 'Mage',     hp: 18, atk: 12, def: 1, move: 4, range: [1, 2], speed: 6,  colour: '#8b5cc7', accent: '#ecdefc', role: 'Ember splash: hits the tile and its neighbours.' },
  cleric:  { name: 'Cleric',   hp: 21, atk: 6,  def: 3, move: 4, range: [1, 2], speed: 7,  colour: '#d9a441', accent: '#fdf0d2', role: 'Heals an ally for 12 within 2 tiles, or smites.' },
  scout:   { name: 'Scout',    hp: 22, atk: 8,  def: 2, move: 6, range: [1, 1], speed: 10, colour: '#3aa6a0', accent: '#d7f2ef', role: 'Six tiles a turn. First to act, hard to pin.' },
  brute:   { name: 'Brute',    hp: 32, atk: 11, def: 3, move: 3, range: [1, 1], speed: 4,  colour: '#b04a3a', accent: '#f6d9d2', role: 'Slow, enormous, and walking at you.' },
  raider:  { name: 'Raider',   hp: 21, atk: 9,  def: 2, move: 5, range: [1, 1], speed: 9,  colour: '#c46a35', accent: '#f9e3d3', role: 'Fast blades that hunt your back line.' },
  hexer:   { name: 'Hexer',    hp: 18, atk: 11, def: 1, move: 4, range: [1, 2], speed: 6,  colour: '#7a3b5e', accent: '#f2dbe8', role: 'Curses from two tiles. Fragile up close.' },
  warlord: { name: 'Warlord',  hp: 44, atk: 14, def: 6, move: 4, range: [1, 1], speed: 7,  colour: '#8e2434', accent: '#f6cfd6', role: 'Vex the Ember Warlord. End him to end it.' },
};

export const TERRAIN = {
  '.': { name: 'Plain',  cost: 1, def: 0, evade: 0,  note: 'Open ground.' },
  'R': { name: 'Road',   cost: 1, def: 0, evade: 0,  note: 'The old vale road.' },
  'F': { name: 'Forest', cost: 2, def: 2, evade: 20, note: '+2 DEF, +20 evade. Slow going.' },
  'H': { name: 'Hill',   cost: 2, def: 1, evade: 10, note: '+1 DEF. Bows and spells reach +1.' },
  'K': { name: 'Keep',   cost: 1, def: 3, evade: 10, note: '+3 DEF and mends 4 HP a round.' },
  'B': { name: 'Bridge', cost: 1, def: 0, evade: 0,  note: 'One way across. Hold it.' },
  '~': { name: 'River',  cost: 99, def: 0, evade: 0, note: 'Nobody crosses here.' },
};

let nextId = 1;
export function makeUnit(cls, team, name, x, y, level = 1) {
  const base = CLASSES[cls];
  const bonus = level - 1;
  return {
    id: nextId++, cls, team, name, x, y, level,
    maxHp: base.hp + bonus * 4, hp: base.hp + bonus * 4,
    atk: base.atk + bonus * 2, def: base.def + Math.floor(bonus * 1.5),
    move: base.move, range: [...base.range], speed: base.speed,
    xp: 0, acted: false, alive: true,
    drawX: x, drawY: y, lunge: 0, flash: 0, fade: 1,
  };
}

export const HEROES = [
  ['scout',  'Wren'],
  ['archer', 'Sable'],
  ['cleric', 'Miren'],
  ['mage',   'Orin'],
  ['knight', 'Bram'],
];
