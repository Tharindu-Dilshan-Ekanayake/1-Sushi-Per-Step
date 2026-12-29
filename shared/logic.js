import {
  AD_REWARDS,
  AWAY,
  BASE_POWER,
  BOOSTS,
  CARTS,
  DAILY_REWARDS,
  DAY_MS,
  dayNumber,
  EGGS,
  HAT_IDS,
  levelCap,
  PASSES,
  PET_INDEX,
  PET_SLOTS,
  PET_STARS,
  petById,
  PLAYTIME_REWARDS,
  PRODUCTS,
  PUSH_XP,
  RICE_INDEX,
  RICH,
  riceById,
  RICES,
  rebirthMultiplier,
  throwMetres,
  TRAIN_INTERVAL,
  TRAIN_POWER,
  TUTORIAL,
  xpForLevel,
  zoneAt,
  ZONES,
} from './balance.js'
import { formatNumber } from './format.js'
import { earned } from './knobs.js'
import { cleanQuests, noQuests, QUEST_BONUS, QUEST_THROWS, rollQuests } from './quests.js'

/**
 * The rules, as functions over a player's profile (a plain JSON object). Mutating
 * functions change the profile in place and return a small result.
 *
 * `session` is the per-connection state that is never saved.
 */

/** Saves from before version 3 are the centipede game's: nothing in them fits this one. */
export const PROFILE_VERSION = 3

export function createProfile(id, name) {
  return {
    v: PROFILE_VERSION,
    id,
    name,
    level: 1,
    /** Towards the next level; starts again from 0 each level. */
    xp: 0,
    power: BASE_POWER,
    cash: 0,
    rebirths: 0,
    /** Grains on the sushi you're pushing; 0 = no sushi. */
    rice: 0,
    /** The rices owned, and the one rolled. */
    rices: ['white'],
    using: 'white',
    /** How many of each pet you've hatched, and the ones walking with you. */
    pets: {},
    team: [],
    /** The hats owned, and the one worn ('' = none). */
    hats: [],
    hat: '',
    passes: {},
    /** When each boost runs out (ms since 1970). */
    boosts: { rice: 0, cash: 0, power: 0 },
    /** Daily rewards: how many days in a row were claimed, and the last day it was. */
    daily: { streak: 0, day: -1 },
    /** Today's quests and how far along they are (quests.js). */
    quests: noQuests(),
    tutorialStep: 0,
    /** `best` is the furthest throw in metres, `bestPay` the most one has paid before any boost. */
    stats: { totalCash: 0, totalRice: 0, playtime: 0, throws: 0, best: 0, bestPay: 0, hatched: 0 },
    lastSeen: 0,
  }
}

const whole = (n, min = 0) => (Number.isFinite(n) ? Math.max(min, Math.floor(n)) : min)

/** Fills in anything missing from a partial save. Never throws. */
export function normalizeProfile(raw, id, name) {
  const base = createProfile(id, name)
  if (!raw || typeof raw !== 'object' || raw.v !== PROFILE_VERSION) return base
  const p = { ...base, id, name: name || raw.name || base.name }
  p.rebirths = whole(raw.rebirths)
  p.level = Math.min(levelCap(p.rebirths), whole(raw.level, 1))
  p.xp = Math.min(whole(raw.xp), xpForLevel(p.level) - 1)
  p.power = whole(raw.power, BASE_POWER)
  p.cash = whole(raw.cash)
  p.rice = whole(raw.rice)
  p.rices = RICES.map((r) => r.id).filter((r) => r === 'white' || (Array.isArray(raw.rices) && raw.rices.includes(r)))
  p.using = p.rices.includes(raw.using) ? raw.using : 'white'
  p.pets = Object.fromEntries(Object.entries(raw.pets && typeof raw.pets === 'object' ? raw.pets : {}).filter(([k, n]) => Object.hasOwn(PET_INDEX, k) && whole(n) > 0).map(([k, n]) => [k, whole(n)]))
  p.team = [...new Set(Array.isArray(raw.team) ? raw.team : [])].filter((k) => p.pets[k]).slice(0, PET_SLOTS)
  p.hats = HAT_IDS.filter((h) => Array.isArray(raw.hats) && raw.hats.includes(h))
  p.hat = p.hats.includes(raw.hat) ? raw.hat : ''
  p.passes = Object.fromEntries(PASSES.filter((pass) => raw.passes?.[pass] === true).map((pass) => [pass, true]))
  p.boosts = Object.fromEntries(BOOSTS.map((b) => [b, whole(raw.boosts?.[b])]))
  p.daily = { streak: whole(raw.daily?.streak), day: Number.isInteger(raw.daily?.day) ? raw.daily.day : -1 }
  p.quests = cleanQuests(raw.quests)
  p.stats = Object.fromEntries(Object.keys(base.stats).map((k) => [k, Math.max(0, Number(raw.stats?.[k]) || 0)]))
  p.tutorialStep = p.rebirths > 0 ? TUTORIAL.length : Math.min(TUTORIAL.length, whole(raw.tutorialStep))
  p.lastSeen = whole(raw.lastSeen)
  return p
}

