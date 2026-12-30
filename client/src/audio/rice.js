/**
 * The two sounds the game is about: rolling rice up, and a sushi being eaten.
 *
 * - Rolling: a soft rain of grains for as long as you go, and a tune on top that falls in with the music:
 *   on its beat, in the chord it's playing (TUNE). Each rice has an instrument of its own.
 * - Eating: crisp seaweed, little voices going "nyom", and a "yum!" in harmony when it's gone.
 *
 * Both are heard all the time, so they are worked out once, in idle moments after the audio engine is
 * built; playing one back takes two audio nodes. Quiet, and nothing low (see steps.js).
 */

const RATE = 24000
/** The pitch the instruments are worked out at: C5. A note is one of them played faster or slower. */
const C5 = 523.25

const RAIN = 0.0075
const NOTE = 0.017
const CRUNCH = 0.075
const NYOM = 0.06
const YUM = 0.055

/**
 * What you play as you roll, an eighth at a time over the eight bars of the music (C Am F G, twice), as MIDI
 * notes, 0 for a rest. A few high ones while the music sings its hook; when that rests, the tune is yours.
 */
const TUNE = [
  [79, 0, 84, 0, 0, 88, 0, 84],
  [81, 0, 84, 0, 0, 88, 0, 84],
  [81, 0, 84, 0, 0, 89, 0, 84],
  [79, 0, 83, 0, 0, 86, 0, 83],
  [72, 76, 79, 84, 0, 79, 76, 0],
  [69, 72, 76, 81, 0, 76, 84, 0],
  [69, 72, 77, 81, 0, 77, 84, 0],
  [71, 74, 79, 83, 0, 79, 86, 0],
].flat()
/** The rain goes on this long after a push (s), then dies down. */
const HOLD = 0.2
/** On a long walk the notes fade to this much, over about so many; a rest brings them back. */
const FADED = 0.6
const FADE_NOTES = 40

/** Each rice's instrument, how fine its grains sound, and how loud the same note an octave up comes along. */
const VOICES = {
  white: ['kalimba', 1, 0],
  red: ['koto', 1.05, 0],
  black: ['marimba', 0.85, 0],
  mixed: ['kalimba', 0.95, 0.4],
  matcha: ['marimba', 1.1, 0.4],
  sakura: ['koto', 1.15, 0.4],
  sesame: ['musicbox', 1.25, 0],
  ocean: ['drop', 0.9, 0],
  lava: ['drop', 0.8, 0.4],
  crystal: ['bell', 1.3, 0],
  galaxy: ['musicbox', 1.05, 0.4],
  golden: ['bell', 1.2, 0.4],
}

/** A new sound of `seconds`, filled by `fill(data)`, at full volume and without a click at its end; one that `loops` has none. */
function render(ctx, seconds, fill, loops = false) {
  const buffer = ctx.createBuffer(1, Math.round(seconds * RATE), RATE)
  const data = buffer.getChannelData(0)
  fill(data)
  let peak = 0.0001
  for (let i = 0; i < data.length; i += 1) peak = Math.max(peak, Math.abs(data[i]))
  for (let i = 0; i < data.length; i += 1) data[i] *= (loops ? 1 : Math.min(1, (data.length - i) / 480)) / peak
  return buffer
}

/** Adds one tiny crack at `at` seconds, ringing at `pitch` and gone after about 3 x `fade`. */
function crack(data, at, level, pitch, fade) {
  const start = Math.round(at * RATE)
  const end = Math.min(data.length, start + Math.round(fade * 6 * RATE))
  const w = (2 * Math.PI * pitch) / RATE
  for (let i = start; i < end; i += 1) {
    const n = i - start
    const rough = 0.6 + 0.8 * Math.random()
    data[i] += Math.sin(n * w) * rough * level * Math.exp(-n / RATE / fade)
  }
}

/** Grains pouring over each other like in a rain stick, soft and even; its end runs on into its start. */
const RAIN_SECONDS = 2.2
const rain = (data) => {
  const { length } = data
  for (let k = 0; k < RAIN_SECONDS * 170; k += 1) {
    const start = Math.floor(Math.random() * length)
    const w = (2 * Math.PI * (950 + Math.random() ** 2 * 2100)) / RATE
    const level = 0.25 + Math.random() ** 3 * 0.75
    const fade = 0.002 + Math.random() * 0.004
    for (let n = 0; n < fade * 6 * RATE; n += 1) data[(start + n) % length] += Math.sin(n * w) * level * Math.min(1, n / 14) * Math.exp(-n / RATE / fade)
  }
}

/** Seaweed bitten through: one crisp snap, then it crumbles. */
const crunch = (data) => {
  crack(data, 0, 1.5, 1500 + Math.random() * 300, 0.007)
  for (let i = 0; i < 22; i += 1) {
    const at = 0.004 + Math.random() ** 1.4 * 0.075
    crack(data, at, (0.4 + Math.random() * 0.6) * (1 - at * 8), 1300 + Math.random() * 2600, 0.002 + Math.random() * 0.004)
  }
}

