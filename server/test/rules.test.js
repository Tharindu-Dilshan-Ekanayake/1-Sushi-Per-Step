import assert from 'node:assert/strict'
import { test } from 'node:test'

import { AD_REWARDS, AWAY, BASE_POWER, CARTS, DAILY_REWARDS, DAY_MS, EGGS, FIRST_ROLL, HATS, levelCap, PASSES, PERFECT, PETS, PLAYTIME_REWARDS, PRODUCTS, REGROW, RICES, rollRadius, throwMetres, TRACK_METRES, TRAIN_INTERVAL, TUTORIAL, WALK_SPEED, xpForLevel, zoneAt, ZONES } from '../../shared/balance.js'
import { EMOTES, emoteId } from '../../shared/emotes.js'
import { Field } from '../../shared/field.js'
import { addXp, applyAdReward, applyPush, applyRebirth, applyThrow, applyTrain, atCap, bestTeam, buyProduct, claimAway, claimDaily, claimPlaytime, claimQuest, countQuest, createProfile, createSession, dailyStatus, guideDone, hatchEgg, normalizeProfile, petBonus, playtimeStatus, powerPerPush, ricePerPush, togglePet, unlockRice, useRice, wearHat } from '../../shared/logic.js'
import { createMover, stepMover } from '../../shared/mover.js'
import { questsReady, questText, rollQuests } from '../../shared/quests.js'
import { PlayerSession } from '../../shared/session.js'
import { cartAt, cartZ, clampToWorld, EGG_STANDS, eggAt, FIELD, GYM, inField, inThrowZone, LOBBY, PLACES, RICE_STANDS, SOLIDS, SPAWN, standAt, THROW } from '../../shared/world.js'

const NOW = 1_800_000_000_000
const done = (p) => Object.assign(p, { tutorialStep: TUTORIAL.length })

// --- Numbers -------------------------------------------------------------------------

test('levels, sushi, throws and prices only ever go up', () => {
  for (let l = 1; l < 300; l += 1) assert.ok(xpForLevel(l + 1) > xpForLevel(l), `XP at ${l}`)
  for (let r = 1; r < 1e9; r *= 2) assert.ok(rollRadius(r * 2) >= rollRadius(r))
  assert.equal(rollRadius(0), 0)
  for (let i = 1; i < RICES.length; i += 1) assert.ok(RICES[i].price > RICES[i - 1].price && RICES[i].add > RICES[i - 1].add, RICES[i].id)
  for (let i = 1; i < EGGS.length; i += 1) assert.ok(EGGS[i].price > EGGS[i - 1].price)
  for (let i = 1; i < CARTS.length; i += 1) assert.ok(CARTS[i].mult > CARTS[i - 1].mult && CARTS[i].rebirths > CARTS[i - 1].rebirths)
  for (const p of [100, 1e4, 1e8, 1e15]) assert.ok(throwMetres(p * 10, 1) >= throwMetres(p, 1) && throwMetres(p, 0) < throwMetres(p, 0.5))
  assert.equal(throwMetres(1e4, PERFECT), throwMetres(1e4, 1))
  assert.ok(throwMetres(1e300, 1) < TRACK_METRES)
  assert.equal(zoneAt(0), 0)
  assert.equal(zoneAt(149), 0)
  assert.equal(zoneAt(150), 1)
  assert.equal(zoneAt(1e9), ZONES.length - 1)
})

test('every egg holds pets that exist, adding up to 100', () => {
  for (const egg of EGGS) {
    assert.equal(egg.pets.reduce((s, [, w]) => s + w, 0), 100)
    for (const [id] of egg.pets) assert.ok(PETS.some((p) => p.id === id), id)
  }
})

// --- Profile --------------------------------------------------------------------------

test('XP carries over levels and stops at the cap', () => {
  const p = createProfile('a', 'A')
  assert.equal(addXp(p, xpForLevel(1) + xpForLevel(2) + 5), 2)
  assert.deepEqual([p.level, p.xp], [3, 5])
  addXp(p, 1e30)
  assert.deepEqual([p.level, p.xp], [levelCap(0), 0])
  assert.ok(atCap(p))
})