export function createSession(now) {
  return { start: now, playtimeClaimed: [], adAt: {} }
}

export const isBoostActive = (profile, kind, now) => (profile.boosts[kind] || 0) > now
const doubled = (profile, pass, kind, now) => (profile.passes[pass] ? 2 : 1) * (isBoostActive(profile, kind, now) ? 2 : 1)

// --- Levels -----------------------------------------------------------------------

export const atCap = (profile) => profile.level >= levelCap(profile.rebirths)

/** Adds XP up to the level cap; returns how many levels it was worth. */
export function addXp(profile, amount) {
  profile.xp += Math.max(0, Math.round(amount))
  const cap = levelCap(profile.rebirths)
  let levels = 0
  while (profile.level < cap && profile.xp >= xpForLevel(profile.level)) {
    profile.xp -= xpForLevel(profile.level)
    profile.level += 1
    levels += 1
  }
  if (profile.level >= cap) profile.xp = 0
  return levels
}

// --- Rice ---------------------------------------------------------------------------

/** What one pet brings: more with every copy of it, up to PET_STARS. */
export const petBonus = (profile, id) => petById(id).bonus * (1 + 0.25 * (Math.min(PET_STARS, profile.pets[id] || 1) - 1))
export const teamBonus = (profile) => profile.team.reduce((sum, id) => sum + petBonus(profile, id), 0)

/** Grains one push rolls up, before any event. */
export const ricePerPush = (profile, now) => Math.max(1, Math.round(riceById(profile.using).add * (1 + teamBonus(profile)) * doubled(profile, 'riceX2', 'rice', now)))

/** One push over fresh rice. */
export function applyPush(profile, now) {
  const gain = earned('rice', ricePerPush(profile, now))
  profile.rice += gain
  profile.stats.totalRice += gain
  return { gain, levels: addXp(profile, PUSH_XP) }
}

export function unlockRice(profile, id) {
  const rice = RICES[RICE_INDEX[id]]
  if (!rice) return { ok: false, error: 'Unknown rice' }
  if (profile.rices.includes(id)) return { ok: false, error: 'Already owned' }
  if (profile.cash < rice.price) return { ok: false, error: 'Not enough Cash', need: rice.price - profile.cash }
  profile.cash -= rice.price
  profile.rices.push(id)
  profile.using = id
  return { ok: true, id }
}

export function useRice(profile, id) {
  if (!profile.rices.includes(id) || profile.using === id) return { ok: false }
  profile.using = id
  return { ok: true, id }
}

// --- Throwing -----------------------------------------------------------------------

export const cashMultiplier = (profile, now) => doubled(profile, 'cashX2', 'cash', now)

function addCash(profile, amount) {
  profile.cash += amount
  profile.stats.totalCash += amount
}

/**
 * Throws the whole sushi, the meter stopped at `timing` (0 to 1). A new player's first,
 * `guided`, pays at least enough for the second rice on the shelves: the guide goes there next.
 * With the `rich` man there it pays `RICH.pays` times as much: `sold` is what it was before him.
 */
