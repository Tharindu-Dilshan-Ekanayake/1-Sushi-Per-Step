import { BUBBLE_EVERY, BUBBLE_LIFE, BUBBLES, CARTS, EGGS, FIRST_PUSHES, FIRST_ROLL, PUSH_METRES, RICES, RICH, TRAIN_INTERVAL } from './balance.js'
import { Field } from './field.js'
import { knob } from './knobs.js'
import {
  advanceTutorial,
  applyAdReward,
  applyPush,
  applyRebirth,
  applyThrow,
  applyTrain,
  bestTeam,
  buyProduct,
  claimAway,
  claimDaily,
  claimPlaytime,
  claimQuest,
  countQuest,
  createSession,
  hatchEgg,
  isCartOpen,
  powerPerPush,
  refreshQuests,
  togglePet,
  unlockRice,
  useRice,
  wearHat,
} from './logic.js'
import { cartAt, eggAt, inField, inThrowZone, standAt } from './world.js'

/** Further than this in one tick (m) is being moved by the game, not walking. */
const LEAP = 6
/** How far off a shelf, an egg or a cart still counts as at it (network lag). */
const SLACK = 1.5
/** The least time between two throws (ms): the flight takes longer than that. */
const THROW_GAP = 1500
/** Quests under way are sent this often at most (ms); a finished one at once. */
const QUEST_NEWS_MS = 2000

/**
 * One player's authoritative session: validates intents, pays rice, Power and Cash, and
 * reports what happened through `emit`.
 *
 * Transport-agnostic on purpose. The Colyseus room wraps one of these per client; the
 * offline mode wraps one for the local player. Either way the same rules run.
 *
 * Events emitted (type, payload):
 * - 'profile' { profile, session }  full state, after anything structural
 * - 'rolled'  { gain, pushes, rice, xp, level, from }  rice rolled up since the last one
 * - 'trained' { gain, power, xp, level, from, bubble }  one push at the gym
 * - 'thrown'  { metres, zone, mult, rice, using, cash, sold, rich, total, record }
 * - 'unlocked' { id }  a new rice
 * - 'hatched' { egg, pet, isNew, count }
 * - 'bubble'  { id, kind }  a bubble to pop; 'popped' { id, kind, auto }; 'missed' { id, total }
 * - 'rebirth' { rebirths, multiplier, cart }
 * - 'reward'  { label }  a daily, gift or ad reward, or something bought, landed
 * - 'refused' { reason: 'cash', need }
 * - 'away'    { ms, power, from, to }  what you trained while you were gone
 * - 'quests'  { quests, finished? }  how today's are coming on; `finished`: the kind just done
 */
export class PlayerSession {
  /**
   * @param {object} profile normalized profile (see logic.normalizeProfile)
   * @param {{ now: number, emit: (type: string, payload?: object) => void,
   *           getPosition: () => {x: number, y: number, z: number}, rand?: () => number }} options
   */
  constructor(profile, { now, emit, getPosition, rand = Math.random }) {
    this.profile = profile
    this.session = createSession(now)
    this.emit = emit
    this.getPosition = getPosition
    this.rand = rand
    this.dirty = false

    const p = getPosition()
    this.last = { x: p.x, z: p.z }
    this.field = new Field()
    /** Metres of fresh rice towards the next push. */
    this.rolled = 0
    /** The cart you're pushing, or -1, and the time towards its next push. */
    this.cart = -1
    this.pushes = 0
    this.pushTime = 0
    this.thrownAt = -Infinity
    /** The bubble floating by, `{ id, kind, until }`, and when the next one comes. */
    this.bubble = null
    this.nextBubble = 0
    this.bubbleId = 0
    this.missed = 0
    /** Power multiplier from a popped bubble, and when it wears off. */
    this.bubbleMult = 1
    this.bubbleUntil = 0
    this.questNews = false
    this.questNewsAt = 0
    refreshQuests(profile, now)
  }

  /** Back after a while: what you trained meanwhile. Call once, when they can hear it. */
  welcome(now) {
    const away = claimAway(this.profile, now)
    if (!away) return
    this.sendProfile()
    this.emit('away', away)
  }

  sendProfile() {
    this.dirty = false
    this.emit('profile', { profile: this.profile, session: this.session })
  }

  /** True if that was what the guide was waiting for. */
  tutorial(event) {
    const moved = advanceTutorial(this.profile, event)
    if (moved) this.dirty = true
    return moved
  }

  // --- Intents ---------------------------------------------------------------------

