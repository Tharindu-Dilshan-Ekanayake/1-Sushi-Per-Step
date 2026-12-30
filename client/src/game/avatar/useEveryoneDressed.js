import { useEffect, useState } from 'react'

import { remotePlayers } from '../../net/remotePlayers'
import { runtime } from '../runtime'

/** A slow avatar server never keeps you out: this long for your own look (ms), and this long for the others'. */
const YOURS_MS = 7000
const THEIRS_MS = 3500
const LOOK_EVERY_MS = 60

/**
 * True once you and everybody who is in the room have your own looks on (useAvatar.js), or it has taken
 * too long: whoever is still plain then changes in the game.
 *
 * @param {boolean} here you're in the room and the scene is up
 */
export function useEveryoneDressed(here) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!here || done) return undefined
    const since = performance.now()
    // Seen twice, so there's been a frame with them all in it: their textures are on the GPU.
    let seen = 0
    const id = setInterval(() => {
      const waited = performance.now() - since
      let ok = runtime.avatar.dressed || waited > YOURS_MS
      if (waited < THEIRS_MS) for (const r of remotePlayers.values()) ok &&= r.avatar.dressed
      seen = ok ? seen + 1 : 0
      if (seen > 1) setDone(true)
    }, LOOK_EVERY_MS)
    return () => clearInterval(id)
  }, [here, done])
  return done
}