test('a push is worth more with better rice, pets, x2 Rice and a boost', () => {
  const p = createProfile('a', 'A')
  assert.equal(ricePerPush(p, NOW), 1)
  p.rices.push('black')
  assert.ok(useRice(p, 'black').ok)
  assert.equal(ricePerPush(p, NOW), 5)
  p.pets = { avofrog: 1, unaginewt: 1 }
  bestTeam(p)
  assert.equal(ricePerPush(p, NOW), Math.round(5 * 3.7))
  p.passes.riceX2 = true
  p.boosts.rice = NOW + 1000
  assert.equal(ricePerPush(p, NOW), Math.round(5 * 3.7 * 4))
  assert.equal(applyPush(p, NOW + 2000).gain, Math.round(5 * 3.7 * 2))
  assert.equal(p.xp, 1)
  assert.equal(useRice(p, 'golden').ok, false)
})

test('a throw sells the whole sushi for what the zone pays', () => {
  const p = createProfile('a', 'A')
  assert.equal(applyThrow(p, 1, NOW).ok, false)
  p.rice = 300
  const r = applyThrow(p, 1, NOW)
  assert.deepEqual([r.zone, r.mult, r.cash, r.rice, r.record, p.rice, p.cash], [0, 1, 300, 300, true, 0, 300])
  p.power = 1000
  p.rice = 100
  p.passes.cashX2 = true
  const far = applyThrow(p, 1, NOW)
  assert.equal(far.zone, 1)
  assert.equal(far.cash, 600)
  assert.equal(p.stats.bestPay, 300)
  p.rice = 100
  assert.equal(applyThrow(p, 0, NOW).record, false)
})

test('the rich man pays half as much again, now and then, and never on the first throw of the guide', () => {
  const p = createProfile('a', 'A')
  p.rice = 101
  p.passes.cashX2 = true
  const r = applyThrow(p, 1, NOW, { rich: true })
  assert.deepEqual([r.sold, r.cash, r.rich, p.cash, p.stats.bestPay], [202, 303, true, 303, 101])
  p.rice = 10
  assert.deepEqual([applyThrow(p, 1, NOW).rich, p.cash], [false, 323])
})

test("a new player's first throw always pays for the next rice", () => {
  const p = createProfile('a', 'A')
  p.rice = 3
  applyThrow(p, 0, NOW, { guided: true })
  assert.equal(p.cash, RICES[1].price)
  assert.ok(unlockRice(p, 'red').ok)
  assert.deepEqual([p.cash, p.using], [0, 'red'])
  assert.equal(unlockRice(p, 'red').ok, false)
  assert.equal(unlockRice(p, 'black').need, RICES[2].price)
})

test('rebirth: only at the cap; Power and level go, everything else stays', () => {
  const p = createProfile('a', 'A')
  assert.equal(applyRebirth(p).ok, false)
  const push = powerPerPush(p, 0, NOW)
  applyTrain(p, 1e9)
  assert.equal(p.power, BASE_POWER + 1e9)
  Object.assign(p, { cash: 50, rice: 7 })
  const r = applyRebirth(p)
  assert.deepEqual([r.ok, r.rebirths, r.multiplier, r.cart], [true, 1, 3, 4])
  assert.deepEqual([p.level, p.xp, p.power, p.cash, p.rice], [1, 0, BASE_POWER, 50, 7])
  assert.equal(powerPerPush(p, 0, NOW), push * 3)
  assert.equal(levelCap(1), 35)
})

