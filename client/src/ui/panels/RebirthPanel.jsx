import { CARTS, levelCap, rebirthMultiplier } from '@shared/balance'
import { formatMultiplier, formatNumber } from '@shared/format'
import { canRebirth } from '@shared/logic'

import { sfx } from '../../audio/sfx'
import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { ChunkyButton } from '../hud/parts'
import { brick, COLORS, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import Panel from './Panel'

/** One side of a before-and-after line: a coloured brick with its icon before the words. */
function Brick({ icon, face, children }) {
  return (
    <span className="pp-studs relative flex flex-1 items-center justify-center" style={{ height: u(100), gap: u(8), ...brick(face), border: `${u(5)} solid #1b1b1f`, borderRadius: u(6) }}>
      <Icon name={icon} size={u(64)} />
      <span style={{ fontSize: u(36) }}>
        <StrokeText stroke={u(8)}>{children}</StrokeText>
      </span>
    </span>
  )
}

function Line({ icon, face, before, after }) {
  return (
    <div className="flex items-center" style={{ gap: u(34) }}>
      <Brick icon={icon} face={face}>
        {before}
      </Brick>
      <Icon name="arrowDown" size={u(56)} style={{ transform: 'rotate(-90deg)' }} />
      <Brick icon={icon} face={face}>
        {after}
      </Brick>
    </div>
  )
}

/** Trade your level and Power for three times the Power from every push, forever. The rest stays. */
export function RebirthPanel() {
  const rebirths = useGame((s) => s.profile.rebirths)
  const level = useGame((s) => s.profile.level)
  const ready = useGame((s) => canRebirth(s.profile))
  const power = useGame((s) => s.profile.power)
  const need = levelCap(rebirths)
  const cart = CARTS.find((c) => c.rebirths === rebirths + 1)
  return (
    <Panel title={`Rebirth ${rebirths + 1}`} icon="rebirth" width={950} tint="128 26 44">
      <div className="flex flex-col" style={{ gap: u(12) }}>
        <div className="flex justify-around" style={{ fontSize: u(34) }}>
          <StrokeText stroke={u(7)}>Before</StrokeText>
          <StrokeText stroke={u(7)}>After</StrokeText>
        </div>
        <Line icon="power" face={COLORS.blue} before={`${formatMultiplier(rebirthMultiplier(rebirths))} Power`} after={`${formatMultiplier(rebirthMultiplier(rebirths + 1))} Power`} />
        <Line icon="throw" face={COLORS.orange} before={`${formatNumber(power)} • Lv ${level}`} after="100 • Lv 1" />
        {cart && (
          <span className="text-center" style={{ fontSize: u(34) }}>
            <StrokeText stroke={u(7)} fill={cart.color}>
              Opens the x{cart.mult} cart at the gym!
            </StrokeText>
          </span>
        )}
        <span className="text-center" style={{ fontSize: u(32), marginTop: u(6) }}>
          <StrokeText stroke={u(7)} fill="#d99bff">
            Resets your Power and level. You keep the rest!
          </StrokeText>
        </span>
        <div className="relative mx-auto overflow-hidden" style={{ width: '80%', height: u(66), background: '#1f2433', border: `${u(5)} solid #ffffff`, borderRadius: u(4) }}>
          <div className="absolute inset-0 origin-left" style={{ transform: `scaleX(${Math.min(1, level / need)})`, background: '#34e01a' }} />
          <div className="absolute inset-0 flex items-center justify-center" style={{ fontSize: u(34) }}>
            <StrokeText stroke={u(7)}>
              Level {level}/{need}
            </StrokeText>
          </div>
        </div>
        <div className="flex justify-center" style={{ gap: u(26), marginTop: u(10) }}>
          <ChunkyButton
            onClick={ready ? actions.rebirth : sfx.error}
            title="Rebirth"
            face={ready ? COLORS.green : COLORS.grey}
            radius={8}
            style={{ width: u(296), height: u(84) }}
          >
            <span style={{ fontSize: u(40) }}>
              <StrokeText stroke={u(8)}>Rebirth</StrokeText>
            </span>
          </ChunkyButton>
        </div>
      </div>
    </Panel>
  )
}

export default RebirthPanel
