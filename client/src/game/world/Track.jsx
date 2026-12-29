import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { Group } from 'three'

import { ZONE_METRES, ZONES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { mulberry32 } from '@shared/rng'
import { TRACK, TRACK_END, trackZ, ZONE_LENGTH } from '@shared/world'

import { useQuality } from '../../store/quality'
import { asToyInstance, BlockSet, disposeBlocks, PropBuilder, toColor } from '../blocks'
import { sharedMaterials, STYLE } from '../materials'
import { glyphsReady, ICONS } from '../text/glyphs'
import { TextBuilder } from '../text/TextBuilder'
import { FOOD, tree, wall } from './shapes'

/** A line across the track, and its number, every so many metres of a throw. */
const LINES = 50
/** What stands on the track keeps this far from its middle: the sushi comes through there. */
const CLEAR = 9

/** Zone `i`: its floor, walls, trees and food. */
function buildZone(i) {
  const zone = ZONES[i]
  const set = new BlockSet()
  const props = new PropBuilder()
  const rand = mulberry32(100 + i)
  const z0 = trackZ(i * ZONE_METRES)
  const z1 = z0 - ZONE_LENGTH
  const middle = (z0 + z1) / 2
  const { half } = TRACK
  const c = toColor(zone.color)
  const pale = `#${c.clone().lerp(toColor('#ffffff'), 0.45).getHexString()}`
  set.add(0, -0.25, middle, half * 2, 0.5, ZONE_LENGTH, zone.color)
  // The lane down the middle, and a line every 50 m.
  set.add(0, 0.02, middle, 9, 0.04, ZONE_LENGTH, pale)
  for (let m = 0; m < ZONE_METRES; m += LINES) set.add(0, 0.05, trackZ(i * ZONE_METRES + m) - 0.3, half * 2, 0.06, m === 0 ? 0.6 : 0.3, '#ffffff', STYLE.SMOOTH)
  for (const s of [-1, 1]) {
    wall(set, s > 0 ? half : -half - 2, s > 0 ? half + 2 : -half, z1, z0, TRACK.wall)
    for (let k = 0; k < 4; k += 1) tree(set, s * (half + 5.5 + rand() * 3), TRACK.wall - 4.5, z0 - 7 - k * 15 - rand() * 5, 1.1 + rand() * 0.5, (k + i) % 4 === 0)
    // Big ones against the walls, little ones strewn about.
    for (let k = 0; k < 3; k += 1) FOOD[zone.id](set, props, s * (14.4 + rand() * 1.4), z0 - 10 - k * 19 - rand() * 4, 2 + rand() * 0.6, s * (0.5 + rand() * 0.6))
    for (let k = 0; k < 4; k += 1) FOOD[zone.id](set, props, s * (CLEAR + rand() * 2), z0 - 6 - k * 15 - rand() * 6, 0.55 + rand() * 0.3, rand() * Math.PI)
  }
  if (i === ZONES.length - 1) {
    // The end of the road.
    set.addOn(0, 0, z1 - 1.5, half * 2, 20, 3, '#ffcf33', STYLE.CHECKER)
    set.addOn(0, 20, z1 - 1.5, half * 2 + 1, 1.2, 4, '#ffffff')
  }
  const { toy } = sharedMaterials()
  const group = new Group()
  group.add(...set.buildAll())
  const round = props.build()
  if (round) group.add(asToyInstance(round, toy))
  for (const mesh of group.children) mesh.matrixAutoUpdate = false
  group.visible = false
  return group
}

function buildWords() {
  const text = new TextBuilder()
  ZONES.forEach((zone, i) => {
    const z = trackZ(i * ZONE_METRES)
    if (i > 0) text.billboard({ at: [-12, 10.5, z - 2], fade: 0, lines: [{ text: `${zone.name} x${formatNumber(zone.mult)}`, size: 2.9, fill: zone.color, fill2: '#ffffff' }] })
    for (let m = LINES; m <= ZONE_METRES; m += LINES) {
      const metres = i * ZONE_METRES + m
      for (const s of [-1, 1]) text.flat({ at: [s * 7, 0.09, trackZ(metres) + 1.6], up: [0, 0, -1], lines: [{ text: `${metres} m`, size: 1.5 }] })
    }
  })
  text.flat({ at: [0, 11, TRACK_END + 0.05], lines: [{ text: `${ICONS.trophy} YOU DID IT! ${ICONS.trophy}`, size: 3.4 }] })
  return text.build()
}

/** Runs `fn` in the next quiet moment; returns how to call it off. */
const whenIdle = (fn) => {
  if (!('requestIdleCallback' in window)) {
    const id = setTimeout(fn, 60)
    return () => clearTimeout(id)
  }
  const id = requestIdleCallback(fn, { timeout: 1500 })
  return () => cancelIdleCallback(id)
}

/** Hides the zones behind the camera at `z`, and those lost in the fog. */
function showNear(zones, z, far) {
  for (let i = 0; i < zones.length; i += 1) {
    const start = trackZ(i * ZONE_METRES)
    zones[i].visible = start - ZONE_LENGTH < z + 4 && z - start < far * 0.9
  }
}

/**
 * The track the sushi flies down: ten zones, built one at a time in quiet moments once the
 * game is up, nearest first. Only the ones within sight of the camera are drawn.
 */
export function Track() {
  const camera = useThree((s) => s.camera)
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const far = useQuality((s) => s.settings.viewDistance)
  const zones = useMemo(() => [], [])
  const root = useMemo(() => new Group(), [])
  const [words, setWords] = useState([])

  useEffect(() => {
    let cancel = null
    let gone = false
    const next = () => {
      if (gone || zones.length === ZONES.length) return
      const group = buildZone(zones.length)
      for (const mesh of group.children) mesh.receiveShadow = shadows
      zones.push(group)
      root.add(group)
      cancel = whenIdle(next)
    }
    cancel = whenIdle(next)
    glyphsReady().then(() => !gone && setWords(buildWords()))
    return () => {
      gone = true
      cancel()
      for (const group of zones) {
        root.remove(group)
        for (const mesh of group.children) disposeBlocks(mesh)
      }
      zones.length = 0
    }
  }, [root, zones, shadows])
  useEffect(
    () => () => {
      for (const mesh of words) mesh.geometry.dispose()
    },
    [words],
  )

  useFrame(() => showNear(zones, camera.position.z, far))

  return (
    <>
      <primitive object={root} />
      {words.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  )
}

export default Track
