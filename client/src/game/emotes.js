import { emoteById } from '@shared/emotes'

import { sfx } from '../audio/sfx'
import { setEmote } from './avatar/avatars'
import { runtime } from './runtime'

/**
 * Your emotes. The room hears of them with your position (net/connection.js), and everyone
 * sees the same: the pose, and what it says in a bubble (remote/nameplates.js).
 */

/**
 * Plays emote `id` from the start. `still` ends it as soon as you move, for `ms` if given; one
 * the game plays by itself if it's `quiet`.
 */
export function playEmote(id, { ms, still, quiet = false } = {}) {
  const emote = emoteById(id)
  const { player, avatar } = runtime
  if (!emote || (player.frozen && !quiet)) return
  player.emoteUntil = performance.now() + (ms ?? emote.seconds * 1000)
  player.emoteStill = still ?? emote.still ?? false
  setEmote(avatar, id)
  if (!quiet) sfx.emote(id)
}

export function stopEmote() {
  setEmote(runtime.avatar, '')
}

/** Once a frame: over, or cut short by moving (`busy`: by having your hands full). */
export function keepEmote(now, moving, busy) {
  const { player, avatar } = runtime
  if (!avatar.emote) return
  if (now > player.emoteUntil || busy || (moving && player.emoteStill)) stopEmote()
}