export function applyThrow(profile, timing, now, { guided = false, rich = false } = {}) {
  if (profile.rice <= 0) return { ok: false, error: 'No sushi' }
  const metres = throwMetres(profile.power, timing)
  const zone = zoneAt(metres)
  const { rice, using } = profile
  const pay = rice * ZONES[zone].mult
  const each = pay * cashMultiplier(profile, now)
  const sold = earned('cash', each)
  const paid = rich ? earned('cash', each * RICH.pays) : sold
  const cash = guided ? Math.max(paid, RICES[1].price - profile.cash) : paid
  const record = metres > profile.stats.best
  profile.rice = 0
  addCash(profile, cash)
  profile.stats.throws += 1
  profile.stats.best = Math.max(profile.stats.best, metres)
  profile.stats.bestPay = Math.max(profile.stats.bestPay, pay)
  return { ok: true, metres, zone, rice, using, cash, sold, rich, total: profile.cash, record, mult: ZONES[zone].mult }
}

// --- The gym ------------------------------------------------------------------------

export const isCartOpen = (profile, index) => Boolean(CARTS[index]) && profile.rebirths >= CARTS[index].rebirths
export const bestCart = (profile) => CARTS.reduce((best, _, i) => (isCartOpen(profile, i) ? i : best), 0)

/** Power one push of cart `index` gives, before any bubble or event. */
export const powerPerPush = (profile, index, now) => TRAIN_POWER * CARTS[index].mult * rebirthMultiplier(profile.rebirths) * doubled(profile, 'powerX2', 'power', now)

/** Adds Power, and as much XP. */
export function applyTrain(profile, amount) {
  const gain = earned('power', Math.round(amount))
  profile.power += gain
  return { gain, levels: addXp(profile, gain) }
}

// --- Rebirth ------------------------------------------------------------------------

export const canRebirth = atCap

/** Back to level 1 and no Power, for three times as much of it from every push, forever. */
export function applyRebirth(profile) {
  if (!canRebirth(profile)) return { ok: false, error: 'Level too low' }
  profile.rebirths += 1
  profile.level = 1
  profile.xp = 0
  profile.power = BASE_POWER
  const cart = CARTS.find((t) => t.rebirths === profile.rebirths)
  return { ok: true, rebirths: profile.rebirths, multiplier: rebirthMultiplier(profile.rebirths), cart: cart ? cart.mult : null }
}

// --- Pets ---------------------------------------------------------------------------

/** The pets you own, strongest first. */
export const petsByStrength = (profile) => Object.keys(profile.pets).sort((a, b) => petBonus(profile, b) - petBonus(profile, a))

/** Opens egg `id`. A new pet that beats somebody on the team takes their place. */
export function hatchEgg(profile, id, rand = Math.random) {
  const egg = EGGS.find((e) => e.id === id)
  if (!egg) return { ok: false, error: 'Unknown egg' }
  if (profile.cash < egg.price) return { ok: false, error: 'Not enough Cash', need: egg.price - profile.cash }
  profile.cash -= egg.price
  let roll = rand() * egg.pets.reduce((sum, [, weight]) => sum + weight, 0)
  const [pet] = egg.pets.find(([, weight]) => (roll -= weight) < 0) ?? egg.pets[0]
  const isNew = !profile.pets[pet]
  profile.pets[pet] = (profile.pets[pet] || 0) + 1
  profile.stats.hatched += 1
  if (isNew) {
    const weakest = profile.team.reduce((w, k) => (w === null || petBonus(profile, k) < petBonus(profile, w) ? k : w), null)
    if (profile.team.length < PET_SLOTS) profile.team.push(pet)
    else if (petBonus(profile, weakest) < petBonus(profile, pet)) profile.team[profile.team.indexOf(weakest)] = pet
  }
  return { ok: true, egg: id, pet, isNew, count: profile.pets[pet] }
}