test('eggs: every pet can come out, copies make one stronger, the best join the team', () => {
  const p = createProfile('a', 'A')
  assert.equal(hatchEgg(p, 'rice').need, EGGS[0].price)
  p.cash = 1e6
  assert.equal(hatchEgg(p, 'rice', () => 0).pet, 'ricecat')
  assert.equal(hatchEgg(p, 'rice', () => 0.6).pet, 'norimouse')
  assert.equal(hatchEgg(p, 'rice', () => 0.9999).pet, 'tamagopup')
  assert.deepEqual(p.team, ['ricecat', 'norimouse', 'tamagopup'])
  assert.equal(hatchEgg(p, 'matcha', () => 0.99).isNew, true)
  assert.deepEqual(p.team, ['avofrog', 'norimouse', 'tamagopup'])
  const before = petBonus(p, 'ricecat')
  for (let i = 0; i < 9; i += 1) hatchEgg(p, 'rice', () => 0)
  assert.ok(Math.abs(petBonus(p, 'ricecat') - before * 2) < 1e-9, 'capped at five')
  assert.equal(togglePet(p, 'ricecat').ok, false, 'full')
  assert.ok(togglePet(p, 'avofrog').ok)
  assert.ok(togglePet(p, 'ricecat').ok)
  assert.equal(togglePet(p, 'toString').ok, false)
})

test('products are bought once; hats go on', () => {
  const p = createProfile('a', 'A')
  assert.equal(buyProduct(p, 'auto_roll', NOW).need, PRODUCTS.auto_roll.price)
  p.cash = 1e15
  for (const sku of Object.keys(PRODUCTS)) {
    assert.ok(buyProduct(p, sku, NOW).ok, sku)
    assert.equal(buyProduct(p, sku, NOW).error, 'Already owned')
  }
  assert.ok(PASSES.every((pass) => p.passes[pass]))
  assert.equal(p.hats.length, HATS.length)
  assert.ok(wearHat(p, '').ok)
  assert.equal(wearHat(p, 'crown').ok, false)
  assert.equal(buyProduct(p, 'constructor', NOW).ok, false)
})

test('daily rewards: once a day, a missed day starts again', () => {
  const p = createProfile('a', 'A')
  for (let d = 0; d < 7; d += 1) {
    const r = claimDaily(p, NOW + d * DAY_MS)
    assert.ok(r.ok && r.cash >= DAILY_REWARDS[d].cash)
    assert.equal(r.day, d)
    assert.equal(claimDaily(p, NOW + d * DAY_MS).ok, false)
  }
  assert.equal(dailyStatus(p, NOW + 7 * DAY_MS).day, 0)
  assert.equal(dailyStatus(p, NOW + 9 * DAY_MS).streak, 0)
})

test('gifts open with time, and grow with your best throw', () => {
  const p = createProfile('a', 'A')
  const s = createSession(NOW)
  assert.equal(claimPlaytime(p, s, 0, NOW).ok, false)
  p.stats.bestPay = 1e6
  assert.equal(claimPlaytime(p, s, 0, NOW + 60000).cash, 400000)
  assert.equal(claimPlaytime(p, s, 0, NOW + 60000).ok, false)
  assert.equal(playtimeStatus(s, NOW + 61 * 60000).filter((g) => g.state === 'ready').length, PLAYTIME_REWARDS.length - 1)
})

test('ads pay a boost, on a cooldown', () => {
  const p = createProfile('a', 'A')
  const s = createSession(NOW)
  assert.ok(applyAdReward(p, s, 'rice-boost', NOW).ok)
  assert.equal(p.boosts.rice, NOW + AD_REWARDS['rice-boost'].grant.ms)
  assert.equal(applyAdReward(p, s, 'rice-boost', NOW + 1000).ok, false)
  assert.equal(applyAdReward(p, s, 'toString', NOW).ok, false)
})

test('time away trains on for a while, but not in the guide or after a short break', () => {
  const p = createProfile('a', 'A')
  p.lastSeen = NOW
  assert.equal(claimAway(p, NOW + DAY_MS), null)
  done(p)
  assert.equal(claimAway(p, NOW + AWAY.least - 1), null)
  const away = claimAway(p, NOW + DAY_MS)
  assert.equal(away.ms, AWAY.most)
  assert.ok(away.power > 0 && p.power === BASE_POWER + away.power)
  assert.equal(claimAway(p, NOW + DAY_MS), null)
})

