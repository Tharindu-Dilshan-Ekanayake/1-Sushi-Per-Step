import { useCallback, useRef, useState } from 'react'

import { PERFECT, RICH, TRACK_METRES, zoneAt, ZONES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { THROW } from '@shared/world'

import { PAID, RICH_COMES } from '../../game/actors/customers'
import { runtime, placePlayer } from '../../game/runtime'
import { dropAim, throwNow } from '../../game/throwing'
import { useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { useTouch } from '../useTouch'
import { ChunkyButton } from './parts'
import { Bars, Show, ShowTitle } from './Show'
import { COLORS, GRADIENTS, u } from './style'
import useEachFrame from './useEachFrame'
import useKey from './useKey'

/** Outlined text whose words change every frame: hand its element to `write`. */
function LiveText({ refTo, stroke, fill }) {
  return (
    <span ref={refTo} className="pp-text">
      <span aria-hidden="true" className="pp-text-stroke" style={{ WebkitTextStrokeWidth: stroke }} />
      <span className="pp-text-fill" style={{ color: fill }} />
    </span>
  )
}
function write(el, text) {
  if (!el || el.lastChild.textContent === text) return
  for (const copy of el.children) copy.textContent = text
}

/** How far to each side of the middle a colour of the meter reaches (0 to 1), and which. */
const BANDS = [
  [1, '#f0384a'],
  [0.62, '#ff9a2e'],
  [0.34, '#ffe03a'],
  [1 - PERFECT, '#4fe03a'],
]

/** The meter at the line: stop it in the green. Anywhere on the screen, or Space. */
function Aim() {
  const marker = useRef(null)
  const touch = useTouch()
  useEachFrame(
    useCallback(() => {
      if (marker.current) marker.current.style.transform = `translateX(${(runtime.flight.meter * 100).toFixed(2)}%)`
    }, []),
  )
  useKey('Space', throwNow)
  const back = (e) => {
    e.stopPropagation()
    dropAim()
    placePlayer(runtime.player.mover.x, 0, THROW.line + 2.4, { soft: true })
  }
  return (
    <div className="pointer-events-auto absolute inset-0 cursor-pointer touch-none" onPointerDown={throwNow}>
      <div className="hud-meter absolute inset-x-0 flex flex-col items-center" style={{ gap: u(14) }}>
        <span className="pp-breathe" style={{ fontSize: `min(${u(70)}, 9vw)`, lineHeight: 1 }}>
          <StrokeText stroke="0.18em" gradient={GRADIENTS.gold}>
            {touch ? 'TAP TO THROW!' : 'CLICK TO THROW!'}
          </StrokeText>
        </span>
        <div className="relative" style={{ width: `min(${u(860)}, 88vw)`, height: u(84), border: `${u(8)} solid #171b27`, borderRadius: u(18), background: '#171b27' }}>
          {BANDS.map(([half, color]) => (
            <span key={color} className="absolute inset-y-0" style={{ left: `${50 - half * 50}%`, width: `${half * 100}%`, background: color, borderRadius: half === 1 ? u(9) : 0 }} />
          ))}
          <span ref={marker} className="absolute inset-0" style={{ willChange: 'transform' }}>
            <span className="absolute" style={{ left: u(-12), top: u(-18), width: u(24), bottom: u(-18), background: '#ffffff', border: `${u(6)} solid #171b27`, borderRadius: u(12) }} />
          </span>
        </div>
      </div>
      <div className="absolute" style={{ left: u(30), bottom: u(30) }} onPointerDown={back}>
        <ChunkyButton title="Back" face={COLORS.slate} style={{ minWidth: `max(${u(190)}, 76px)`, height: `max(${u(92)}, 40px)`, fontSize: `max(${u(42)}, 16px)` }}>
          <StrokeText stroke="0.2em">BACK</StrokeText>
        </ChunkyButton>
      </div>
    </div>
  )
}

/** While it flies: how far, through which zone, and what it's worth there. */
function Flying({ flight }) {
  const metres = useRef(null)
  const worth = useRef(null)
  const you = useRef(null)
  const best = useGame((s) => (s.flight?.record ? 0 : s.profile.stats.best))
  const { rice, show } = flight
  useKey('Space', throwNow)
  useEachFrame(
    useCallback(() => {
      const m = runtime.flight.metres
      write(metres.current, `${Math.round(m)} m`)
      write(worth.current, `$${formatNumber(rice)} x${formatNumber(ZONES[zoneAt(m)].mult)}`)
      if (you.current) you.current.style.transform = `translateX(${((m / TRACK_METRES) * 100).toFixed(2)}%)`
    }, [rice]),
  )
  const mark = (label, top, fill) => (
    <span className="absolute flex flex-col items-center" style={{ left: 0, top: u(top), transform: 'translateX(-50%)', fontSize: u(24), lineHeight: 1 }}>
      <StrokeText stroke={u(5)} fill={fill}>
        {label}
      </StrokeText>
    </span>
  )
  return (
    <div className="pointer-events-auto absolute inset-0 touch-none" onPointerDown={throwNow}>
      <div className={`${show ? 'pp-late' : ''} absolute inset-x-0 flex flex-col items-center`} style={{ top: u(34), gap: u(20) }}>
        <span style={{ fontSize: `min(${u(110)}, 13vw)`, lineHeight: 1 }}>
          <LiveText refTo={metres} stroke="0.16em" fill="#ffe04a" />
        </span>
        <div className="relative flex" style={{ width: `min(${u(1080)}, 82vw)`, height: u(44), border: `${u(6)} solid #171b27`, borderRadius: u(22), background: '#171b27' }}>
          {ZONES.map((z, i) => (
            <span key={z.id} className="h-full flex-1" style={{ background: z.color, borderLeft: i ? `${u(3)} solid #171b27` : 0, borderRadius: i === 0 ? `${u(16)} 0 0 ${u(16)}` : i === ZONES.length - 1 ? `0 ${u(16)} ${u(16)} 0` : 0 }} />
          ))}
          {best > 0 && (
            <span className="absolute inset-0" style={{ transform: `translateX(${(best / TRACK_METRES) * 100}%)` }}>
              <span className="absolute" style={{ left: u(-3), top: u(-8), bottom: u(-8), width: u(6), background: '#ffffff' }} />
              {mark('BEST', -34, '#ffffff')}
            </span>
          )}
          <span ref={you} className="absolute inset-0" style={{ willChange: 'transform' }}>
            <Icon name="sushi" size={u(66)} style={{ position: 'absolute', left: u(-33), top: u(-17) }} />
            {mark('YOU', 54, '#ffe04a')}
          </span>
        </div>
        <span style={{ fontSize: `min(${u(74)}, 8.5vw)`, lineHeight: 1, marginTop: u(30) }}>
          <LiveText refTo={worth} stroke="0.18em" fill="#ffffff" />
        </span>
      </div>
      {show && <ShowTitle show={show} out />}
      <div className="absolute inset-x-0 flex justify-center" style={{ bottom: u(40), fontSize: `max(${u(34)}, 13px)`, opacity: 0.85 }}>
        <StrokeText stroke="0.2em">{rice > 0 ? 'Tap to speed up' : ''}</StrokeText>
      </div>
    </div>
  )
}

/** How far along the rich man is: not there yet, on his way, or he has paid. */
const richStep = () => (runtime.flight.age > PAID ? 2 : runtime.flight.age > RICH_COMES + 0.15 ? 1 : 0)

/** Down and eaten: what it paid, and what the rich man makes of it. */
function Feast({ flight }) {
  const { metres, record, cash, sold, rich, zone } = flight
  const [step, setStep] = useState(0)
  useEachFrame(useCallback(() => rich && setStep(richStep()), [rich]))
  const paid = rich && step === 2
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 flex flex-col items-center" style={{ top: u(34), gap: u(18) }}>
        <span className="flex items-baseline" style={{ gap: u(24), fontSize: `min(${u(110)}, 13vw)`, lineHeight: 1 }}>
          <StrokeText stroke="0.16em" fill="#ffe04a">
            {metres} m
          </StrokeText>
        </span>
        {record && (
          <span className="pp-pop-in" style={{ fontSize: `min(${u(60)}, 7.5vw)`, lineHeight: 1 }}>
            <StrokeText stroke="0.18em" fill="#ff8a5c">
              NEW RECORD!
            </StrokeText>
          </span>
        )}
        <span style={{ fontSize: `min(${u(46)}, 6vw)`, lineHeight: 1 }}>
          <StrokeText stroke="0.2em" fill={ZONES[zone].color}>
            {ZONES[zone].name} x{formatNumber(ZONES[zone].mult)}
          </StrokeText>
        </span>
        <span key={paid ? 'paid' : 'sold'} className="pp-pop-in" style={{ fontSize: `min(${u(150)}, 17vw)`, lineHeight: 1, animationDelay: paid ? '0s' : '0.35s' }}>
          <StrokeText stroke="0.15em" fill={paid ? '#ffe04a' : '#8dff5c'}>
            +${formatNumber(rich && !paid ? sold : cash)}
          </StrokeText>
        </span>
      </div>
      {rich && step > 0 && (
        <div className="pp-slam pointer-events-none absolute inset-x-0 flex justify-center" style={{ bottom: '9%', paddingRight: 'max(0px, 70vw - 70vh)', fontSize: `min(${u(120)}, 11vw)`, lineHeight: 1 }}>
          <StrokeText stroke="0.17em" gradient={GRADIENTS.gold}>
            RICH MAN! x{RICH.pays}
          </StrokeText>
        </div>
      )}
    </>
  )
}

/** Everything on screen for a throw, from the line to the last crumb. */
export function Throw() {
  const flight = useGame((s) => s.flight)
  if (!flight) return null
  const { phase } = flight
  const film = phase === 'show' || (phase === 'wait' && flight.perfect)
  return (
    <>
      <Bars on={phase === 'show'} />
      {phase === 'aim' && <Aim />}
      {film && <Show show={flight.show} />}
      {phase === 'fly' && <Flying flight={flight} />}
      {(phase === 'feast' || phase === 'back') && <Feast flight={flight} />}
    </>
  )
}

export default Throw