/** Takes pet `id` along, or leaves it at home. */
export function togglePet(profile, id) {
  if (!Object.hasOwn(profile.pets, id)) return { ok: false }
  const at = profile.team.indexOf(id)
  if (at >= 0) profile.team.splice(at, 1)
  else if (profile.team.length < PET_SLOTS) profile.team.push(id)
  else return { ok: false }
  return { ok: true }
}

export function bestTeam(profile) {
  profile.team = petsByStrength(profile).slice(0, PET_SLOTS)
  return { ok: true }
}

/** Puts on hat `id`, or takes the one worn off (''). */
export function wearHat(profile, id) {
  if ((id !== '' && !profile.hats.includes(id)) || profile.hat === id) return { ok: false }
  profile.hat = id
  return { ok: true, id }
}

// --- Rewards --------------------------------------------------------------------------

/** What a present of `{ cash, throws }` comes to for you: see balance.js, Rewards. */
export const cashOf = (profile, { cash = 0, throws = 0 }) => earned('cash', Math.max(cash, Math.round(throws * profile.stats.bestPay)))

const BOOST_NAMES = { rice: 'x2 Rice', cash: 'x2 Cash', power: 'x2 Power' }
const boostLabel = ({ boost, ms }) => (boost ? `${BOOST_NAMES[boost]} ${Math.round(ms / 60000)} min` : '')

/** Applies { cash and throws, boost + ms, pass, hat }. Returns what it came to. */
export function applyGrant(profile, grant, now) {
  const result = { ok: true, cash: 0 }
  if (grant.pass) profile.passes[grant.pass] = true
  if (grant.hat) {
    profile.hats.push(grant.hat)
    profile.hat = grant.hat
    result.hat = grant.hat
  }
  if (grant.cash || grant.throws) {
    result.cash = cashOf(profile, grant)
    addCash(profile, result.cash)
  }
  if (grant.boost) profile.boosts[grant.boost] = Math.max(profile.boosts[grant.boost] || 0, now) + grant.ms
  return result
}

/**
 * Where the daily rewards stand: `day` (0-6) is the one to claim next, `ready` whether
 * it can be claimed now, `resetsIn` the time left in today (UTC).
 */
export function dailyStatus(profile, now) {
  const today = dayNumber(now)
  const { streak, day } = profile.daily
  const alive = day >= today - 1
  const claimed = alive ? streak : 0
  const ready = day < today
  // A finished week starts the next one.
  const next = claimed % DAILY_REWARDS.length
  return { day: next, streak: claimed, ready, claimedToday: !ready, resetsIn: (today + 1) * DAY_MS - now }
}

export function claimDaily(profile, now) {
  const status = dailyStatus(profile, now)
  if (!status.ready) return { ok: false, error: 'Already claimed today' }
  const reward = DAILY_REWARDS[status.day]
  const result = applyGrant(profile, reward, now)
  profile.daily = { streak: status.streak + 1, day: dayNumber(now) }
  return { ...result, day: status.day, label: [`+$${formatNumber(result.cash)}`, boostLabel(reward)].filter(Boolean).join(' and ') }
}
export const dailyBoost = boostLabel

/** What gift `index` says on it. */
export const giftLabel = (profile, index) => PLAYTIME_REWARDS[index].label ?? `+$${formatNumber(cashOf(profile, PLAYTIME_REWARDS[index].grant))}`

export function playtimeStatus(session, now) {
  const minutes = (now - session.start) / 60000
  return PLAYTIME_REWARDS.map((reward, index) => {
    if (session.playtimeClaimed.includes(index)) return { index, state: 'claimed' }
    if (minutes >= reward.minutes) return { index, state: 'ready' }
    return { index, state: 'locked', unlocksIn: (reward.minutes - minutes) * 60000 }
  })
}

export function claimPlaytime(profile, session, index, now) {
  if (playtimeStatus(session, now)[index]?.state !== 'ready') return { ok: false, error: 'Not ready yet' }
  session.playtimeClaimed.push(index)
  const label = giftLabel(profile, index)
  return { ...applyGrant(profile, PLAYTIME_REWARDS[index].grant, now), label }
}

