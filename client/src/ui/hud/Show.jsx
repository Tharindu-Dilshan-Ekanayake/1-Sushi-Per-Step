import { useCallback, useState } from 'react'

import { SHOWS } from '../../game/cutscenes'
import { runtime } from '../../game/runtime'
import { throwNow } from '../../game/throwing'
import StrokeText from '../StrokeText'
import { GRADIENTS, u } from './style'
import useEachFrame from './useEachFrame'
import useKey from './useKey'

/** Lines racing in from the edges: flat triangles, in one picture. `far` is how near the middle they get. */
function streaks(many, far, wide, colors) {
  return Array.from({ length: many }, (_, i) => {
    const a = ((i + ((i * 7) % 5) * 0.13) / many) * Math.PI * 2
    const at = far + ((i * 11) % 7) * 1.6
    const w = wide * (0.6 + ((i * 5) % 4) * 0.25)
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const points = [[50 + c * at, 50 + s * at], [50 + c * 90 - s * w, 50 + s * 90 + c * w], [50 + c * 90 + s * w, 50 + s * 90 - c * w]]
    return <polygon key={i} fill={colors[i % colors.length]} points={points.map((p) => p.map((v) => v.toFixed(1)).join()).join(' ')} />
  })
}
const EDGES = streaks(20, 47, 0.7, ['#ffd84a', '#ff9ad0', '#ffffff'])
const STRUCK = streaks(26, 27, 1.9, ['#ffffff', '#ffd21f', '#fff3b0'])

const Lines = ({ children }) => (
  <svg aria-hidden="true" className="pp-streaks absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
    {children}
  </svg>
)

/** The black bars of a film, in and out over whatever else is there. */
export function Bars({ on }) {
  return ['top', 'bottom'].map((side) => (
    <div
      key={side}
      className="pointer-events-none absolute inset-x-0"
      style={{ [side]: -1, height: '10%', background: '#000000', transform: on ? 'none' : `translateY(${side === 'top' ? -102 : 102}%)`, transition: 'transform 0.3s ease-out' }}
    />
  ))
}

/** The name of the throw, big. `out` = it's off already, and so is this. */
export function ShowTitle({ show, out = false }) {
  const { text } = SHOWS[show].words.find((w) => w.title)
  return (
    <div className={`${out ? 'pp-title-out' : 'pp-slam'} pointer-events-none absolute inset-x-0 flex justify-center text-center`} style={{ top: '14%', fontSize: `min(${u(130)}, 8.6vw)`, lineHeight: 1 }}>
      <StrokeText stroke="0.17em" gradient={GRADIENTS.gold}>
        {text}
      </StrokeText>
    </div>
  )
}

/** What's written over a PERFECT throw's film. A tap or Space goes to its end. */
export function Show({ show }) {
  const words = show ? SHOWS[show].words : null
  const [now, setNow] = useState(-1)
  const [struck, setStruck] = useState(false)
  useEachFrame(
    useCallback(() => {
      if (!words) return
      const { age, phase } = runtime.flight
      if (phase !== 'show') return
      setNow(words.findIndex((w) => age >= w.from && age < w.to))
      setStruck(age >= SHOWS[show].hit)
    }, [words, show]),
  )
  useKey('Space', throwNow)
  const word = words?.[now]
  return (
    <div className="pointer-events-auto absolute inset-0 cursor-pointer touch-none overflow-hidden" onPointerDown={throwNow}>
      <div className="pp-flash absolute inset-0" style={{ background: '#ffffff' }} />
      {show && <Lines>{struck ? STRUCK : EDGES}</Lines>}
      <div className="pp-perfect absolute inset-x-0 flex justify-center" style={{ top: '36%', fontSize: `min(${u(170)}, 14vw)`, lineHeight: 1 }}>
        <StrokeText stroke="0.16em" fill="#7dff4f">
          PERFECT!
        </StrokeText>
      </div>
      {word && !word.title && (
        <span key={word.text} className="pp-slam absolute" style={{ left: word.left, bottom: word.bottom, fontSize: `min(${u(140)}, 11vw)`, lineHeight: 1 }}>
          <StrokeText stroke="0.17em" gradient={GRADIENTS.gold}>
            {word.text}
          </StrokeText>
        </span>
      )}
      {word?.title && <ShowTitle show={show} />}
      {show && !struck && (
        <div className="absolute inset-x-0 flex justify-center" style={{ bottom: '2.5%', fontSize: `max(${u(32)}, 12px)`, opacity: 0.85 }}>
          <StrokeText stroke="0.2em">Tap to skip</StrokeText>
        </div>
      )}
    </div>
  )
}

export default Show
