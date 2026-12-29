import { useEffect } from 'react'

import { getQuality } from '../../store/quality'
import { putOn, takeOff } from './avatars'
import { createPlainAvatar, disposeAvatar, loadAvatar } from './bake'
import { dropHat, takeHat } from './hats'

function wear(avatar, { mesh, crown }) {
  avatar.body.add(mesh)
  avatar.hat.position.y = crown
  return mesh
}

/**
 * Dresses `avatar`: a plain blocky player at once, their own Bloxity look as soon as it has
 * loaded. One that can't be loaded just leaves the plain one there.
 */
export function useAvatar(avatar, { equipped, proportions, local = false, onReady }) {
  useEffect(() => {
    let cancelled = false
    let shown = wear(avatar, createPlainAvatar(avatar.limbs))
    const { avatarTexture, itemTriangles, avatarTriangles } = getQuality()
    loadAvatar({ equipped, proportions, local, atlas: avatarTexture, itemTriangles, avatarTriangles, limbs: avatar.limbs })
      .then((look) => {
        if (!look) return
        if (cancelled) {
          disposeAvatar(look.mesh)
          return
        }
        disposeAvatar(shown)
        shown = wear(avatar, look)
      })
      .catch((err) => console.warn('[avatar] unavailable, showing a plain one', err))
      .finally(() => !cancelled && onReady?.())
    return () => {
      cancelled = true
      disposeAvatar(shown)
    }
  }, [avatar, equipped, proportions, local, onReady])
}

/** Puts funny hat `id` ('' = none) on `avatar`'s head, over whatever it wears. */
export function useHat(avatar, id) {
  useEffect(() => {
    if (!id) return undefined
    const mesh = takeHat(id)
    putOn(avatar, mesh)
    return () => {
      takeOff(avatar, mesh)
      dropHat(mesh)
    }
  }, [avatar, id])
}
