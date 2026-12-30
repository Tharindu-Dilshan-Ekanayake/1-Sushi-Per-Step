/**
 * The sound of one little foot: a soft round "tup", like a toy's rubber sole, the same on everything you
 * walk on; left and right a hair apart.
 *
 * It's the most heard sound in the game, so it's calm: one touch a step (two are a rattle), nothing low (a
 * thud in time is a drum), nothing hissing, and well under the music. It is worked out once, while the audio
 * engine is built; a step then only plays it back, which takes two audio nodes.
 */

/** Enough for a sound this soft, and half the memory of the usual rate. */
const RATE = 24000
const SECONDS = 0.12
const VOLUME = 0.022
/** It drops from HIGH to LOW (Hz) as the sole gives, and is gone after about 3 x FADE (s). */
const HIGH = 640
const LOW = 390
const GIVE = 0.012
const FADE = 0.02
const RISE = 0.004
/** The brush of the sole along with it. */
const BRUSH = 0.16

/** How much faster the right foot plays than the left. */
const RIGHT = 1.12

export function createSteps(ctx, destination) {
  const buffer = ctx.createBuffer(1, SECONDS * RATE, RATE)
  const data = buffer.getChannelData(0)
  let turn = 0
  let soft = 0
  let peak = 0
  for (let i = 0; i < data.length; i += 1) {
    const t = i / RATE
    turn += (2 * Math.PI * (LOW + (HIGH - LOW) * Math.exp(-t / GIVE))) / RATE
    soft += (Math.random() * 2 - 1 - soft) * 0.35
    data[i] = (Math.sin(turn) + soft * BRUSH * Math.exp(-t / 0.01)) * Math.min(1, t / RISE) * Math.exp(-t / FADE)
    peak = Math.max(peak, Math.abs(data[i]))
  }
  for (let i = 0; i < data.length; i += 1) data[i] *= Math.min(1, (data.length - i) / 480) / peak

  let right = false
  /** One step at time `t`; `loud` 1 for a plain one. Each a hair different from the last. */
  return function step(t, loud = 1) {
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    right = !right
    source.playbackRate.value = (right ? RIGHT : 1) * (0.96 + Math.random() * 0.08)
    gain.gain.value = VOLUME * loud
    source.connect(gain).connect(destination)
    source.start(t)
  }
}
