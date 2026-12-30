import { PET_SLOTS, PETS, PET_STARS } from '@shared/balance'
import { petBonus, teamBonus } from '@shared/logic'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { ChunkyButton } from '../hud/parts'
import { COLORS, GRADIENTS, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import Panel from './Panel'

/** One pet: yours to take along, or a shadow until you hatch it. */
function Pet({ pet }) {
  const count = useGame((s) => s.profile.pets[pet.id] || 0)
  const along = useGame((s) => s.profile.team.includes(pet.id))
  const full = useGame((s) => s.profile.team.length >= PET_SLOTS)
  const bonus = useGame((s) => petBonus(s.profile, pet.id))
  return (
    <div className="flex flex-col items-center text-center" style={{ padding: u(12), gap: u(6), background: along ? 'rgba(90, 218, 58, 0.4)' : 'rgba(12, 16, 34, 0.55)', border: `${u(5)} solid #1b1b1f`, borderRadius: u(14) }}>
      <span className="relative">
        <Icon name={count ? `pet:${pet.id}` : 'petUnknown'} size={u(128)} />
        {count > 1 && (
          <span className="absolute" style={{ right: u(-14), top: 0, fontSize: u(32), lineHeight: 1 }}>
            <StrokeText stroke={u(7)} fill="#ffe04a">
              x{count}
            </StrokeText>
          </span>
        )}
      </span>
      <span style={{ fontSize: u(29), lineHeight: 1 }}>
        <StrokeText stroke={u(6)}>{count ? pet.name : '???'}</StrokeText>
      </span>
      <span style={{ fontSize: u(29), lineHeight: 1 }}>
        <StrokeText stroke={u(6)} fill="#9dff5a">
          +{Math.round(bonus * 100)}% rice
        </StrokeText>
      </span>
      {count > 0 && (
        <ChunkyButton
          onClick={() => actions.pet(pet.id)}
          disabled={!along && full}
          title={`${along ? 'Leave' : 'Take'} ${pet.name}`}
          face={along ? COLORS.orange : full ? COLORS.grey : COLORS.blue}
          radius={12}
          className="w-full"
          style={{ height: `max(${u(66)}, 32px)` }}
        >
          <span style={{ fontSize: u(30) }}>
            <StrokeText stroke={u(7)}>{along ? 'LEAVE' : full ? 'FULL' : 'TAKE'}</StrokeText>
          </span>
        </ChunkyButton>
      )}
    </div>
  )
}

/** All your pets, and the three that walk with you. */
export function PetsPanel() {
  const team = useGame((s) => s.profile.team.length)
  const bonus = useGame((s) => teamBonus(s.profile))
  const any = useGame((s) => Object.keys(s.profile.pets).length > 0)
  return (
    <Panel title="Pets" icon="pets" width={1100} tint="58 40 92">
      <div className="flex items-center justify-between" style={{ marginBottom: u(16), paddingRight: `max(${u(50)}, 30px)`, gap: u(16) }}>
        <span style={{ fontSize: u(36), lineHeight: 1.1 }}>
          <StrokeText stroke={u(8)} gradient={GRADIENTS.gold}>
            {team}/{PET_SLOTS} with you: +{Math.round(bonus * 100)}% rice
          </StrokeText>
        </span>
        {any && (
          <ChunkyButton onClick={() => actions.pet()} title="Take the best" face={COLORS.green} radius={12} style={{ height: `max(${u(76)}, 34px)`, padding: `0 ${u(24)}`, flex: 'none' }}>
            <span style={{ fontSize: u(34) }}>
              <StrokeText stroke={u(7)}>TAKE BEST</StrokeText>
            </span>
          </ChunkyButton>
        )}
      </div>
      <div className="hat-grid grid" style={{ gap: u(14) }}>
        {PETS.map((pet) => (
          <Pet key={pet.id} pet={pet} />
        ))}
      </div>
      <p className="m-0 text-center" style={{ marginTop: u(16), fontSize: `max(${u(27)}, 11px)`, color: '#e6dcff' }}>
        {any ? `Hatch the same pet again and it gets stronger, up to ${PET_STARS} times.` : 'Hatch your first pet at the eggs, left of the leaderboards!'}
      </p>
    </Panel>
  )
}

export default PetsPanel