  /** Dispatches one client message. Unknown types are ignored. */
  handle(type, payload = {}, now) {
    if (!Object.hasOwn(this.handlers, type)) return
    this.handlers[type].call(this, payload || {}, now)
    if (this.dirty) this.sendProfile()
  }

  handlers = {
    /** Took hold of cart `index`. */
    train({ index }, now) {
      const i = Number(index)
      if (!CARTS[i] || !isCartOpen(this.profile, i)) return
      const p = this.getPosition()
      if (cartAt(p.x, p.z, SLACK) !== i || this.cart === i) return
      this.cart = i
      this.pushTime = 0
      this.nextBubble = now + this.bubbleGap()
    },

    /** Let go of it. */
    leave() {
      this.leaveCart()
    },

    /** Popped bubble `id`. */
    pop({ id }, now) {
      if (this.bubble && this.bubble.id === Number(id)) this.pop(now, false)
    },

    /** Threw the sushi, the meter stopped at `timing`. */
    throw({ timing }, now) {
      const p = this.getPosition()
      const t = Number(timing)
      if (!Number.isFinite(t) || !inThrowZone(p.x, p.z, SLACK) || this.profile.rice <= 0 || now - this.thrownAt < THROW_GAP) return
      this.thrownAt = now
      const guided = this.tutorial('thrown')
      const rich = !guided && this.rand() >= 1 - RICH.chance
      const { ok, ...result } = applyThrow(this.profile, Math.min(1, Math.max(0, t)), now, { guided, rich })
      if (!ok) return
      this.rolled = 0
      this.dirty = true
      this.emit('thrown', result)
      this.quest('throw', 1, now)
      this.quest('zone', 1, now, result.zone)
    },

    unlock({ id }) {
      const p = this.getPosition()
      const stand = standAt(p.x, p.z, SLACK)
      if (stand < 0 || RICES[stand].id !== id) return
      const result = unlockRice(this.profile, id)
      if (!result.ok) return this.refuse(result)
      this.dirty = true
      this.emit('unlocked', { id })
      this.tutorial('unlock')
    },

    /** Rolls rice `id` from now on. */
    use({ id }) {
      if (useRice(this.profile, id).ok) this.dirty = true
    },

    /** Opens the egg you're standing at. */
    hatch({ id }, now) {
      const p = this.getPosition()
      const egg = eggAt(p.x, p.z, SLACK)
      if (egg < 0 || EGGS[egg].id !== id) return
      const { ok, ...result } = hatchEgg(this.profile, id, this.rand)
      if (!ok) return this.refuse(result)
      this.dirty = true
      this.emit('hatched', result)
      this.quest('hatch', 1, now)
    },

    /** Takes pet `id` along or leaves it; the three strongest without one. */
    pet({ id }) {
      if ((id ? togglePet(this.profile, id) : bestTeam(this.profile)).ok) this.dirty = true
    },

    /** Buys product `sku`, with Cash. */
    buy({ sku }, now) {
      const result = buyProduct(this.profile, sku, now)
      if (!result.ok) return this.refuse(result)
      this.dirty = true
      this.emit('reward', { label: result.hat ? `${result.name} on your head` : result.name })
    },

    /** Hat `id` on, or '' for none. */
    wear({ id }) {
      if (wearHat(this.profile, id).ok) this.dirty = true
    },

    rebirth() {
      const result = applyRebirth(this.profile)
      if (!result.ok) return
      this.dirty = true
      this.emit('rebirth', result)
    },

    claimDaily(_payload, now) {
      this.reward(claimDaily(this.profile, now))
    },

    claimPlaytime({ index }, now) {
      const result = claimPlaytime(this.profile, this.session, Number(index), now)
      this.reward(result)
      if (result.ok) this.quest('gifts', 1, now)
    },

    claimQuest({ index }, now) {
      this.reward(claimQuest(this.profile, Number(index), now))
    },
  }

  // --- Granted by the host, never by a client message --------------------------------

  /** A rewarded ad the host has verified with Bloxity. */
  grantAdReward(placement, now) {
    const result = applyAdReward(this.profile, this.session, placement, now)
    this.reward(result)
    if (this.dirty) this.sendProfile()
    return result
  }

  /** Something a quest might be about. */
  quest(kind, amount, now, zone) {
    const { quests } = this.profile
    if (!quests.list.some((q) => q.kind === kind && q.done < q.goal)) return
    const finished = countQuest(this.profile, kind, amount, zone)
    this.questNews = true
    if (finished) this.sendQuests(now, finished.kind)
  }

