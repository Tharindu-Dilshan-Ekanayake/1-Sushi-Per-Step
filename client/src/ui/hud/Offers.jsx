import { PRODUCTS } from '@shared/balance'

import { sfx } from '../../audio/sfx'
import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { useTouch } from '../useTouch'
import { BuyButton, ChunkyButton, Price } from './parts'
import { COLORS, GRADIENTS, u } from './style'

/** An upgrade worth having: its icon hanging off the left end of a plate, and its price. */
function Offer({ sku, face = GRADIENTS.rainbow }) {
  const { name, icon } = PRODUCTS[sku]
  return (
    <BuyButton sku={sku} title={name} face={face} radius={18} style={{ width: u(330), height: u(116), justifyContent: 'flex-end', paddingRight: u(20) }}>
      <Icon name={icon} size={u(108)} style={{ position: 'absolute', left: u(-20), top: u(-4) }} />
      <span className="flex flex-col items-end" style={{ gap: u(6) }}>
        <span style={{ fontSize: u(name.length > 9 ? 34 : 42), lineHeight: 1 }}>
          <StrokeText stroke={u(9)}>{name}</StrokeText>
        </span>
        <Price sku={sku} size={32} />
      </span>
    </BuyButton>
  )
}

/** Auto Roll, once it's yours: on or off. */
function AutoRoll() {
  const on = useGame((s) => s.autoRoll)
  const toggle = useGame((s) => s.toggleAutoRoll)
  return (
    <ChunkyButton
      onClick={() => {
        sfx.click()
        toggle()
      }}
      title="Auto Roll"
      face={on ? COLORS.green : COLORS.grey}
      radius={18}
      style={{ width: u(330), height: u(96), justifyContent: 'flex-end', paddingRight: u(20) }}
    >
      <Icon name="auto" size={u(96)} style={{ position: 'absolute', left: u(-14), top: u(-6) }} />
      <span style={{ fontSize: u(36) }}>
        <StrokeText stroke={u(8)}>AUTO: {on ? 'ON' : 'OFF'}</StrokeText>
      </span>
    </ChunkyButton>
  )
}

/** The right side: what's worth having where you are, less what you have already. */
export function Offers() {
  const shown = useGame(guideOver)
  const training = useGame((s) => s.zone.cart >= 0)
  const passes = useGame((s) => s.profile.passes)
  // Held upright there's no room for these beside the card of a shelf, an egg or a cart.
  const card = useGame((s) => s.zone.stand >= 0 || s.zone.egg >= 0 || s.zone.near >= 0)
  // The jump button is under them then.
  const touch = useTouch()
  if (!shown) return null
  return (
    <div className={`hud-offers ${card ? 'hud-offers-card' : ''} ${touch ? 'hud-offers-touch' : ''} pointer-events-none absolute flex flex-col items-end`} style={{ gap: u(24) }}>
      {training ? (
        <>
          {!passes.powerX2 && <Offer sku="power_x2" />}
          {!passes.autoBubbles && <Offer sku="auto_bubbles" face="#aedaf9" />}
        </>
      ) : (
        <>
          {passes.autoRoll ? <AutoRoll /> : <Offer sku="auto_roll" face={COLORS.orange} />}
          {!passes.riceX2 && <Offer sku="rice_x2" />}
          {!passes.cashX2 && <Offer sku="cash_x2" />}
        </>
      )}
    </div>
  )
}
