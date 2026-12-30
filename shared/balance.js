/**
 * Every number in the game, in one place. The server and the client import the same
 * file, so what the HUD shows is what the server pays.
 *
 * The loop: rolling over the rice field grows your sushi -> throw it down the track: the
 * further it gets, the more each grain is worth -> Cash buys better rice and pet eggs ->
 * the gym makes you stronger, so you throw further -> rebirth for three times the Power.
 */

export const DAY_MS = 24 * 60 * 60 * 1000
/** The UTC day `now` falls on. */
export const dayNumber = (now) => Math.floor(now / DAY_MS)

// --- Levels -----------------------------------------------------------------------

/** The level a rebirth takes, and as high as you get before it: 20, 35, 50... */
export const levelCap = (rebirths) => 20 + 15 * Math.max(0, rebirths)

/** XP from each level to the next: 13.6% more each time, so each rebirth takes a little longer. */
export const xpForLevel = (level) => Math.floor(12 * 1.136 ** (level - 1))

// --- Rolling ----------------------------------------------------------------------

/** Metres of fresh rice to each push of the sushi, and the XP one gives. */
export const PUSH_METRES = 1.35
export const PUSH_XP = 1
/** Rice you've rolled up is back after this long (s). */
export const REGROW = 3
/** Metres a second on foot. */
export const WALK_SPEED = 12

/** How big a sushi with `rice` grains on it is: its radius, in metres. */
export const rollRadius = (rice) => (rice > 0 ? Math.min(5.2, 0.75 + 0.5 * Math.log(1 + rice / 14)) : 0)

/**
 * The rice on the shelves, in order. `add` is how many grains a push rolls up; `price` is
 * Cash. `color` is the grains', `dark` what shows between them, `fleck` a few odd ones out.
 */
export const RICES = [
  { id: 'white', name: 'White Rice', add: 1, price: 0, color: '#fffaf0', dark: '#dcc9a4', fleck: '#ffffff' },
  { id: 'red', name: 'Red Rice', add: 2, price: 200, color: '#ec4a3c', dark: '#8c1a1c', fleck: '#ff7a5e' },
  { id: 'black', name: 'Black Rice', add: 5, price: 4000, color: '#7a3a9c', dark: '#2f1142', fleck: '#9a58bd' },
  { id: 'mixed', name: 'Mixed Rice', add: 10, price: 80000, color: '#f6e2c0', dark: '#8a5a34', fleck: '#7d2f3c' },
  { id: 'matcha', name: 'Matcha Rice', add: 30, price: 1500000, color: '#b9d86a', dark: '#5f7d28', fleck: '#dcf09a' },
  { id: 'sakura', name: 'Sakura Rice', add: 80, price: 25000000, color: '#ffa9cf', dark: '#c2558a', fleck: '#ffe0ee' },
  { id: 'sesame', name: 'Sesame Rice', add: 200, price: 400000000, color: '#f7f3e6', dark: '#8d8570', fleck: '#2a2a30' },
  { id: 'ocean', name: 'Ocean Rice', add: 600, price: 8000000000, color: '#4fc3f7', dark: '#1565a8', fleck: '#c9f3ff' },
  { id: 'lava', name: 'Lava Rice', add: 1800, price: 200000000000, color: '#ff8a1f', dark: '#8f1d08', fleck: '#ffe45c' },
  { id: 'crystal', name: 'Crystal Rice', add: 5000, price: 2e12, color: '#cfe6ff', dark: '#6d93cf', fleck: '#ffffff' },
  { id: 'galaxy', name: 'Galaxy Rice', add: 15000, price: 3e13, color: '#8d5bff', dark: '#1d1050', fleck: '#ff8df0' },
  { id: 'golden', name: 'Golden Rice', add: 50000, price: 5e14, color: '#ffd93b', dark: '#b5720c', fleck: '#fff6b0' },
]
export const RICE_INDEX = Object.fromEntries(RICES.map((r, i) => [r.id, i]))
export const riceById = (id) => RICES[RICE_INDEX[id] ?? 0]

// --- Throwing ---------------------------------------------------------------------

