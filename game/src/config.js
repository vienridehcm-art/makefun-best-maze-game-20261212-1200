// Lantern Atlas — catalogue data: the 6 realms, their 36 named mazes, the 9 route-changing
// tools, the 6 foes and traps, the 4 modes and the 24 feats. Every count the title screen
// and the README advertise is counted from these lists, so the numbers cannot drift apart.

export const GAME_TITLE = 'LANTERN ATLAS';
export const GAME_TAGLINE = '36 mazes · 6 realms · 9 tools · 6 foes & traps · 108 stars · 4 modes';

export const REALMS = [
  { name: 'Emberwood', sub: 'Lantern paths under the pines', wall: '#1d5c4d', wallTop: '#2e8a6e', floorA: '#f2e3bb', floorB: '#e8d5a4', fog: '#122b26', accent: '#ffb340', sky: '#0d2b24' },
  { name: 'Sunken Chapel', sub: 'Blue stone, drowned bells', wall: '#274b73', wallTop: '#3a6ea3', floorA: '#dfe9e4', floorB: '#cbdcd6', fog: '#14283d', accent: '#ffd166', sky: '#0e2238' },
  { name: 'Thornwild', sub: 'Hedges that watch you back', wall: '#2f5d2a', wallTop: '#47873c', floorA: '#f4e8c1', floorB: '#e9d9a8', fog: '#1a3016', accent: '#ffcf4d', sky: '#152b12' },
  { name: 'Clockvault', sub: 'Brass gears and locked hours', wall: '#5a3d6e', wallTop: '#7d5596', floorA: '#efe0c8', floorB: '#e2cda9', fog: '#2b1d38', accent: '#ffc857', sky: '#20142e' },
  { name: 'Frostcrypt', sub: 'Ice halls, thin lantern light', wall: '#33627a', wallTop: '#4d8bab', floorA: '#eef6f8', floorB: '#d9eaf0', fog: '#1a3442', accent: '#ffb340', sky: '#102733' },
  { name: 'Starspire', sub: 'The last climb to the beacon', wall: '#3d2c6e', wallTop: '#5b439c', floorA: '#f3e7c9', floorB: '#e6d3ab', fog: '#1e1740', accent: '#ffd166', sky: '#171233' },
];

// Six named mazes per realm. Seeds are fixed, so every campaign maze is the same
// hand-checked layout for every player; size and feature counts grow by realm.
const MAZE_NAMES = [
  ['First Lantern', 'Pine Gate', 'Ember Steps', 'Two Keys Hollow', 'The Long Hedge', 'Emberwood Heart'],
  ['Wet Bell', 'Nave of Echoes', 'Portal Fonts', 'Spike Psalm', 'The Drowned Door', 'Chapel Deep'],
  ['Thorn Arch', 'Sentinel Row', 'Pickaxe Thicket', 'Briar Crossroads', 'The Watching Hedge', 'Thornwild Crown'],
  ['Minute Hand', 'Lever Gallery', 'Crumble Vault', 'Gate of Hours', 'The Brass Maze', 'Clockvault Core'],
  ['Thin Ice', 'Wraith Corridor', 'Fog Hollow', 'Turret Gallery', 'The Frozen Lock', 'Frostcrypt Throne'],
  ['Star Stair', 'Beacon Approach', 'All the Tools', 'Wraith and Wisp', 'The Final Lock', 'Starspire Beacon'],
];

export const LEVELS = [];
for (let realm = 0; realm < 6; realm++) {
  for (let slot = 0; slot < 6; slot++) {
    const index = realm * 6 + slot;
    LEVELS.push({
      index,
      realm,
      slot,
      name: MAZE_NAMES[realm][slot],
      seed: 12012026 + index * 7919,
      cols: 15 + realm * 2 + (slot % 3 === 2 ? 2 : 0),
      rows: 11 + Math.floor((realm + slot) / 2) * 2,
      doors: index === 0 ? 0 : (realm >= 3 && slot >= 3 ? 2 : 1),
      gems: 3 + realm + (slot >= 4 ? 1 : 0),
      portalPairs: realm >= 1 ? (realm >= 4 && slot >= 3 ? 2 : 1) : 0,
      spikes: realm >= 1 ? 2 + realm + slot : 0,
      sentinels: realm >= 2 ? 1 + Math.floor((realm + slot) / 3) : 0,
      crumbles: realm >= 3 ? 3 + slot : 0,
      levers: realm >= 3 ? 1 : 0,
      wraiths: realm >= 4 ? 1 + (slot >= 4 ? 1 : 0) : 0,
      wisps: realm >= 4 ? 1 + (realm === 5 ? 1 : 0) : 0,
      turrets: realm >= 4 && slot >= 2 ? 1 + (realm === 5 && slot >= 4 ? 1 : 0) : 0,
    });
  }
}

