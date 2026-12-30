import { schema, t } from '@colyseus/schema'

/**
 * Synced state, kept deliberately small: only what other players need to draw you.
 * Everything private (XP, Power, passes, boosts...) goes to its owner alone as
 * 'profile' messages, never through the shared state.
 */
export const PlayerState = schema(
  {
    name: t.string(),
    /** Their verified Boxity account id ('' for guests), so chat can be matched to them. */
    uid: t.string(),
    x: t.float32(),
    y: t.float32(),
    z: t.float32(),
    /** Which way they face. */
    rotY: t.float32(),
    /** 'idle' | 'walk' | 'push' (at the gym) | 'jump' | 'throw' */
    anim: t.string(),
    /** The emote they're doing (shared/emotes.js), '' for none. */
    emote: t.string(),
    /** What their Bloxity avatar wears, as JSON `{ equipped, proportions }` ('' = base). */
    look: t.string(),
    /** Grains on the sushi they push (0 = none), and of which rice (balance RICES). */
    rice: t.float64(),
    using: t.string(),
    /** The pets with them (balance PETS), as 'a,b,c'. */
    pets: t.string(),
    /** The funny hat worn (balance HATS), '' for none. */
    hat: t.string(),
    cash: t.float64(),
    rebirths: t.uint16(),
    level: t.uint16(),
  },
  'PlayerState',
)

export const GameState = schema(
  {
    /** sessionId -> player */
    players: t.map(PlayerState),
    /** Short code for private lobbies ('' for public ones). */
    code: t.string(),
    isPrivate: t.boolean(),
  },
  'GameState',
)