/** The track: ten zones of so many metres each. A grain sells for `mult` Cash in each. */
export const ZONE_METRES = 150
export const ZONES = [
  { id: 'cucumber', name: 'Cucumber', mult: 1, color: '#7ed83a' },
  { id: 'crab', name: 'Crab Stick', mult: 3, color: '#ff5a5f' },
  { id: 'tamago', name: 'Tamago', mult: 10, color: '#ffd62e' },
  { id: 'avocado', name: 'Avocado', mult: 30, color: '#b4dc4e' },
  { id: 'salmon', name: 'Salmon', mult: 80, color: '#ff9156' },
  { id: 'shrimp', name: 'Shrimp', mult: 200, color: '#ffb3a0' },
  { id: 'unagi', name: 'Unagi', mult: 500, color: '#c0703a' },
  { id: 'tuna', name: 'Tuna', mult: 1200, color: '#e23a5c' },
  { id: 'wagyu', name: 'Wagyu', mult: 3000, color: '#d9647a' },
  { id: 'caviar', name: 'Gold Caviar', mult: 10000, color: '#ffcf33' },
]
export const TRACK_METRES = ZONE_METRES * ZONES.length
/** The zone a throw of `metres` ends in. */
export const zoneAt = (metres) => Math.min(ZONES.length - 1, Math.max(0, Math.floor(metres / ZONE_METRES)))

export const BASE_POWER = 100
/** From here on the meter counts as PERFECT! and nothing is lost. */
export const PERFECT = 0.92
/** Now and then a rich man comes to the feast, and what the sushi sold for becomes this many times as much. */
export const RICH = { chance: 0.1, pays: 1.5 }
/**
 * How far `power` throws, in metres. `timing` is how well the meter was stopped, 0 to 1: the
 * worst still gets half as far as a perfect one.
 */
export function throwMetres(power, timing) {
  const best = 120 + 62 * Math.log(Math.max(BASE_POWER, power) / BASE_POWER)
  const t = timing >= PERFECT ? 1 : Math.max(0, timing) / PERFECT
  return Math.min(TRACK_METRES - 1, Math.round(best * (0.5 + 0.5 * t)))
}

// --- The gym ----------------------------------------------------------------------

/** Seconds between two pushes at the gym, and the Power each gives on the first cart. */
export const TRAIN_INTERVAL = 0.4
export const TRAIN_POWER = 2
/** Every rebirth makes a push worth this many times as much. */
export const REBIRTH_POWER = 3
export const rebirthMultiplier = (rebirths) => REBIRTH_POWER ** Math.max(0, rebirths)

/** The carts, along the lobby's east side. They open with rebirths. */
export const CARTS = [
  { mult: 1, rebirths: 0, color: '#58d63a' },
  { mult: 4, rebirths: 1, color: '#22dcf0' },
  { mult: 10, rebirths: 3, color: '#b04df5' },
  { mult: 20, rebirths: 5, color: '#1fd39a' },
  { mult: 50, rebirths: 7, color: '#ffd21f' },
  { mult: 150, rebirths: 9, color: '#ff4fc0' },
]

/**
 * Bubbles float by while you train; popping one multiplies your Power for a few seconds.
 * `weight` is how often each kind comes up.
 */
export const BUBBLES = [
  { id: 'green', mult: 1.5, seconds: 8, weight: 60 },
  { id: 'blue', mult: 2, seconds: 8, weight: 30 },
  { id: 'rainbow', mult: 5, seconds: 4, weight: 10 },
]
/** A new bubble this many seconds after the last (at least, at most), up for BUBBLE_LIFE. */
export const BUBBLE_EVERY = [5, 8]
export const BUBBLE_LIFE = 5

// --- Pets -------------------------------------------------------------------------

/** How many pets walk with you; how many different ones you can own is all of them. */
export const PET_SLOTS = 3
/** Each more of the same pet makes it this much stronger, up to PET_STARS copies. */
export const PET_STARS = 5

/**
 * Little sushi animals. `bonus` is the extra rice one brings (0.1 = +10%). How they look:
 * `body` colour, `top` what lies on them, `ears` which kind.
 */