/** A struck or plucked thing: `[times the pitch, how loud, gone after about 3 x this (s)]` for each of its tones. */
const struck = (tones) => (data) => {
  for (const [times, level, fade] of tones) {
    const w = (2 * Math.PI * C5 * times) / RATE
    for (let i = 0; i < data.length; i += 1) {
      const t = i / RATE
      data[i] += Math.sin(i * w) * level * Math.min(1, t / 0.003) * Math.exp(-t / fade)
    }
  }
}

/** A koto's string: a burst of noise going round and round, a little softer each time. */
const STRING = Math.round(RATE / C5)
const koto = (data) => {
  for (let i = 0; i < STRING; i += 1) data[i] = Math.random() * 2 - 1
  // The softer the pluck, the less it buzzes.
  for (let pass = 0; pass < 2; pass += 1) for (let i = STRING - 1; i > 0; i -= 1) data[i] = (data[i] + data[i - 1]) / 2
  // Whatever doesn't swing round the middle would never die down: a thud.
  let middle = 0
  for (let i = 0; i < STRING; i += 1) middle += data[i] / STRING
  for (let i = 0; i < STRING; i += 1) data[i] -= middle
  for (let i = STRING + 1; i < data.length; i += 1) data[i] = 0.497 * (data[i - STRING] + data[i - STRING - 1])
}
/** What that string really sounds at: going round takes half a sample longer. */
const KOTO_PITCH = RATE / (STRING + 0.5)

/** A drop of water: its note slides up into place. */
const drop = (data) => {
  let turn = 0
  for (let i = 0; i < data.length; i += 1) {
    const t = i / RATE
    turn += (2 * Math.PI * C5 * (1 - 0.45 * Math.exp(-t / 0.018))) / RATE
    data[i] = (Math.sin(turn) + 0.2 * Math.sin(turn * 2)) * Math.min(1, t / 0.004) * Math.exp(-t / 0.07)
  }
}

/** The value at `u` (0-1) of a line through evenly spaced `points`. */
function along(points, u) {
  const at = u * (points.length - 1)
  const i = Math.min(points.length - 2, Math.floor(at))
  return points[i] + (points[i + 1] - points[i]) * (at - i)
}

/**
 * A little voice: a buzz at `pitch` through the two hollows of a mouth, `low` and `high` (Hz). They are
 * what makes a vowel, and moving them says a word.
 */
const voice = ({ pitch, low, high, loud }) => (data) => {
  let phase = 0
  let a1 = 0
  let b1 = 0
  let a2 = 0
  let b2 = 0
  const ring = 0.975
  for (let i = 0; i < data.length; i += 1) {
    const u = i / data.length
    phase = (phase + along(pitch, u) / RATE) % 1
    // A rounded saw: bright enough to speak, without the rasp.
    const buzz = (1 - 2 * phase) * Math.min(1, phase * 12) + (Math.random() - 0.5) * 0.06
    const y1 = buzz + 2 * ring * Math.cos((2 * Math.PI * along(low, u)) / RATE) * a1 - ring * ring * b1
    b1 = a1
    a1 = y1
    const y2 = buzz + 2 * ring * Math.cos((2 * Math.PI * along(high, u)) / RATE) * a2 - ring * ring * b2
    b2 = a2
    a2 = y2
    data[i] = (y1 + y2 * 0.7) * along(loud, u)
  }
}

const NYOM_WORD = { pitch: [250, 330, 290, 235], low: [280, 560, 760, 420, 290], high: [2100, 1500, 1150, 950, 900], loud: [0, 0.8, 1, 0.5, 0] }
const YUM_WORD = { pitch: [262, 330, 330, 330, 325], low: [290, 720, 700, 300, 280, 280], high: [2200, 1350, 1200, 1050, 1000, 1000], loud: [0, 1, 0.9, 0.6, 0.45, 0] }
/** Who's eating: how high each one's voice is. */
const EATERS = [1, 1.32, 0.86, 1.55]
/** The "yum!" of all of them together, a chord: how high, how much later (s), how loud. */
const CHOIR = [[1, 0, 1], [1.26, 0.05, 0.8], [1.498, 0.09, 0.7]]

/** Runs `jobs` one at a time, each when the browser has nothing better to do. */
function whenIdle(jobs) {
  const next = () => {
    jobs.shift()()
    if (jobs.length) later()
  }
  const later = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(next, { timeout: 300 })
    else setTimeout(next, 30)
  }
  later()
}

