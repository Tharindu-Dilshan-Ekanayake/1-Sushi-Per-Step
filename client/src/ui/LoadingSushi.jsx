import { iconUrl } from './icons'

/** A sushi hopping along while the game loads. Transforms only, sized in `em`. */
export function LoadingSushi() {
  return (
    <div className="pp-sushi" style={{ width: '9em', height: '9em' }}>
      <img src={iconUrl('sushi')} alt="" draggable={false} className="pp-sushi-roll block h-full w-full" />
    </div>
  )
}

export default LoadingSushi
