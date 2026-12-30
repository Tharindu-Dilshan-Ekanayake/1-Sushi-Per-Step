import { useEffect } from 'react'

import { getQuality } from '../../store/quality'
import { putOn, setDressed, takeOff } from './avatars'
import { createPlainAvatar, disposeAvatar, loadAvatar } from './bake'
import { dropHat, takeHat } from './hats'

function wear(avatar, { mesh, crown }) {
  avatar.body.add(mesh)
  avatar.hat.position.y = crown
  return mesh
}

/**
 * Dresses `avatar`: a plain blocky player at once, their own Bloxity look as soon as it has
 * loaded. One that can't be loaded just leaves the plain one there. `avatar.dressed` says when that's settled;
 * never while it isn't `known` yet what they wear.
 */
export function useAvatar(avatar, { equipped, local = false, known = true }) {
  // By what's in it: the same outfit told again isn't a change of clothes.
  const outfit = JSON.stringify(equipped ?? null)
  useEffect(() => {
    let cancelled = false
    setDressed(avatar, false)
    let shown = wear(avatar, createPlainAvatar(avatar.limbs))
    const { avatarTexture, itemTriangles, avatarTriangles } = getQuality()
    loadAvatar({ equipped: JSON.parse(outfit), local, atlas: avatarTexture, itemTriangles, avatarTriangles, limbs: avatar.limbs })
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
      .finally(() => {
        if (!cancelled) setDressed(avatar, known)
      })
    return () => {
      cancelled = true
      disposeAvatar(shown)
    }
  }, [avatar, outfit, local, known])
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
