import { create } from 'zustand'

import { TUTORIAL } from '@shared/balance'
import { knobValues } from '@shared/knobs'
import { createProfile, createSession, guideDone } from '@shared/logic'

/**
 * Everything the UI renders from. Written by the network layer (profile, events) and
 * the 10 Hz game ticker (where you are, your throw) - never from a frame loop.
 *
 * Components must select narrowly (`useGame((s) => s.profile.cash)`), so a push of rice
 * re-renders the level bar and nothing else.
 */

/** Players in one room (server/src/rooms/GameRoom.js MAX_CLIENTS). */
export const MAX_PLAYERS = 10

export const useGame = create((set) => ({
  /** Authoritative copy of the player's save, as last sent by the server. */
  profile: createProfile('local', 'Player'),
  /** Per-connection state: session start, claimed playtime rewards. */
  session: createSession(Date.now()),
  /** True once the first real profile has arrived. */
  profileLoaded: false,
  /** True once the 3D scene is up; non-essential start-up work waits for it. */
  playable: false,
  /** True once you stand in a room (or play offline): the loading screen stays until then. */
  arrived: false,

  net: {
    /** 'connecting' | 'online' | 'offline' | 'replaced' */
    mode: 'connecting',
    lobbyId: null,
    /** Short code friends join with, for private lobbies. */
    code: null,
    isPrivate: false,
    players: 1,
    maxPlayers: MAX_PLAYERS,
    message: null,
  },
  leaderboards: null,
  /** What a Boxity event may change (shared/knobs.js), as it is now. */
  knobs: knobValues(),

  /**
   * Where you are: at which shelf, egg or cart (`near`; `cart` is the one you're pushing), and
   * `place`: 'field' | 'throw' | ''.
   */
  zone: { stand: -1, egg: -1, cart: -1, near: -1, place: '' },
  /** Your throw: { phase, ...what it came to }, or null (game/throwing.js). */
  flight: null,
  /** Whether Auto Roll is switched on, once you own it. */
  autoRoll: true,

  /** Which modal panel is open: 'rebirth' | 'daily' | 'gifts' | 'store' | ... */
  panel: null,
  /** What you trained while you were gone: { ms, power, from, to }. */
  away: null,

  /** A rice just bought, shown off full screen: { id }. */
  unlocked: null,
  /** An egg just opened: { egg, pet, isNew, count }. */
  hatched: null,
  /** The rebirth just made: { rebirths, multiplier, cart }. */
  reborn: null,
  /** The last level-up: { from, to, id }. */
  levelUp: null,
  /** The gym's bubble to pop: { id, kind }, and how many got away. */
  bubble: null,
  missed: 0,
  /** A popped bubble's boost: { kind, until }. */
  boost: null,
  /** A short celebration banner: { text, id }. */
  toast: null,

  // --- Actions -----------------------------------------------------------------

  setProfile: (profile, session) => set((s) => ({ profile, session: session || s.session, profileLoaded: true })),
  patchProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
  setNet: (patch) => set((s) => ({ net: { ...s.net, ...patch } })),
  setKnobs: (knobs) => set({ knobs }),
  setZone: (zone) => set({ zone }),
  setFlight: (flight) => set({ flight }),
  toggleAutoRoll: () => set((s) => ({ autoRoll: !s.autoRoll })),
  setPlayable: () => set({ playable: true }),
  setArrived: (arrived) => set({ arrived }),
  setLeaderboards: (leaderboards) => set({ leaderboards }),

  openPanel: (panel) => set({ panel }),
  closePanel: () => set({ panel: null }),
  togglePanel: (panel) => set((s) => ({ panel: s.panel === panel ? null : panel })),

  setAway: (away) => set({ away, panel: 'away' }),
  setUnlocked: (unlocked) => set({ unlocked }),
  setHatched: (hatched) => set({ hatched }),
  setReborn: (reborn) => set({ reborn }),
  showLevelUp: (from, to) => set({ levelUp: { from, to, id: Date.now() } }),
  clearLevelUp: () => set({ levelUp: null }),
  setBubble: (bubble) => set({ bubble }),
  setMissed: (missed) => set({ missed, bubble: null }),
  setBoost: (boost) => set({ boost, bubble: null }),
  showToast: (text) => set({ toast: { text, id: Date.now() } }),
  clearToast: () => set({ toast: null }),
}))

/** Non-reactive snapshot for timers and non-React code. */
export const getGame = () => useGame.getState()

/**
 * The guide's step for a new player, or null: when it's over, and until the save has
 * arrived - somebody who has played before mustn't be greeted as if they were new.
 */
export const guideStep = (s) => (s.profileLoaded && TUTORIAL[s.profile.tutorialStep]) || null
export const guideOver = (s) => guideDone(s.profile)