export const TOOLS = [
  { id: 'key', name: 'Brass Key & Locked Door', key: 'walk into door', blurb: 'Find the key, open the barred way' },
  { id: 'lantern', name: 'Lantern & Oil', key: 'always lit', blurb: 'Light fills the map as you walk' },
  { id: 'thread', name: 'Breadcrumb Thread', key: 'auto trail', blurb: 'Your last steps stay marked in gold' },
  { id: 'pickaxe', name: 'Pickaxe', key: 'F / click wall', blurb: 'Break one wall, make your own shortcut' },
  { id: 'portal', name: 'Portal Pair', key: 'step in', blurb: 'Twin rings swap you across the maze' },
  { id: 'lever', name: 'Lever & Gate', key: 'step on lever', blurb: 'Throw the lever, swing the iron gate' },
  { id: 'compass', name: 'Compass Hint', key: 'Q', blurb: 'Glow the next steps toward the way out' },
  { id: 'boots', name: 'Swift Boots', key: 'pick up', blurb: 'Run the corridors at double pace' },
  { id: 'shield', name: 'Aegis Shield', key: 'pick up', blurb: 'One hit breaks the shield, not you' },
];

export const FOES = [
  { id: 'sentinel', name: 'Patrol Sentinel', blurb: 'Walks a fixed beat between two posts' },
  { id: 'wraith', name: 'Chaser Wraith', blurb: 'Hunts you through the corridors' },
  { id: 'spike', name: 'Spike Trap', blurb: 'Rises and falls on a steady beat' },
  { id: 'crumble', name: 'Crumbling Floor', blurb: 'Drops away behind you, then mends' },
  { id: 'wisp', name: 'Fog Wisp', blurb: 'Drifts close and dims your lantern' },
  { id: 'turret', name: 'Arrow Turret', blurb: 'Looses bolts down the corridor' },
];

export const MODES = [
  { id: 'campaign', name: 'CAMPAIGN', blurb: '36 named mazes in 6 realms · earn 108 stars' },
  { id: 'endless', name: 'ENDLESS DEPTHS', blurb: 'A new maze every depth · how deep can you go?' },
  { id: 'trial', name: 'TIME TRIAL', blurb: 'Beat the par clock or the lantern dies' },
  { id: 'daily', name: 'DAILY MAZE', blurb: 'One great maze, seeded by today\u2019s date' },
];

export const FEATS = [
  'First Steps', 'First Key Turned', 'First Door Opened', 'First Gem', 'Gem Hoarder (10)',
  'Wall Breaker', 'Portal Walker', 'Lever Thrower', 'Compass Reader', 'Swift Boots Worn',
  'Shield Bearer', 'Untouched Run', 'All Gems in a Maze', 'Under Par', 'Three-Star Maze',
  'Realm Cleared', 'Half the Atlas', 'The Whole Atlas', 'Depth 3', 'Depth 5',
  'Trial Beaten', 'Daily Done', 'Map Maker (90%)', 'Marathon (1000 steps)',
];

export const KEY_COLORS = [
  { name: 'gold', main: '#f5b301', dark: '#9a6b00' },
  { name: 'ruby', main: '#e63950', dark: '#8f1d30' },
  { name: 'azure', main: '#2e9be6', dark: '#175a86' },
];

export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 16, y: 84, w: 884, h: 556 };
export const PANEL = { x: 916, y: 84, w: 348, h: 620 };
