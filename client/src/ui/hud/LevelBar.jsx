import { BOOSTS, FIRST_ROLL, xpForLevel } from '@shared/balance'
import { formatClock, formatFull, formatNumber } from '@shared/format'
import { canRebirth } from '@shared/logic'

import { guideStep, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import { useTouch } from '../useTouch'
import { BAR, COLORS, PLATE, u } from './style'

/** The boosts running, and for how much longer. */
function Boosts() {
  const boosts = useGame((s) => s.profile.boosts)
  const now = useNow(1000)
  const on = BOOSTS.filter((b) => boosts[b] > now)
  if (!on.length) return null
  return (
    <div className="flex" style={{ gap: u(14) }}>
      {on.map((b) => (
        <span key={b} className="flex items-center" style={{ height: u(50), padding: `0 ${u(18)} 0 ${u(8)}`, gap: u(8), borderRadius: u(25), background: PLATE, fontSize: u(28) }}>
          <Icon name={b} size={u(42)} />
          <StrokeText stroke={u(6)} fill="#a8ff5c">
            x2 {formatClock(boosts[b] - now)}
          </StrokeText>
        </span>
      ))}
    </div>
  )
}

/** One line over your sushi: what to do next while the guide is on, or how to get off a treadmill. */
function Hint() {
  const step = useGame(guideStep)
  const rice = useGame((s) => s.profile.rice)
  const { cart, stand } = useGame((s) => s.zone)
  const touch = useTouch()
  let text = step?.text
  if (step?.id === 'roll') text = `Roll your sushi (${Math.min(FIRST_ROLL, rice)}/${FIRST_ROLL})`
  else if (step?.id === 'throw' && rice === 0) text = 'Roll some rice first!'
  else if (step?.id === 'buy' && stand === 1) text = touch ? 'Tap BUY!' : 'Press E to buy!'
  else if (!step && cart >= 0) text = 'Move to leave'
  if (!text) return null
  return (
    <span key={step?.id ?? 'leave'} className="pp-drop" style={{ padding: `${u(10)} ${u(34)}`, borderRadius: u(12), background: 'rgba(20, 22, 34, 0.55)', fontSize: `max(${u(38)}, 14px)`, lineHeight: 1.1 }}>
      <StrokeText stroke="0.2em">{text}</StrokeText>
    </span>
  )
}

/** The grains on your sushi. */
function Rice() {
  const rice = useGame((s) => s.profile.rice)
  return (
    <span className="flex items-center" style={{ gap: u(12), fontSize: u(46), lineHeight: 1 }}>
      <Icon name="sushi" size={u(58)} />
      <StrokeText stroke={u(9)} fill="#ffe04a">
        RICE {formatNumber(rice)}
      </StrokeText>
    </span>
  )
}

function Bar() {
  const level = useGame((s) => s.profile.level)
  const xp = useGame((s) => s.profile.xp)
  const full = useGame((s) => canRebirth(s.profile))
  const openPanel = useGame((s) => s.openPanel)
  const need = xpForLevel(level)
  return (
    <button
      type="button"
      aria-label={`Level ${level}`}
      disabled={!full}
      onClick={() => openPanel('rebirth')}
      className={`relative block p-0 ${full ? 'pp-btn pointer-events-auto' : ''}`}
      style={{ width: u(690), maxWidth: '96vw', height: u(78), background: BAR, border: `${u(7)} solid #171b27`, borderRadius: u(14), color: 'inherit', font: 'inherit' }}
    >
      <div className="absolute inset-0 origin-left" style={{ transform: `scaleX(${full ? 1 : Math.min(1, xp / need)})`, transition: 'transform 0.2s ease-out', background: full ? COLORS.pink : COLORS.gold, borderRadius: u(8) }} />
      <div className={`absolute inset-0 flex items-center ${full ? 'justify-center' : 'justify-between'}`} style={{ padding: `0 ${u(24)}`, fontSize: u(42) }}>
        <StrokeText stroke={u(9)}>{full ? `Level ${level} - REBIRTH NOW!` : `Level ${level}`}</StrokeText>
        {!full && (
          <StrokeText stroke={u(9)}>
            {formatFull(xp)} / {formatFull(need)}
          </StrokeText>
        )}
      </div>
    </button>
  )
}

/** The bottom of the screen: your boosts, your sushi and your level. */
export function LevelBar() {
  return (
    <div className="hud-bottom pointer-events-none absolute flex flex-col items-center" style={{ gap: u(10) }}>
      <Boosts />
      <Hint />
      <Rice />
      <Bar />
    </div>
  )
}

export default LevelBar