export const PETS = [
  { id: 'ricecat', name: 'Rice Cat', bonus: 0.1, body: '#fffaf0', top: '#ff9156', ears: 'cat' },
  { id: 'norimouse', name: 'Nori Mouse', bonus: 0.15, body: '#3c4a44', top: '#fffaf0', ears: 'round' },
  { id: 'tamagopup', name: 'Tamago Pup', bonus: 0.25, body: '#ffd62e', top: '#23332c', ears: 'dog' },
  { id: 'peabunny', name: 'Pea Bunny', bonus: 0.3, body: '#a7dd55', top: '#fffaf0', ears: 'bunny' },
  { id: 'crabcub', name: 'Crab Cub', bonus: 0.45, body: '#ff5a5f', top: '#ffffff', ears: 'round' },
  { id: 'avofrog', name: 'Avo Frog', bonus: 0.7, body: '#8fc63d', top: '#8a5a34', ears: 'round' },
  { id: 'cloudlamb', name: 'Cloud Lamb', bonus: 0.8, body: '#ffffff', top: '#ffc2dd', ears: 'dog' },
  { id: 'salmonfox', name: 'Salmon Fox', bonus: 1.2, body: '#ff8748', top: '#ffffff', ears: 'cat' },
  { id: 'unaginewt', name: 'Unagi Drake', bonus: 2, body: '#8a4a24', top: '#ffcf33', ears: 'horn' },
  { id: 'rainbunny', name: 'Rainbow Bunny', bonus: 2.5, body: '#ff8df0', top: '#5fd8ff', ears: 'bunny' },
  { id: 'starbear', name: 'Star Bear', bonus: 4, body: '#6a4cff', top: '#ffe45c', ears: 'round' },
  { id: 'goldragon', name: 'Golden Dragon', bonus: 8, body: '#ffcf33', top: '#ff4a3c', ears: 'horn' },
]
export const PET_INDEX = Object.fromEntries(PETS.map((p, i) => [p.id, i]))
export const petById = (id) => PETS[PET_INDEX[id]]

/** The eggs, and how likely (in a hundred) each pet is to be in one. */
export const EGGS = [
  { id: 'rice', name: 'Rice Egg', price: 750, color: '#fffaf0', spot: '#ffd9a8', pets: [['ricecat', 50], ['norimouse', 35], ['tamagopup', 15]] },
  { id: 'matcha', name: 'Matcha Egg', price: 200000, color: '#b9e06a', spot: '#6d9a2c', pets: [['peabunny', 55], ['crabcub', 33], ['avofrog', 12]] },
  { id: 'cloud', name: 'Cloud Egg', price: 200000000, color: '#eaf6ff', spot: '#8fd0ff', pets: [['cloudlamb', 60], ['salmonfox', 32], ['unaginewt', 8]] },
  { id: 'rainbow', name: 'Rainbow Egg', price: 3e11, color: '#ff8df0', spot: '#5fd8ff', pets: [['rainbunny', 65], ['starbear', 30], ['goldragon', 5]] },
]

// --- Hats -------------------------------------------------------------------------

/**
 * Funny hats, worn on top of whatever is on your head. Only for show, so the last ones are
 * for showing off. How they look is in client/src/game/avatar/hats.js.
 */
export const HATS = [
  { id: 'banana', name: 'Banana', price: 1000, line: 'Slippery on top as well now.' },
  { id: 'roll', name: 'Toilet Roll', price: 10000, line: 'The other kind of roll.' },
  { id: 'plunger', name: 'Plunger', price: 80000, line: 'It just got stuck there.' },
  { id: 'duck', name: 'Rubber Duck', price: 600000, line: 'Quack. The boss of the bath.' },
  { id: 'chicken', name: 'Chicken', price: 1e7, line: 'It thinks you are its egg.' },
  { id: 'cone', name: 'Traffic Cone', price: 2e8, line: 'Careful: wide sushi.' },
  { id: 'burger', name: 'Burger', price: 1e10, line: 'Do not tell the sushi.' },
  { id: 'toilet', name: 'Golden Toilet', price: 1e12, line: 'The real throne.' },
]
export const HAT_IDS = HATS.map((h) => h.id)

// --- Rewards ----------------------------------------------------------------------

/*
 * Cash given away is worth `throws` of the best throw you've ever made, and never less than
 * `cash`: a present stays one however far you've got (logic.js cashOf).
 */

const MINUTE = 60 * 1000

/** Seven days in a row; missing one starts again from day 1. */
export const DAILY_REWARDS = [
  { cash: 250, throws: 1 },
  { cash: 1000, throws: 2, boost: 'rice', ms: 5 * MINUTE },
  { cash: 2500, throws: 2.5 },
  { cash: 5000, throws: 3, boost: 'power', ms: 10 * MINUTE },
  { cash: 10000, throws: 4 },
  { cash: 25000, throws: 5, boost: 'cash', ms: 10 * MINUTE },
  { cash: 100000, throws: 10, boost: 'rice', ms: 30 * MINUTE, tag: 'JACKPOT!' },
]

