import { PRODUCTS } from '@shared/balance'
import { formatNumber } from '@shared/format'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { brick, COLORS, u } from './style'

/** Red circular "!" attention badge. */
export function AlertBadge({ size = 44, style }) {
  return (
    <span
      className="pointer-events-none absolute flex items-center justify-center rounded-full"
      style={{
        width: u(size),
        height: u(size),
        background: '#ee2436',
        boxShadow: `0 0 0 ${u(4)} #1b1b1f`,
        fontSize: u(size * 0.7),
        ...style,
      }}
    >
      <StrokeText stroke={u(4)}>!</StrokeText>
    </span>
  )
}

/** A key to press, on a white cap. */
export function KeyCap({ children }) {
  return (
    <span className="flex items-center justify-center" style={{ width: u(40), height: u(40), borderRadius: u(8), background: '#ffffff', color: '#1b1b1f', fontSize: u(28), lineHeight: 1 }}>
      {children}
    </span>
  )
}

/** An amount of Cash. */
export function Cash({ amount, size = 34, fill = '#8dff5c' }) {
  return (
    <span className="inline-flex items-center" style={{ gap: u(size * 0.14), fontSize: u(size), lineHeight: 1 }}>
      <Icon name="cash" size={u(size * 1.15)} />
      <StrokeText stroke={u(size * 0.24)} fill={fill}>
        ${formatNumber(amount)}
      </StrokeText>
    </span>
  )
}

/** What something costs: green once you have it. */
export function Cost({ amount, size = 34 }) {
  const enough = useGame((s) => s.profile.cash >= amount)
  return <Cash amount={amount} size={size} fill={enough ? '#8dff5c' : '#ffffff'} />
}
export const Price = ({ sku, size }) => <Cost amount={PRODUCTS[sku].price} size={size} />

/**
 * The game's studded toy-brick button: a flat bright face with a light top edge, a black
 * outline, and a dark lip it presses down into (see .pp-chunky). Children are centred.
 */
export function ChunkyButton({ onClick, face = COLORS.blue, className = '', style, children, disabled, title, radius = 14, border = 5 }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`pp-btn pp-chunky pointer-events-auto relative flex items-center justify-center ${className}`}
      style={{ ...brick(face), borderRadius: u(radius), border: `${u(border)} solid #1b1b1f`, ...style }}
    >
      {children}
    </button>
  )
}

/** A button that buys `sku` with Cash; short of them, the server says how many are missing. */
export function BuyButton({ sku, ...props }) {
  return <ChunkyButton onClick={() => actions.buy(sku)} {...props} />
}
