import { REGROW } from './balance.js'
import { FIELD, inField } from './world.js'

/**
 * One player's own rice field: where they've rolled it bare, and since when. The server pays
 * by it; what the client draws (game/world/RiceField.jsx) follows the same path, only finer.
 */

const CELL = 2
const COLS = Math.ceil((FIELD.maxX - FIELD.minX) / CELL)
const ROWS = Math.ceil((FIELD.maxZ - FIELD.minZ) / CELL)
/** Still the same pass over a patch, not a second one (s). */
const SAME_PASS = 1

export class Field {
  constructor() {
    this.eaten = new Float64Array(COLS * ROWS).fill(-Infinity)
  }

  /** Rolls over (x, z) at `time` (s); true if there was rice there. */
  roll(x, z, time) {
    if (!inField(x, z)) return false
    const i = Math.floor((z - FIELD.minZ) / CELL) * COLS + Math.floor((x - FIELD.minX) / CELL)
    const age = time - this.eaten[i]
    if (age < SAME_PASS) return true
    if (age < REGROW) return false
    this.eaten[i] = time
    return true
  }
}
