// Two maps, one campaign. Millbrook Ford teaches the ground: a river, one
// bridge, forest to hide in and a hill for the bow. The Ember Keep then asks
// everything at once, with Vex the Warlord on his own keep tile at the top.
//
// Legend: . plain   R road   F forest   H hill   K keep   B bridge   ~ river

export const MAPS = [
  {
    name: 'Map 1 · Millbrook Ford',
    objective: 'Defeat the Ember raiding party (6 foes)',
    rows: [
      '..F....F..',
      '.F..H...F.',
      '....RR....',
      'FF..RR..H.',
      '~~~~~~~~B~',
      '.F..RR....',
      '..H.RR.FF.',
      '....RR....',
    ],
    heroes: [[3, 7], [5, 7], [4, 6], [6, 6], [5, 5]],
    foes: [
      ['raider', 'Raider', 2, 2], ['brute', 'Brute', 5, 1], ['hexer', 'Hexer', 7, 2],
      ['raider', 'Raider', 8, 3], ['brute', 'Brute', 4, 2], ['hexer', 'Hexer', 6, 0],
    ],
  },
  {
    name: 'Map 2 · The Ember Keep',
    objective: 'Defeat Vex the Warlord and his court (7 foes)',
    rows: [
      'F...KK...F',
      '..F.KK.F..',
      '.H..RR..H.',
      '..F.RR.F..',
      '.F..RR..F.',
      '..H.RR.H..',
      '.F..RR..F.',
      '....RR....',
    ],
    heroes: [[3, 7], [5, 7], [4, 6], [6, 6], [5, 5]],
    foes: [
      ['warlord', 'Vex', 5, 1], ['brute', 'Brute', 4, 2], ['brute', 'Brute', 6, 2],
      ['hexer', 'Hexer', 3, 1], ['hexer', 'Hexer', 7, 1],
      ['raider', 'Raider', 2, 3], ['raider', 'Raider', 8, 3],
    ],
  },
];

export const COLS = 10;
export const ROWS = 8;
