import { useState } from 'react'

import { CARTS, EGGS, petById, RICES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { ricePerPush } from '@shared/logic'
import { RICE_STANDS, STAND } from '@shared/world'

import { sfx } from '../../audio/sfx'
import { placePlayer, runtime } from '../../game/runtime'
import { actions } from '../../net/actions'
import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { useTouch } from '../useTouch'
import { Cash, ChunkyButton, Cost, KeyCap } from './parts'
import { brick, COLORS, GRADIENTS, u } from './style'
import useKey from './useKey'

const CARD = { background: 'rgba(30, 32, 50, 0.92)', border: `${u(6)} solid #1b1b1f`, borderRadius: u(16) }

/** Shown for a moment each time you gain a level. */
function LevelUp() {
  const levelUp = useGame((s) => s.levelUp)
  const clear = useGame((s) => s.clearLevelUp)
  if (!levelUp) return null
  return (
    <div key={levelUp.id} onAnimationEnd={clear} className="pp-banner flex flex-col items-center" style={{ lineHeight: 1.05 }}>
      <span style={{ fontSize: u(62) }}>
        <StrokeText stroke={u(12)} gradient={GRADIENTS.gold}>
          Level Up!
        </StrokeText>
      </span>
      <span style={{ fontSize: u(44) }}>
        <StrokeText stroke={u(9)}>Level {levelUp.to}</StrokeText>
      </span>
    </div>
  )
}

function CardLine({ icon, children, fill }) {
  return (
    <span className="flex w-full items-center justify-center" style={{ gap: u(10), height: u(48), background: 'rgba(12, 14, 24, 0.6)', borderRadius: u(10), fontSize: u(30) }}>
      {icon && <Icon name={icon} size={u(38)} />}
      <StrokeText stroke={u(6)} fill={fill}>
        {children}
      </StrokeText>
    </span>
  )
}

/** A card's heading: its picture and name on a brick. */
function CardTitle({ icon, face, children }) {
  return (
    <span className="pp-studs flex w-full items-center justify-center" style={{ borderRadius: `${u(10)} ${u(10)} 0 0`, height: u(88), gap: u(14), ...brick(face) }}>
      <Icon name={icon} size={u(80)} />
      <span style={{ fontSize: u(42) }}>
        <StrokeText stroke={u(9)}>{children}</StrokeText>
      </span>
    </span>
  )
}

/** The card's one button, E on a keyboard. */
function CardButton({ onClick, face, label, price, off = false }) {
  const touch = useTouch()
  useKey('KeyE', onClick)
  return (
    <ChunkyButton onClick={onClick} title={label} face={face} radius={12} className="w-full" style={{ height: `max(${u(78)}, 36px)`, gap: u(16) }}>
      {!touch && !off && <KeyCap>E</KeyCap>}
      <span style={{ fontSize: u(40) }}>
        <StrokeText stroke={u(8)}>{label}</StrokeText>
      </span>
      {price !== undefined && <Cost amount={price} size={38} />}
    </ChunkyButton>
  )
}

/** The rice on the shelf you're at: what it gives, what it costs, and the button. */
function RiceCard({ index }) {
  const rice = RICES[index]
  const owned = useGame((s) => s.profile.rices.includes(rice.id))
  const used = useGame((s) => s.profile.using === rice.id)
  const enough = useGame((s) => s.profile.cash >= rice.price)
  // With your pets and boosts.
  const add = useGame((s) => ricePerPush({ ...s.profile, using: rice.id }, Date.now()))
  const act = () => {
    if (used) return
    if (owned) actions.use(rice.id)
    else actions.unlock(rice.id)
  }
  return (
    <div className="hud-card pp-drop flex flex-col items-center" style={{ width: u(470), ...CARD }}>
      <CardTitle icon={`rice:${rice.id}`} face={rice.id === 'white' ? '#c9b48a' : rice.dark}>
        {rice.name.toUpperCase()}
      </CardTitle>
      <span className="flex w-full flex-col items-center" style={{ padding: u(12), gap: u(10) }}>
        <CardLine icon="rice" fill="#ffe53b">
          +{formatNumber(add)} RICE PER PUSH
        </CardLine>
        <CardButton onClick={act} label={used ? 'ROLLING' : owned ? 'USE' : 'BUY'} price={owned ? undefined : rice.price} off={used} face={used ? COLORS.grey : owned ? COLORS.blue : enough ? COLORS.green : COLORS.grey} />
      </span>
    </div>
  )
}

/** The egg you're at: who might be in it. */
function EggCard({ index }) {
  const egg = EGGS[index]
  const pets = useGame((s) => s.profile.pets)
  const enough = useGame((s) => s.profile.cash >= egg.price)
  const act = () => actions.hatch(egg.id)
  return (
    <div className="hud-card pp-drop flex flex-col items-center" style={{ width: u(520), ...CARD }}>
      <CardTitle icon={`egg:${egg.id}`} face={egg.id === 'rice' ? '#c9b48a' : egg.spot}>
        {egg.name.toUpperCase()}
      </CardTitle>
      <span className="flex w-full flex-col items-center" style={{ padding: u(12), gap: u(10) }}>
        <span className="grid w-full grid-cols-3" style={{ gap: u(8) }}>
          {egg.pets.map(([id, chance]) => (
            <span key={id} className="flex flex-col items-center" style={{ padding: `${u(8)} 0`, background: 'rgba(12, 14, 24, 0.6)', borderRadius: u(10), gap: u(2) }}>
              <Icon name={`pet:${id}`} size={u(94)} style={pets[id] ? undefined : { opacity: 0.55 }} />
              <span style={{ fontSize: u(27), lineHeight: 1.1 }}>
                <StrokeText stroke={u(6)} fill="#9dff5a">
                  +{Math.round(petById(id).bonus * 100)}%
                </StrokeText>
              </span>
              <span style={{ fontSize: u(25), lineHeight: 1.1 }}>
                <StrokeText stroke={u(5)}>{chance}% luck</StrokeText>
              </span>
            </span>
          ))}
        </span>
        <CardButton onClick={act} label="HATCH" price={egg.price} face={enough ? COLORS.green : COLORS.grey} />
      </span>
    </div>
  )
}

/** A cart you can't push yet: what it takes. */
function CartCard({ index }) {
  const { mult, rebirths: need, color } = CARTS[index]
  const rebirths = useGame((s) => s.profile.rebirths)
  const openPanel = useGame((s) => s.openPanel)
  const more = need - rebirths
  return (
    <div className="hud-card pp-drop flex flex-col items-center" style={{ width: u(470), ...CARD }}>
      <CardTitle icon="lock" face={color}>
        x{mult} POWER
      </CardTitle>
      <span className="flex w-full flex-col items-center" style={{ padding: u(12), gap: u(10) }}>
        <CardButton onClick={() => openPanel('rebirth')} label={`${more} MORE REBIRTH${more === 1 ? '' : 'S'}`} face={COLORS.pink} />
      </span>
    </div>
  )
}

/** The rice after your best one, once you have the Cash for it: and a way straight to its shelf. */
function CanBuy() {
  const next = useGame((s) => (guideOver(s) ? RICES.findIndex((r) => !s.profile.rices.includes(r.id)) : -1))
  const enough = useGame((s) => next > 0 && s.profile.cash >= RICES[next].price)
  const [closed, setClosed] = useState(-1)
  if (!enough || closed === next) return null
  const rice = RICES[next]
  const go = () => {
    sfx.click()
    const { x, z } = RICE_STANDS[next]
    runtime.camera.yaw = Math.PI / 2
    placePlayer(x + STAND.size / 2 + 1.2, 0, z, { yaw: -Math.PI / 2 })
  }
  return (
    <div className="hud-card pp-drop pointer-events-auto relative flex items-center" style={{ padding: `${u(12)} ${u(18)}`, gap: u(16), ...CARD }}>
      <Icon name={`rice:${rice.id}`} size={u(92)} />
      <span className="flex flex-col" style={{ gap: u(6) }}>
        <span style={{ fontSize: u(26), lineHeight: 1 }}>
          <StrokeText stroke={u(6)} gradient={GRADIENTS.gold}>
            YOU CAN NOW BUY
          </StrokeText>
        </span>
        <span style={{ fontSize: u(38), lineHeight: 1 }}>
          <StrokeText stroke={u(8)}>{rice.name.toUpperCase()}</StrokeText>
        </span>
      </span>
      <ChunkyButton onClick={go} title="Go to the shop" face={COLORS.green} radius={12} style={{ height: `max(${u(76)}, 34px)`, padding: `0 ${u(18)}`, gap: u(10) }}>
        <Cash amount={rice.price} size={34} fill="#ffffff" />
      </ChunkyButton>
      <button type="button" aria-label="Close" onClick={() => setClosed(next)} className="pp-btn flex items-center justify-center" style={{ width: `max(${u(56)}, 30px)`, height: `max(${u(56)}, 30px)` }}>
        <Icon name="close" size="70%" />
      </button>
    </div>
  )
}

function Toast() {
  const toast = useGame((s) => s.toast)
  const clear = useGame((s) => s.clearToast)
  if (!toast) return null
  return (
    <div key={toast.id} onAnimationEnd={clear} className="pp-hint text-center" style={{ fontSize: u(46), maxWidth: '80vw' }}>
      <StrokeText stroke={u(10)} gradient={GRADIENTS.gold} style={{ whiteSpace: 'normal' }}>
        {toast.text}
      </StrokeText>
    </div>
  )
}

/** Everything that hangs from the top of the screen, stacked so nothing overlaps. */
export function TopCenter() {
  const { stand: at, egg, near } = useGame((s) => s.zone)
  // What you've just bought is up there.
  const stand = useGame((s) => (s.unlocked ? -1 : at))
  const locked = useGame((s) => near >= 0 && s.profile.rebirths < CARTS[near].rebirths)
  const card = stand >= 0 || egg >= 0 || locked
  return (
    <div className="hud-top pointer-events-none absolute inset-x-0 flex flex-col items-center" style={{ gap: u(16) }}>
      {!card && <CanBuy />}
      {!card && <LevelUp />}
      {stand >= 0 && <RiceCard key={stand} index={stand} />}
      {stand < 0 && egg >= 0 && <EggCard key={egg} index={egg} />}
      {stand < 0 && egg < 0 && locked && <CartCard key={near} index={near} />}
      <Toast />
    </div>
  )
}
