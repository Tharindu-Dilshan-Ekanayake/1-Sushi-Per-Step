import { useProgress } from '@react-three/drei'
import { useEffect, useState } from 'react'

import { useGame } from '../store/game'
import LoadingSushi from './LoadingSushi'
import StrokeText from './StrokeText'

const TIPS = [
  'Every step over the rice makes your sushi bigger!',
  'Stop the meter in the green for a PERFECT throw!',
  'The further it flies, the more each grain pays.',
  'More Power at the gym = longer throws.',
  'Better rice gives you more grains per step.',
  'Pop the bubbles at the gym for extra Power!',
  'Rebirth for three times the Power, forever.',
  'Pets bring you extra rice. Hatch an egg!',
  'Two of the same pet make it stronger.',
  'The rice grows back in a few seconds.',
  'Come back tomorrow for a bigger daily reward.',
  'A rubber duck on your head? See the Shop!',
  'Finish all three daily quests for a bonus!',
  'You keep training while you are away.',
]

/**
 * The loading screen's backdrop, the lobby under a cyan sky in plain CSS (no image to
 * download): a few puffy clouds, the brick wall, and the striped lawn. Layers, top first.
 */
const cloud = (x, y, s) =>
  [[-7, 1.6, 4.2], [0, 0, 6], [7, 1.4, 4.6]].map(([dx, dy, r]) => `radial-gradient(circle at ${x + dx * s}% ${y + dy * s}%, #ffffff 0 ${r * s}vmin, transparent ${r * s + 0.15}vmin)`).join(', ')
const YARD_BACKDROP = [
  cloud(16, 17, 1),
  cloud(80, 11, 1.2),
  cloud(60, 30, 0.7),
  'repeating-linear-gradient(90deg, #5fe03a 0 9vw, #52cc30 9vw 18vw) bottom / 100% 26% no-repeat',
  'repeating-linear-gradient(90deg, #ff8a2e 0 5vw, #ee7a22 5vw 10vw) 0 74% / 100% 17% no-repeat',
  'linear-gradient(180deg, #19b9f2 0%, #b8f4f4 70%)',
].join(', ')

/** Waiting for a room longer than this (ms), the tip makes way for why. */
const LONG_WAIT_MS = 6000

/**
 * Full-screen loading overlay. Progress is drei's asset loader progress, blended with a
 * time-based creep so a single large download never looks frozen, and it only reaches
 * 100% when you're in: the scene drawn, a room joined, your save there and everybody dressed.
 *
 * @param {{ built: boolean, done: boolean }} props `built` once the scene is up
 */
export function LoadingScreen({ built, done }) {
  const { progress } = useProgress()
  const [creep, setCreep] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [long, setLong] = useState(false)
  const wait = useGame((s) => (s.arrived ? 'Dressing everyone…' : s.net.message))
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)])

  useEffect(() => {
    if (done) return undefined
    const id = setInterval(() => setCreep((c) => c + ((built ? 99 : 90) - c) * 0.06), 120)
    return () => clearInterval(id)
  }, [built, done])

  useEffect(() => {
    if (!built || done) return undefined
    const id = setTimeout(() => setLong(true), LONG_WAIT_MS)
    return () => clearTimeout(id)
  }, [built, done])

  useEffect(() => {
    if (!done) return undefined
    const id = setTimeout(() => setHidden(true), 450)
    return () => clearTimeout(id)
  }, [done])

  if (hidden) return null
  const shown = done ? 100 : Math.max(creep, Math.min(95, progress * 0.95))

  return (
    <div
      className="pp-font absolute inset-0 z-[100] flex flex-col items-center justify-center transition-opacity duration-500"
      style={{
        opacity: done ? 0 : 1,
        background: YARD_BACKDROP,
        // By height as well: on a phone held sideways it all has to fit.
        gap: 'min(32px, 3vh)',
      }}
    >
      <div style={{ fontSize: 'min(14px, 2.2vh, 3.3vw)' }}>
        <LoadingSushi />
      </div>

      {/* The game's name: +1 SUSHI over PER STEP, tilted like a sticker. */}
      <h1 className="m-0 flex flex-col items-center text-center leading-none" style={{ transform: 'rotate(-3deg)' }}>
        <span style={{ fontSize: 'clamp(60px, min(11vw, 22vh), 132px)' }}>
          <StrokeText
            stroke="0.15em"
            gradient="linear-gradient(180deg, #fff27a 0%, #ffc61e 45%, #ff6a2a 100%)"
          >
            +1 SUSHI
          </StrokeText>
        </span>
        <span style={{ fontSize: 'clamp(30px, min(6vw, 12vh), 66px)', marginTop: '-0.1em' }}>
          <StrokeText stroke="0.16em" gradient="linear-gradient(180deg, #ffffff 0%, #ffffff 55%, #ffe36b 56%, #ffb21e 100%)">
            PER STEP
          </StrokeText>
        </span>
        <span className="text-base md:text-xl" style={{ marginTop: '0.4em' }}>
          <StrokeText stroke={5}>ROLL • THROW • SELL • REBIRTH</StrokeText>
        </span>
      </h1>

      <div className="w-[min(560px,80vw)]">
        <div className="relative h-9 rounded-xl border-4 border-black bg-black/40">
          <div
            // Scaled, not resized: it moves while the game is starting up, and a transform
            // never needs a layout.
            className="h-full origin-left rounded-md transition-transform duration-200"
            style={{ transform: `scaleX(${shown / 100})`, background: 'linear-gradient(180deg, #fff27a 0%, #ffc61e 50%, #ff9a12 100%)' }}
          />
          <div className="absolute inset-0 flex items-center justify-center text-lg">
            <StrokeText stroke={5}>{done ? 'READY!' : `LOADING ${Math.round(shown)}%`}</StrokeText>
          </div>
        </div>
        {/* One line, however long: a little wider than the bar on a phone held upright. */}
        <p className="mt-2 text-center" style={{ margin: '8px -8vw 0', fontSize: 'min(18px, 3.5vw)' }}>
          <StrokeText stroke={4}>{long && !done ? (wait ?? 'Finding you a room…') : tip}</StrokeText>
        </p>
      </div>
    </div>
  )
}

export default LoadingScreen
