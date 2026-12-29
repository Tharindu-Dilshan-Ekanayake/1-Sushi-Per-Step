import { useCallback, useEffect, useState } from 'react'

import { EGGS, petById, riceById } from '@shared/balance'
import { formatMultiplier, formatNumber } from '@shared/format'

import { sfx } from '../../audio/sfx'
import { useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { Rays } from './Rays'
import { GRADIENTS, u } from './style'

/** Closes on a click anywhere or a key, but not by the one that opened it. */
function useDismiss(close, afterMs = 700) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setArmed(true), afterMs)
    return () => clearTimeout(id)
  }, [afterMs])
  useEffect(() => {
    if (!armed) return undefined
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [armed, close])
  return armed ? close : undefined
}

function Continue() {
  return (
    <span className="pp-breathe" style={{ fontSize: `min(${u(38)}, 4.6vw)` }}>
      <StrokeText stroke="0.18em">Click anywhere to continue</StrokeText>
    </span>
  )
}

/** A new rice, in passing: you can roll on under it. */
function Unlocked({ id }) {
  const setUnlocked = useGame((s) => s.setUnlocked)
  const rice = riceById(id)
  return (
    <div className="pp-result-in pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center" style={{ top: '24%', lineHeight: 1.05 }} onAnimationEnd={(e) => e.target === e.currentTarget && setUnlocked(null)}>
      <span className="relative flex">
        <Rays size={`min(${u(560)}, 80vw)`} color="rgba(255, 226, 120, 0.55)" />
        <Icon name={`rice:${id}`} size={`min(${u(240)}, 32vw)`} className="relative" />
      </span>
      <span style={{ fontSize: `min(${u(104)}, 11vw)` }}>
        <StrokeText stroke="0.17em" fill={rice.color}>
          {rice.name.toUpperCase()}!
        </StrokeText>
      </span>
      <span style={{ fontSize: `min(${u(60)}, 7vw)` }}>
        <StrokeText stroke="0.2em" fill="#9dff5a">
          +{formatNumber(rice.add)} RICE PER PUSH
        </StrokeText>
      </span>
    </div>
  )
}

/** How long the egg shakes before it opens (ms). */
const SHAKE_MS = 1000

/** The egg shakes, and there's a pet. */
function Hatched({ egg, pet, isNew, count }) {
  const setHatched = useGame((s) => s.setHatched)
  const close = useCallback(() => setHatched(null), [setHatched])
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => {
      setOpen(true)
      sfx.reveal()
    }, SHAKE_MS)
    return () => clearTimeout(id)
  }, [])
  const dismiss = useDismiss(close, SHAKE_MS + 500)
  const { name, bonus } = petById(pet)
  const { pets, spot } = EGGS.find((e) => e.id === egg)
  const chance = pets.find(([id]) => id === pet)[1]
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center" style={{ gap: u(14), background: 'rgba(16, 14, 26, 0.68)' }} onPointerDown={dismiss}>
      <span className="relative flex items-center justify-center" style={{ width: `min(${u(420)}, 46vh)`, height: `min(${u(420)}, 46vh)` }}>
        {open ? (
          <>
            <Rays size={`min(${u(760)}, 80vh)`} color={spot} />
            <Icon name={`pet:${pet}`} size="100%" className="pp-pop-in relative" />
          </>
        ) : (
          <Icon name={`egg:${egg}`} size="88%" className="pp-egg" />
        )}
      </span>
      {open && (
        <>
          <span className="pp-pop-in" style={{ fontSize: `min(${u(92)}, 10vw)`, lineHeight: 1 }}>
            <StrokeText stroke="0.17em" gradient={GRADIENTS.gold}>
              {name.toUpperCase()}!
            </StrokeText>
          </span>
          <span style={{ fontSize: `min(${u(56)}, 6.6vw)`, lineHeight: 1.1 }}>
            <StrokeText stroke="0.2em" fill="#9dff5a">
              +{Math.round(bonus * 100)}% RICE
            </StrokeText>
          </span>
          <span style={{ fontSize: `min(${u(40)}, 5vw)`, lineHeight: 1.1 }}>
            <StrokeText stroke="0.2em" fill={isNew ? '#ff9dc4' : '#cfe6ff'}>
              {isNew ? `NEW! (${chance}% chance)` : `You have ${count}: it gets stronger!`}
            </StrokeText>
          </span>
          <Continue />
        </>
      )}
    </div>
  )
}

const CONFETTI = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37.7) % 100}%`,
  color: ['#ff4f80', '#ffd21f', '#5be03a', '#4fb4ff', '#d99bff', '#ffffff'][i % 6],
  delay: `${(i % 9) * 0.17}s`,
  time: `${2.2 + (i % 5) * 0.4}s`,
}))

function Reborn({ rebirths, multiplier, cart }) {
  const setReborn = useGame((s) => s.setReborn)
  const close = useCallback(() => setReborn(null), [setReborn])
  const dismiss = useDismiss(close)
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center overflow-hidden" style={{ gap: u(16), background: 'rgba(16, 14, 26, 0.68)' }} onPointerDown={dismiss}>
      {CONFETTI.map((c, i) => (
        <span key={i} className="pp-confetti absolute" style={{ left: c.left, top: '-4%', width: u(16), height: u(26), background: c.color, animationDelay: c.delay, animationDuration: c.time }} />
      ))}
      <span className="pp-pop-in" style={{ fontSize: `min(${u(124)}, 14vw)`, lineHeight: 1 }}>
        <StrokeText stroke="0.16em" gradient={GRADIENTS.gold} style={{ transform: 'rotate(-3deg)' }}>
          REBIRTH!
        </StrokeText>
      </span>
      <span style={{ fontSize: `min(${u(72)}, 8vw)`, lineHeight: 1 }}>
        <StrokeText stroke="0.17em" fill="#d99bff">
          REBIRTH {rebirths}
        </StrokeText>
      </span>
      <span className="relative flex items-center justify-center" style={{ width: u(320), height: u(300) }}>
        <Rays size={u(560)} color="rgba(217, 120, 255, 0.75)" />
        <Icon name="rebirth" size={u(280)} className="relative" />
      </span>
      {cart && (
        <span style={{ fontSize: `min(${u(56)}, 6.4vw)` }}>
          <StrokeText stroke="0.2em" fill="#9dff5a">
            x{cart} CART UNLOCKED!
          </StrokeText>
        </span>
      )}
      <span style={{ fontSize: `min(${u(60)}, 7vw)` }}>
        <StrokeText stroke="0.2em">{formatMultiplier(multiplier)} POWER FOREVER!</StrokeText>
      </span>
      <Continue />
    </div>
  )
}

/** The big celebrations, one at a time. */
export function Moments() {
  const unlocked = useGame((s) => s.unlocked)
  const hatched = useGame((s) => s.hatched)
  const reborn = useGame((s) => s.reborn)
  return (
    <>
      {unlocked && <Unlocked key={unlocked.id} id={unlocked.id} />}
      {hatched && <Hatched key={hatched.id} {...hatched} />}
      {reborn && <Reborn {...reborn} />}
    </>
  )
}

export default Moments