test('quests: three different ones a day, each payable once, then the bonus', () => {
  for (let day = 0; day < 60; day += 1) {
    const q = rollQuests(day, day % ZONES.length)
    assert.equal(new Set(q.list.map((x) => x.kind)).size, 3)
    for (const x of q.list) assert.ok(!/undefined|NaN/.test(questText(x)))
  }
  const p = done(createProfile('a', 'A'))
  p.quests = { day: 1, bonus: false, list: [{ kind: 'throw', goal: 2, done: 0, claimed: false }, { kind: 'zone', goal: 1, done: 0, claimed: false, zone: 3 }, { kind: 'roll', goal: 5, done: 5, claimed: true }] }
  assert.equal(countQuest(p, 'zone', 1, 2), null)
  assert.equal(countQuest(p, 'zone', 1, 3).kind, 'zone')
  assert.equal(countQuest(p, 'throw'), null)
  assert.equal(claimQuest(p, 0, NOW).ok, false)
  countQuest(p, 'throw')
  assert.ok(questsReady(p.quests))
  assert.ok(claimQuest(p, 0, NOW).cash >= 100)
  assert.equal(claimQuest(p, 3, NOW).ok, false)
  assert.ok(claimQuest(p, 1, NOW).ok && claimQuest(p, 3, NOW).ok)
  assert.equal(claimQuest(p, 3, NOW).ok, false)
})

test('a save survives anything thrown at it', () => {
  for (const raw of [null, 5, 'x', {}, { v: 2, wins: 5 }, { v: 3, level: 'a', pets: { nope: 3, ricecat: -1 }, team: 5, rices: 'x', stats: null, boosts: 1, daily: null, using: 'golden' }]) {
    const { lastSeen: _, ...p } = normalizeProfile(raw, 'a', 'A')
    const { lastSeen: __, ...fresh } = createProfile('a', 'A')
    assert.deepEqual(p, fresh)
  }
  const p = done(createProfile('a', 'A'))
  Object.assign(p, { cash: 5e12, level: 9, rebirths: 2, pets: { ricecat: 2 }, team: ['ricecat'], hats: ['duck'], hat: 'duck', using: 'red', rices: ['white', 'red'] })
  p.quests = rollQuests(4, 2)
  assert.deepEqual(normalizeProfile(JSON.parse(JSON.stringify(p)), 'a', 'A'), p)
  assert.equal(normalizeProfile({ ...p, level: 9999 }, 'a', 'A').level, levelCap(2))
})

// --- The place -------------------------------------------------------------------------

test('everything can be walked up to, and nothing stands on the rice or the start', () => {
  const free = (x, z) => SOLIDS.every((s) => x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ)
  assert.ok(free(SPAWN.x, SPAWN.z))
  for (const s of SOLIDS) assert.ok(s.maxX < FIELD.minX || s.minX > FIELD.maxX || s.maxZ < FIELD.minZ || s.minZ > FIELD.maxZ)
  RICE_STANDS.forEach((s, i) => assert.equal(standAt(s.x + 3, s.z), i))
  EGG_STANDS.forEach((s, i) => assert.equal(eggAt(s.x + 3, s.z), i))
  CARTS.forEach((_, i) => {
    for (const place of PLACES) {
      assert.equal(cartAt(GYM.x + place.x, cartZ(i) + place.z), i)
      assert.ok(free(GYM.x + place.x, cartZ(i) + place.z))
    }
  })
  assert.equal(PLACES.length, 10, 'a place for everybody in the room')
  assert.equal(cartAt(0, 0), -1)
  assert.ok(inThrowZone(0, THROW.line - 1) && !inThrowZone(0, FIELD.minZ))
})

