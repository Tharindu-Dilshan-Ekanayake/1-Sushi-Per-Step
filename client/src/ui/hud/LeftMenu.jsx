import { levelCap } from '@shared/balance'
import { formatClock, formatFull, formatNumber } from '@shared/format'
import { canRebirth, dailyStatus, playtimeStatus } from '@shared/logic'
import { questsReady } from '@shared/quests'

import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import { useTouch } from '../useTouch'
import { AlertBadge } from './parts'
import { u } from './style'

function Stat({ icon, size, fill, children }) {
  return (
    <span className="flex items-center" style={{ gap: u(12), fontSize: u(size), lineHeight: 1 }}>
      <Icon name={icon} size={u(size * 1.25)} />
      {/* Remounted on every change, so each new total pops. */}
      <span key={children} className="pp-bump">
        <StrokeText stroke={u(size * 0.2)} fill={fill}>
          {children}
        </StrokeText>
      </span>
    </span>
  )
}

/** Rebirths, Power and Cash. What a throw pays is counted once it has been eaten. */
export function Stats({ className = '', small = false }) {
  const rebirths = useGame((s) => s.profile.rebirths)
  const power = useGame((s) => s.profile.power)
  const cash = useGame((s) => s.profile.cash - (s.flight?.phase === 'fly' || s.flight?.phase === 'show' ? s.flight.cash : 0))
  return (
    <div className={`flex flex-col ${className}`} style={{ gap: u(small ? 6 : 12) }}>
      <div className={small ? 'flex' : 'contents'} style={{ gap: u(22) }}>
        <Stat icon="rebirth" size={small ? 36 : 44} fill="#ff9dc4">
          {formatNumber(rebirths)}
        </Stat>
        <Stat icon="power" size={small ? 36 : 44} fill="#ffe27a">
          {formatNumber(power)}
        </Stat>
      </div>
      <Stat icon="cash" size={small ? 54 : 66} fill="#8dff5c">{`$${formatFull(Math.max(0, cash))}`}</Stat>
    </div>
  )
}

function Tile({ icon, label, onClick, alert = false, children }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="pp-btn pointer-events-auto relative flex flex-col items-center" style={{ width: u(120) }}>
      <span className="relative" style={{ width: u(104), height: u(98) }}>
        <Icon name={icon} size={u(98)} />
        {children}
        {alert && <AlertBadge size={34} style={{ top: u(-6), right: u(-6) }} />}
      </span>
      <span style={{ fontSize: u(30), lineHeight: 1.1 }}>
        <StrokeText stroke={u(7)}>{label}</StrokeText>
      </span>
    </button>
  )
}

/** Tiles whose labels count down; the only part of the menu that ticks. */
function TimedTiles() {
  const profile = useGame((s) => s.profile)
  const session = useGame((s) => s.session)
  const openPanel = useGame((s) => s.openPanel)
  const now = useNow(1000)
  const daily = dailyStatus(profile, now)
  const gifts = playtimeStatus(session, now)
  const ready = gifts.some((g) => g.state === 'ready')
  const next = gifts.find((g) => g.state === 'locked')
  return (
    <>
      <Tile icon="calendar" label={formatClock(daily.resetsIn)} alert={daily.ready} onClick={() => openPanel('daily')}>
        <span className="pointer-events-none absolute inset-x-0 text-center" style={{ top: u(44), fontSize: u(38), color: '#22242c', lineHeight: 1 }}>
          {new Date(now).getUTCDate()}
        </span>
      </Tile>
      <Tile icon="gift" label={ready || !next ? 'FREE!' : formatClock(next.unlocksIn)} alert={ready} onClick={() => openPanel('gifts')} />
    </>
  )
}

function QuestTile() {
  const quests = useGame((s) => s.profile.quests)
  const openPanel = useGame((s) => s.openPanel)
  if (!quests.list.length) return null
  return <Tile icon="quest" label="Quests" alert={questsReady(quests)} onClick={() => openPanel('quests')} />
}

/** Rebirth, with how far you are towards the next one. */
function RebirthTile() {
  const openPanel = useGame((s) => s.openPanel)
  const ready = useGame((s) => canRebirth(s.profile))
  const share = useGame((s) => Math.floor((s.profile.level / levelCap(s.profile.rebirths)) * 100))
  return (
    <Tile icon="rebirth" label="Rebirth" alert={ready} onClick={() => openPanel('rebirth')}>
      {!ready && (
        <span className="absolute" style={{ right: u(-14), top: u(-2), fontSize: u(28), lineHeight: 1 }}>
          <StrokeText stroke={u(6)} fill="#8dff5c">
            {share}%
          </StrokeText>
        </span>
      )}
    </Tile>
  )
}

/** The left side: the menu; and what you have, where a joystick takes up the corner for it. */
export function LeftMenu() {
  const openPanel = useGame((s) => s.openPanel)
  const pets = useGame((s) => s.profile.stats.hatched > 0)
  const guided = useGame((s) => !guideOver(s))
  const touch = useTouch()
  return (
    <>
      <div className="hud-left pointer-events-none absolute flex flex-col" style={{ gap: u(20) }}>
        {touch && <Stats small />}
        <div className="grid grid-cols-2" style={{ gap: `${u(18)} ${u(14)}`, width: u(256) }}>
          <Tile icon="shop" label="Shop" onClick={() => openPanel('store')} />
          {/* Nothing in the way of the guide. */}
          {(!guided || pets) && <Tile icon="pets" label="Pets" onClick={() => openPanel('pets')} />}
          <RebirthTile />
          <TimedTiles />
          {!guided && <QuestTile />}
        </div>
      </div>
      {!touch && <Stats className="hud-stats pointer-events-none absolute" />}
    </>
  )
}

export default LeftMenu
