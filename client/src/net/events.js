import { BUBBLES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { knobValues, setKnobs } from '@shared/knobs'

import { sfx } from '../audio/sfx'
import { burst, queueStepFx } from '../game/fx/fxQueue'
import { runtime } from '../game/runtime'
import { thrown } from '../game/throwing'
import { getGame, guideOver, guideStep } from '../store/game'

/** A point above you. */
const atPlayer = (dy = 1.2) => {
  const p = runtime.player.position
  return { x: p.x, y: p.y + dy, z: p.z }
}

function leveledUp(from, to) {
  sfx.levelUp()
  getGame().showLevelUp(from, to)
  burst({ ...atPlayer(1.6), count: 20, palette: 'power', speed: 6 })
}

/**
 * Applies one authority event to the client: updates the store and kicks off any
 * visual effect. The same handler serves the Colyseus connection and offline mode.
 */
export function handleServerEvent(type, payload) {
  const game = getGame()
  switch (type) {
    case 'profile': {
      const guided = guideStep(game)
      game.setProfile(payload.profile, payload.session)
      if (guided && guideOver(getGame())) {
        sfx.reveal()
        game.showToast('TUTORIAL COMPLETE!')
        burst({ ...atPlayer(2), count: 40, palette: 'confetti', speed: 8 })
      }
      break
    }

    case 'knobs':
      // What a Boxity event changes: rules here, looks in game/Haze.jsx.
      setKnobs(payload.knobs)
      game.setKnobs(knobValues())
      break

    case 'rolled': {
      const { gain, rice, xp, level, from } = payload
      game.patchProfile({ rice, xp, level })
      queueStepFx({ text: `+${formatNumber(gain)}` })
      sfx.roll(runtime.avatar.roll.using, runtime.avatar.roll.r)
      if (level > from) leveledUp(from, level)
      break
    }

    case 'trained': {
      const { gain, power, xp, level, from, bubble } = payload
      game.patchProfile({ power, xp, level })
      queueStepFx({ text: `+${formatNumber(gain)}`, power: true, bubble: bubble && game.boost?.kind })
      sfx.gain()
      if (level > from) leveledUp(from, level)
      break
    }

    case 'thrown':
      thrown(payload)
      break

    case 'bubble':
      game.setBubble(payload)
      sfx.reveal()
      break

    case 'popped': {
      const kind = BUBBLES.find((b) => b.id === payload.kind)
      game.setBoost({ kind: payload.kind, until: Date.now() + kind.seconds * 1000 })
      sfx.coins(4)
      break
    }

    case 'missed':
      game.setMissed(payload.total)
      break

    case 'unlocked':
      sfx.buy()
      sfx.reveal()
      game.setUnlocked({ id: payload.id })
      burst({ ...atPlayer(2), count: 40, palette: 'confetti', speed: 8 })
      break

    case 'hatched':
      sfx.buy()
      game.setHatched({ ...payload, id: Date.now() })
      break

    case 'rebirth':
      sfx.rebirth()
      game.closePanel()
      game.setReborn(payload)
      burst({ ...atPlayer(2), count: 60, palette: 'confetti', speed: 9 })
      break

    case 'reward':
      // A daily, a playtime gift, a rewarded ad or something bought landed.
      sfx.buy()
      burst({ ...atPlayer(2), count: 40, palette: 'gold', speed: 8 })
      game.showToast(`${payload.label}!`)
      break

    case 'away':
      game.setAway(payload)
      break

    case 'quests':
      game.patchProfile({ quests: payload.quests })
      if (payload.finished) {
        sfx.reveal()
        game.showToast('Quest done! Collect your Cash!')
      }
      break

    case 'refused':
      sfx.error()
      if (payload.reason === 'cash') game.showToast(`You need $${formatNumber(payload.need)} more!`)
      break

    default:
      break
  }
}
