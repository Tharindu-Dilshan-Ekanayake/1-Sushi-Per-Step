import { useGame } from '../../store/game'
import Icon from '../Icon'
import { Boost, Bubble } from './Bubble'
import { Emotes } from './Emotes'
import LeftMenu from './LeftMenu'
import LevelBar from './LevelBar'
import Moments from './Moments'
import { Offers } from './Offers'
import Throw from './Throw'
import { TopCenter } from './TopCenter'
import { BAR, u } from './style'

/** The cog in the corner. */
function SettingsButton() {
  const openPanel = useGame((s) => s.openPanel)
  return (
    <button
      type="button"
      aria-label="Settings"
      onClick={() => openPanel('settings')}
      className="pp-btn pointer-events-auto absolute flex items-center justify-center rounded-full"
      style={{ right: u(14), top: u(12), width: `max(${u(52)}, 30px)`, height: `max(${u(52)}, 30px)`, background: BAR }}
    >
      <Icon name="settings" size="70%" />
    </button>
  )
}

/** Connecting, reconnecting: a quiet line under the cog. */
function NetStatus() {
  const message = useGame((s) => s.net.message)
  if (!message) return null
  return (
    <div className="pp-font pointer-events-none absolute text-right" style={{ right: `max(${u(80)}, 52px)`, top: u(20), fontSize: `max(${u(26)}, 11px)`, color: '#ffffff', textShadow: '0 1px 2px #000, 0 0 3px #000', maxWidth: '40vw' }}>
      {message}
    </div>
  )
}

/**
 * The heads-up display: the menu and what you have on the left, what's worth buying on the
 * right, the guide and cards from the top, your sushi and level along the bottom.
 *
 * The root ignores pointer events so the canvas and joystick underneath keep working;
 * only the buttons themselves opt back in. It makes way for a throw, and fades behind an egg
 * or a rebirth.
 */
export function HUD() {
  const dimmed = useGame((s) => s.hatched !== null || s.reborn !== null)
  const throwing = useGame((s) => s.flight !== null)
  return (
    <div className="pp-font pointer-events-none absolute inset-0 z-20 text-white">
      <div className="absolute inset-0" style={{ opacity: dimmed ? 0.3 : 1, visibility: throwing ? 'hidden' : 'visible' }}>
        <LeftMenu />
        <Offers />
        <LevelBar />
        <TopCenter />
        <Boost />
        <Bubble />
        <Emotes />
        <SettingsButton />
        <NetStatus />
      </div>
      {throwing && <Throw />}
      <Moments />
    </div>
  )
}

export default HUD