/** You trained on while you were gone: adds that Power, or returns null if there's none. */
export function claimAway(profile, now) {
  const ms = Math.min(AWAY.most, now - profile.lastSeen)
  if (!profile.lastSeen || ms < AWAY.least || profile.tutorialStep < TUTORIAL.length) return null
  profile.lastSeen = now
  const from = profile.level
  // (At Infinity no boost is running any more.)
  const { gain } = applyTrain(profile, powerPerPush(profile, bestCart(profile), Infinity) * (ms / 1000 / TRAIN_INTERVAL) * AWAY.share)
  return { ms, power: gain, from, to: profile.level }
}

// --- Daily quests -------------------------------------------------------------------

/** Hands out today's quests; true if they're new. Not while the guide is still running. */
export function refreshQuests(profile, now) {
  const today = dayNumber(now)
  if (profile.quests.day === today || profile.tutorialStep < TUTORIAL.length) return false
  profile.quests = rollQuests(today, zoneAt(profile.stats.best))
  return true
}

/** Counts `amount` towards quests of `kind`; returns the one that finishes, if any. */
export function countQuest(profile, kind, amount = 1, zone = 0) {
  const quest = profile.quests.list.find((q) => q.kind === kind && q.done < q.goal)
  if (!quest || zone < (quest.zone ?? 0)) return null
  quest.done = Math.min(quest.goal, quest.done + amount)
  return quest.done >= quest.goal ? quest : null
}

/** Collects quest `index`, or (past the last) the bonus for having collected them all. */
export function claimQuest(profile, index, now) {
  const { quests } = profile
  const quest = quests.list[index]
  if (quest) {
    if (quest.claimed || quest.done < quest.goal) return { ok: false, error: 'Not done yet' }
    quest.claimed = true
  } else {
    if (index !== quests.list.length || !index || quests.bonus || !quests.list.every((q) => q.claimed)) return { ok: false, error: 'Not done yet' }
    quests.bonus = true
  }
  const grant = quest ? { throws: QUEST_THROWS, cash: 100 } : QUEST_BONUS
  const result = applyGrant(profile, grant, now)
  return { ...result, label: [`+$${formatNumber(result.cash)}`, boostLabel(grant)].filter(Boolean).join(' and ') }
}

/** Buys product `sku` with Cash. `need` is how much is missing, when that's what's wrong. */
export function buyProduct(profile, sku, now) {
  if (!Object.hasOwn(PRODUCTS, sku)) return { ok: false, error: 'Unknown product' }
  const { name, grant, price } = PRODUCTS[sku]
  if (profile.passes[grant.pass] || profile.hats.includes(grant.hat)) return { ok: false, error: 'Already owned' }
  if (profile.cash < price) return { ok: false, error: 'Not enough Cash', need: price - profile.cash }
  profile.cash -= price
  return { ...applyGrant(profile, grant, now), name }
}

/** A rewarded ad's prize for `placement`, if it's off cooldown (`session.adAt`). */
export function applyAdReward(profile, session, placement, now) {
  if (!Object.hasOwn(AD_REWARDS, placement)) return { ok: false, error: 'Unknown reward' }
  const reward = AD_REWARDS[placement]
  if (now - (session.adAt[placement] || 0) < reward.cooldownMs) return { ok: false, error: 'Not ready yet' }
  session.adAt[placement] = now
  return { ...applyGrant(profile, reward.grant, now), placement, label: reward.label }
}

// --- Tutorial ---------------------------------------------------------------------

export const guideDone = (profile) => profile.tutorialStep >= TUTORIAL.length

/** Moves the tutorial on if `event` is what its step (or an `ahead` one) is waiting for. */
export function advanceTutorial(profile, event) {
  const at = TUTORIAL.findIndex((step, i) => i >= profile.tutorialStep && step.event === event)
  const step = TUTORIAL[at]
  if (!step || (at > profile.tutorialStep && !step.ahead)) return false
  profile.tutorialStep = at + 1
  return true
}