  sendQuests(now, finished) {
    this.questNews = false
    this.questNewsAt = now
    this.emit('quests', { quests: this.profile.quests, finished })
  }

  /** Says how much Cash is missing, if that's all that was wrong. */
  refuse({ need }) {
    if (need) this.emit('refused', { reason: 'cash', need })
  }

  reward(result) {
    if (!result?.ok) return
    this.dirty = true
    this.emit('reward', { label: result.label })
  }

  // --- Simulation ------------------------------------------------------------------

  /** Runs `dt` seconds. */
  tick(dt, now) {
    const { profile } = this
    const p = this.getPosition()
    profile.stats.playtime += dt
    const moved = Math.hypot(p.x - this.last.x, p.z - this.last.z)

    if (this.cart >= 0) this.tickCart(p, dt, now)
    else if (moved > 0.01 && moved < LEAP && p.y < 0.5) this.tickRoll(p, moved, now)
    this.last.x = p.x
    this.last.z = p.z

    if (refreshQuests(profile, now)) this.dirty = true
    if (this.questNews && now - this.questNewsAt > QUEST_NEWS_MS) this.sendQuests(now)
    if (this.dirty) this.sendProfile()
  }

  /** Rolls from where you were to where you are, a metre at a time so no patch is skipped. */
  tickRoll(p, moved, now) {
    const steps = Math.ceil(moved)
    for (let i = 1; i <= steps; i += 1) {
      const x = this.last.x + ((p.x - this.last.x) * i) / steps
      const z = this.last.z + ((p.z - this.last.z) * i) / steps
      if (inField(x, z) && this.field.roll(x, z, now / 1000)) this.rolled += moved / steps
    }
    const pushes = Math.floor(this.rolled / PUSH_METRES)
    if (!pushes) return
    this.rolled -= pushes * PUSH_METRES
    const { profile } = this
    const from = profile.level
    let gain = 0
    for (let i = 0; i < pushes; i += 1) gain += applyPush(profile, now).gain
    this.emit('rolled', { gain, pushes, rice: profile.rice, xp: profile.xp, level: profile.level, from })
    this.quest('roll', pushes * PUSH_METRES, now)
    if (profile.rice >= FIRST_ROLL) this.tutorial('rolled')
  }

  tickCart(p, dt, now) {
    if (cartAt(p.x, p.z, SLACK) !== this.cart) {
      this.leaveCart()
      return
    }
    this.quest('train', dt / 60, now)
    this.pushTime += dt
    while (this.pushTime >= TRAIN_INTERVAL) {
      this.pushTime -= TRAIN_INTERVAL
      const { profile } = this
      const boosted = now < this.bubbleUntil
      const from = profile.level
      const { gain } = applyTrain(profile, powerPerPush(profile, this.cart, now) * (boosted ? this.bubbleMult : 1))
      this.emit('trained', { gain, power: profile.power, xp: profile.xp, level: profile.level, from, bubble: boosted })
      this.pushes += 1
      if (this.pushes >= FIRST_PUSHES) this.tutorial('trained')
    }
    this.tickBubbles(now)
  }

  leaveCart() {
    this.cart = -1
    this.bubble = null
  }

  bubbleGap() {
    const [least, most] = BUBBLE_EVERY
    return ((least + (most - least) * this.rand()) * 1000) / knob('bubbleRush')
  }

  tickBubbles(now) {
    if (this.bubble && now >= this.bubble.until) {
      this.missed += 1
      this.emit('missed', { id: this.bubble.id, total: this.missed })
      this.bubble = null
      this.nextBubble = now + this.bubbleGap()
    }
    if (this.bubble || now < this.nextBubble) return
    let roll = this.rand() * BUBBLES.reduce((sum, b) => sum + b.weight, 0)
    const kind = BUBBLES.find((b) => (roll -= b.weight) < 0) ?? BUBBLES[0]
    this.bubbleId += 1
    this.bubble = { id: this.bubbleId, kind: kind.id, until: now + BUBBLE_LIFE * 1000 }
    if (this.profile.passes.autoBubbles) this.pop(now, true)
    else this.emit('bubble', { id: this.bubble.id, kind: kind.id })
  }

  pop(now, auto) {
    const { id, kind } = this.bubble
    const { mult, seconds } = BUBBLES.find((b) => b.id === kind)
    this.bubble = null
    this.nextBubble = now + this.bubbleGap()
    this.bubbleMult = mult
    this.bubbleUntil = now + seconds * 1000
    this.emit('popped', { id, kind, auto })
    this.quest('bubbles', 1, now)
  }
}