/** The FREE! gift: one more every few minutes played this visit. */
export const PLAYTIME_REWARDS = [
  { minutes: 1, icon: 'cash', grant: { cash: 100, throws: 0.4 } },
  { minutes: 3, label: 'x2 Rice 3 min', icon: 'rice', grant: { boost: 'rice', ms: 3 * MINUTE } },
  { minutes: 6, label: 'x2 Power 3 min', icon: 'power', grant: { boost: 'power', ms: 3 * MINUTE } },
  { minutes: 10, icon: 'cash', grant: { cash: 1000, throws: 1 } },
  { minutes: 15, label: 'x2 Cash 5 min', icon: 'cash', grant: { boost: 'cash', ms: 5 * MINUTE } },
  { minutes: 25, icon: 'cash', grant: { cash: 5000, throws: 2 } },
  { minutes: 40, label: 'x2 Power 10 min', icon: 'power', grant: { boost: 'power', ms: 10 * MINUTE } },
  { minutes: 60, icon: 'cash', grant: { cash: 25000, throws: 5 } },
]

/**
 * You keep training while you're away: `share` of what your best cart would have paid, for
 * up to `most` ms, once you've been gone for `least`.
 */
export const AWAY = { least: 10 * MINUTE, most: 8 * 60 * MINUTE, share: 0.05 }

// --- For sale ---------------------------------------------------------------------

/** What the shop sells besides rice and eggs, by sku. All of it for Cash. */
export const PRODUCTS = {
  auto_roll: { name: 'Auto Roll', blurb: 'Rolls the field by itself, forever', icon: 'auto', price: 15000, grant: { pass: 'autoRoll' } },
  rice_x2: { name: 'x2 Rice', blurb: 'Twice the rice from every push, forever', icon: 'rice', price: 150000, grant: { pass: 'riceX2' } },
  power_x2: { name: 'x2 Power', blurb: 'Twice the Power at the gym, forever', icon: 'power', price: 2000000, grant: { pass: 'powerX2' } },
  cash_x2: { name: 'x2 Cash', blurb: 'Twice the Cash from every throw, forever', icon: 'cash', price: 20000000, grant: { pass: 'cashX2' } },
  auto_bubbles: { name: 'Auto Bubbles', blurb: 'Pops every bubble at the gym, even AFK!', icon: 'bubble', price: 200000000, grant: { pass: 'autoBubbles' } },
  ...Object.fromEntries(HATS.map((h) => [`hat_${h.id}`, { name: h.name, blurb: h.line, icon: `hat:${h.id}`, price: h.price, grant: { hat: h.id } }])),
}

/** Every permanent unlock a product can turn on. */
export const PASSES = [...new Set(Object.values(PRODUCTS).map((p) => p.grant.pass).filter(Boolean))]

/** Rewarded ads (Bloxity), in the shop. */
export const AD_REWARDS = {
  'rice-boost': { label: 'x2 Rice 3 min', icon: 'rice', grant: { boost: 'rice', ms: 3 * MINUTE }, cooldownMs: 3 * MINUTE },
  'cash-boost': { label: 'x2 Cash 3 min', icon: 'cash', grant: { boost: 'cash', ms: 3 * MINUTE }, cooldownMs: 3 * MINUTE },
}
export const BOOSTS = ['rice', 'cash', 'power']

// --- Tutorial ---------------------------------------------------------------------

/** Grains a new player rolls up before their first throw. */
export const FIRST_ROLL = 50
/** ...and this many pushes on the treadmill, and it's over. */
export const FIRST_PUSHES = 8
/**
 * The guide for new players, once. `event` is what completes each step (session.js). Doing
 * an `ahead` one early skips the guide on to there: it never asks for what's been done.
 */
export const TUTORIAL = [
  { id: 'roll', text: 'Roll your sushi', event: 'rolled' },
  { id: 'throw', text: 'Throw to sell your sushi', event: 'thrown', ahead: true },
  { id: 'buy', text: 'Buy better rice', event: 'unlock', ahead: true },
  { id: 'train', text: 'Train to throw further', event: 'trained' },
]