export function createRice(ctx, destination, echo) {
  const crunches = []
  const instruments = {
    kalimba: { buffer: null, tune: 1, loud: 1 },
    marimba: { buffer: null, tune: 1, loud: 1.1 },
    musicbox: { buffer: null, tune: 1, loud: 0.8 },
    koto: { buffer: null, tune: C5 / KOTO_PITCH, loud: 1.45 },
    drop: { buffer: null, tune: 1, loud: 1 },
    bell: { buffer: null, tune: 1, loud: 1 },
  }
  /** The rain, always running, and how loud it is. */
  let pouring = null
  const pour = ctx.createGain()
  pour.gain.value = 0
  pour.connect(destination)
  let nyom = null
  let yum = null
  // A few ms each on a slow phone, so never all in one frame. One that isn't there yet isn't heard.
  const more = (list, fill) => () => list.push(render(ctx, 0.11, fill))
  const instrument = (name, seconds, fill) => () => {
    instruments[name].buffer = render(ctx, seconds, fill)
  }
  whenIdle([
    () => {
      pouring = ctx.createBufferSource()
      pouring.buffer = render(ctx, RAIN_SECONDS, rain, true)
      pouring.loop = true
      pouring.connect(pour)
      pouring.start()
    },
    instrument('kalimba', 0.7, struck([[1, 1, 0.19], [2, 0.14, 0.09], [5.4, 0.07, 0.012]])),
    instrument('marimba', 0.5, struck([[1, 1, 0.12], [3.93, 0.16, 0.03]])),
    instrument('musicbox', 0.7, struck([[1, 0.8, 0.22], [2, 0.5, 0.15], [4.02, 0.2, 0.06]])),
    instrument('koto', 0.5, koto),
    instrument('drop', 0.3, drop),
    instrument('bell', 0.6, struck([[1, 1, 0.17], [2.01, 0.4, 0.11], [3.02, 0.22, 0.06], [4.17, 0.12, 0.03]])),
    more(crunches, crunch),
    more(crunches, crunch),
    more(crunches, crunch),
    () => {
      nyom = render(ctx, 0.17, voice(NYOM_WORD))
    },
    () => {
      yum = render(ctx, 0.5, voice(YUM_WORD))
    },
  ])

  function play(buffer, t, rate, volume, wet = false) {
    if (!buffer) return
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = volume
    source.connect(gain).connect(destination)
    if (wet) gain.connect(echo)
    source.start(t)
  }

  /** The last eighth played, when you last pushed, and how rested your ears are (0-1). */
  let played = -1
  let last = -9
  let fresh = 1
  let turn = 0
  let nextBite = 0

  return {
    /** One push of a sushi `r` big, of the rice `using`; `beat` is the music's next eighth (music.js). */
    roll(now, using, r, beat) {
      const [name, fine, above] = VOICES[using] ?? VOICES.white
      // A big one pours more rice, and deeper.
      const big = Math.min(1, r / 3)
      if (pouring) {
        pouring.playbackRate.setTargetAtTime(fine * (1.1 - 0.25 * big), now, 0.1)
        pour.gain.cancelScheduledValues(now)
        pour.gain.setTargetAtTime(RAIN * (0.75 + 0.5 * big), now, 0.06)
        pour.gain.setTargetAtTime(0, now + HOLD, 0.12)
      }
      fresh = Math.min(1, fresh + Math.max(0, now - last - 0.5) / 4)
      last = now
      if (beat.eighth === played) return
      played = beat.eighth
      const midi = TUNE[played]
      if (!midi) return
      const { buffer, tune, loud } = instruments[name]
      const rate = tune * 2 ** ((midi - 72) / 12)
      // The one and the three lean a little; the high ones are lighter.
      const volume = NOTE * loud * (FADED + (1 - FADED) * fresh) * (played % 4 ? 0.8 : 1) * (midi > 83 ? 0.75 : 1)
      play(buffer, beat.at, rate, volume, true)
      if (above) play(buffer, beat.at + 0.012, rate * 2, volume * above, true)
      fresh -= fresh / FADE_NOTES
    },
    /** Whether you're at it. */
    rolling: (now) => now - last < 0.35,

    /** Call all through the meal: it takes a bite when it's time for one. `left` of the sushi goes from 1 to 0. */
    eat(now, left) {
      if (now < nextBite) return
      nextBite = now + 0.12 + Math.random() * 0.09
      turn += 1
      // The last bites are little ones.
      const small = 1 + 0.3 * (1 - left)
      play(crunches[turn % 3], now, small * (0.9 + Math.random() * 0.2), CRUNCH * (0.7 + 0.3 * left))
      play(nyom, now + 0.035, EATERS[turn % 4] * small * (0.96 + Math.random() * 0.08), NYOM)
    },

    /** All gone. */
    yum(now) {
      for (const [high, late, loud] of CHOIR) play(yum, now + late, high, YUM * loud, true)
    },
  }
}