test('walking: gets anywhere, through nothing, and never out of the lobby', () => {
  const m = createMover(SPAWN.x, 0, SPAWN.z)
  for (let i = 0; i < 4000; i += 1) {
    const a = Math.sin(i * 0.013) * 4 + i * 0.002
    stepMover(m, Math.sin(a), Math.cos(a), i % 90 === 0, 1 / 60)
    assert.ok(m.x >= LOBBY.minX && m.x <= LOBBY.maxX && m.z >= LOBBY.minZ && m.z <= LOBBY.maxZ && m.y >= 0)
    for (const s of SOLIDS) assert.ok(m.x <= s.minX || m.x >= s.maxX || m.z <= s.minZ || m.z >= s.maxZ, 'inside something')
  }
  assert.deepEqual(clampToWorld(999, -5, -999), { x: LOBBY.maxX - 0.7, y: 0, z: LOBBY.minZ + 0.7 })
})

test('rice you rolled up is gone until it grows back', () => {
  const f = new Field()
  assert.equal(f.roll(0, 0, 10), true)
  assert.equal(f.roll(0.2, 0, 10.5), true, 'the same pass')
  assert.equal(f.roll(0, 0, 10 + REGROW - 0.1), false)
  assert.equal(f.roll(5, 0, 13), true)
  assert.equal(f.roll(0, 0, 10 + REGROW + 0.1), true)
  assert.equal(f.roll(99, 0, 50), false)
})

test('emotes: only known ones get through', () => {
  for (const e of EMOTES) assert.equal(emoteId(e.id), e.id)
  assert.equal(emoteId('constructor'), '')
  assert.equal(emoteId({}), '')
})

// --- A session ---------------------------------------------------------------------------

function play(profile = createProfile('a', 'A'), rand = () => 0) {
  const pos = { ...SPAWN }
  const events = []
  let now = NOW
  const session = new PlayerSession(profile, { now, emit: (type, payload) => events.push([type, structuredClone(payload)]), getPosition: () => pos, rand })
  return {
    profile, pos, events, session,
    at(x, z, y = 0) {
      Object.assign(pos, { x, y, z })
      session.last = { x, z }
      return this
    },
    wait(s) {
      for (let i = 0; i < Math.round(s * 10); i += 1) session.tick(0.1, (now += 100))
      return this
    },
    walk(x, z) {
      const steps = Math.ceil(Math.hypot(x - pos.x, z - pos.z) / (WALK_SPEED / 10))
      const from = { ...pos }
      for (let i = 1; i <= steps; i += 1) {
        pos.x = from.x + ((x - from.x) * i) / steps
        pos.z = from.z + ((z - from.z) * i) / steps
        session.tick(0.1, (now += 100))
      }
      return this
    },
    send(type, payload) {
      session.handle(type, payload, now)
      return this
    },
    got: (type) => events.filter(([t]) => t === type).map(([, p]) => p),
  }
}

test('the whole guide, by the rules', () => {
  const g = play()
  const p = g.profile
  g.send('throw', { timing: 1 })
  assert.equal(g.got('thrown').length, 0, 'nothing to throw')
  g.at(-17, 25)
  for (let row = 0; p.rice < FIRST_ROLL; row += 1) g.walk(row % 2 ? -17 : 17, g.pos.z).walk(g.pos.x, g.pos.z - 2.4 < FIELD.minZ ? 25 : g.pos.z - 2.4)
  assert.equal(p.tutorialStep, 1)
  g.send('throw', { timing: 1 })
  assert.equal(g.got('thrown').length, 0, 'not from the field')
  g.at(0, THROW.line - 1).wait(0.1).send('throw', { timing: 0.5 })
  assert.equal(g.got('thrown').length, 1)
  assert.deepEqual([p.rice, p.tutorialStep], [0, 2])
  assert.ok(p.cash >= RICES[1].price)
  g.send('unlock', { id: 'red' })
  assert.equal(p.rices.length, 1, 'not from there')
  g.at(RICE_STANDS[1].x + 3, RICE_STANDS[1].z).send('unlock', { id: 'red' })
  assert.deepEqual([p.using, p.tutorialStep], ['red', 3])
  g.at(GYM.x, cartZ(0)).send('train', { index: 0 })
  g.wait(1)
  assert.ok(!guideDone(p))
  g.wait(3)
  assert.ok(guideDone(p), 'a few pushes and it is over')
  for (let i = 0; i < 40 && !atCap(p); i += 1) g.wait(30)
  g.send('rebirth')
  assert.equal(p.rebirths, 1)
})

