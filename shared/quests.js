import { ZONES } from './balance.js'

/**
 * Daily quests: three a day, the same three for everyone, sized to how far each player has
 * got. What's done of them is kept in the save (`profile.quests`); session.js counts.
 */

/** A day's quests, and what each finished one pays, in throws as good as your best. */
export const QUESTS_A_DAY = 3
export const QUEST_THROWS = 2
/** And once all three are claimed: this many on top, with a boost. */
export const QUEST_BONUS = { cash: 500, throws: 4, boost: 'cash', ms: 10 * 60 * 1000 }

/**
 * `goal` is how much it takes; `zone(best)`, for somebody whose best throw ended in zone
 * `best` (0 = the first), counts only throws at least that far.
 */
const KINDS = {
  throw: { icon: 'throw', goal: 8, text: ({ goal }) => `Throw ${goal} sushi` },
  roll: { icon: 'sushi', goal: 1500, text: ({ goal }) => `Roll ${goal} metres of rice` },
  train: { icon: 'power', goal: 5, text: ({ goal }) => `Train ${goal} minutes at the gym` },
  bubbles: { icon: 'bubble', goal: 12, text: ({ goal }) => `Pop ${goal} bubbles` },
  zone: { icon: 'flag', goal: 3, zone: (best) => best, text: ({ goal, zone }) => `Throw ${goal} times to ${ZONES[zone].name}${zone < ZONES.length - 1 ? ' or further' : ''}` },
  hatch: { icon: 'egg', goal: 3, text: ({ goal }) => `Hatch ${goal} eggs` },
  gifts: { icon: 'gift', goal: 3, text: ({ goal }) => `Open ${goal} free gifts` },
}

export const questText = (quest) => KINDS[quest.kind].text(quest)
export const questIcon = (quest) => KINDS[quest.kind].icon

export const noQuests = () => ({ day: -1, list: [], bonus: false })

/** Day `day`'s quests for a player whose best throw ended in zone `best`. */
export function rollQuests(day, best) {
  const kinds = Object.keys(KINDS)
  const list = []
  // Each day picks from what's left; the multipliers only shuffle.
  for (let i = 0, seed = day * 7919 + 13; i < QUESTS_A_DAY; i += 1, seed = (seed * 31 + 17) % 1_000_003) {
    const [kind] = kinds.splice(seed % kinds.length, 1)
    const { goal, zone } = KINDS[kind]
    const quest = { kind, goal, done: 0, claimed: false }
    if (zone) quest.zone = zone(best)
    list.push(quest)
  }
  return { day, list, bonus: false }
}

/** Saved quests, or none if anything about them is off. */
export function cleanQuests(raw) {
  const good = (q) => q && Object.hasOwn(KINDS, q.kind) && Number.isInteger(q.goal) && q.goal > 0 && Number.isFinite(q.done) && q.done >= 0 && (q.kind !== 'zone' || Boolean(ZONES[q.zone]))
  if (!Number.isInteger(raw?.day) || !Array.isArray(raw.list) || raw.list.length !== QUESTS_A_DAY || !raw.list.every(good)) return noQuests()
  return {
    day: raw.day,
    list: raw.list.map(({ kind, goal, done, claimed, zone }) => ({ kind, goal, done: Math.min(goal, done), claimed: claimed === true, ...(kind === 'zone' && { zone }) })),
    bonus: raw.bonus === true,
  }
}

/** Anything to collect: a finished quest, or the bonus for all of them. */
export const questsReady = ({ list, bonus }) => list.some((q) => q.done >= q.goal && !q.claimed) || (list.length > 0 && !bonus && list.every((q) => q.claimed))