test('standing still, jumping or going round in circles rolls nothing up', () => {
  const g = play().at(0, 0).wait(5)
  assert.equal(g.profile.rice, 0)
  for (let i = 0; i < 20; i += 1) g.walk(i % 2 ? 0 : 1.5, 0)
  assert.ok(g.profile.rice <= 12, `${g.profile.rice}`)
  const h = play().at(0, 10, 2)
  h.walk(0, -10)
  assert.equal(h.profile.rice, 0, 'in the air')
  h.pos.y = 0
  h.pos.x = 15
  h.wait(0.1)
  assert.equal(h.profile.rice, 0, 'put somewhere else')
  assert.ok(inField(15, -10))
})

test('the gym: only open carts, only at the handle, a push every so often', () => {
  const g = play()
  g.send('train', { index: 0 }).wait(2)
  assert.equal(g.got('trained').length, 0)
  g.at(GYM.x, cartZ(1)).send('train', { index: 1 }).wait(2)
  assert.equal(g.got('trained').length, 0, 'locked')
  g.at(GYM.x, cartZ(0)).send('train', { index: 0 }).wait(4)
  assert.ok(Math.abs(g.got('trained').length - 4 / TRAIN_INTERVAL) <= 1)
  g.at(0, 30).wait(2)
  const n = g.got('trained').length
  g.wait(2)
  assert.equal(g.got('trained').length, n)
})

test('bubbles: popped ones multiply Power, others are missed; Auto Bubbles never misses', () => {
  const g = play().at(GYM.x, cartZ(0)).send('train', { index: 0 }).wait(5.2)
  const [bubble] = g.got('bubble')
  assert.ok(bubble)
  g.send('pop', { id: bubble.id + 5 }).send('pop', { id: bubble.id }).wait(1)
  assert.equal(g.got('popped').length, 1)
  const last = g.got('trained').at(-1)
  assert.equal(last.bubble, true)
  assert.equal(last.gain, 3)
  g.wait(12)
  assert.ok(g.got('missed').length >= 1)
  const auto = play(Object.assign(createProfile('b', 'B'), { passes: { autoBubbles: true } })).at(GYM.x, cartZ(0)).send('train', { index: 0 }).wait(12)
  assert.equal(auto.got('missed').length, 0)
  assert.ok(auto.got('popped').length >= 1)
})

test('the rich man comes by the luck of the server alone', () => {
  for (const [luck, rich] of [[0, false], [0.89, false], [0.91, true], [0.999, true]]) {
    const p = createProfile('a', 'A')
    p.tutorialStep = 99
    p.rice = 100
    const g = play(p, () => luck).at(0, THROW.line - 1).wait(0.1).send('throw', { timing: 1, rich: true })
    assert.deepEqual(g.got('thrown').map((t) => [t.rich, t.sold, t.cash]), [[rich, 100, rich ? 150 : 100]])
  }
})

test('throws cannot be spammed, and bad messages do nothing', () => {
  const p = done(createProfile('a', 'A'))
  p.rice = 100
  const g = play(p).at(0, THROW.line - 1)
  g.send('throw', { timing: 'x' }).send('throw', null).send('constructor').send('unlock', {}).send('hatch', { id: 'rice' }).send('pet', { id: 'toString' }).send('buy', {}).send('claimQuest', { index: 'x' })
  assert.equal(p.rice, 100)
  g.send('throw', { timing: 99 })
  assert.equal(p.rice, 0)
  p.rice = 100
  g.send('throw', { timing: 1 })
  assert.equal(p.rice, 100)
  g.wait(2).send('throw', { timing: 1 })
  assert.equal(p.rice, 0)
})
