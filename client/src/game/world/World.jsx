import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'

import { useGame } from '../../store/game'
import { useQuality } from '../../store/quality'
import { asToyInstance, BlockSet, disposeBlocks, PropBuilder } from '../blocks'
import { sharedMaterials, toyTime } from '../materials'
import { glyphsReady, textMaterial } from '../text/glyphs'
import { TextBuilder } from '../text/TextBuilder'
import Gym from './Gym'
import { buildLobby, buildSigns } from './lobby'

/** From this far down the track (z) the lobby is behind the camera and below the fog: not drawn. */
const LOBBY_GONE = -75

const disposeText = (meshes) => {
  for (const mesh of meshes) mesh.geometry.dispose()
}

/**
 * The lobby: every box in one InstancedMesh (and those whose pattern moves in another),
 * every round thing merged into one mesh, the ground, and the lettering as two on the shared
 * glyph texture. Six draw calls in all, plus three for what changes with what you own: signs, and
 * the gym's carts.
 */
export function World() {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const labelDistance = useQuality((s) => s.settings.labelDistance)
  const camera = useThree((s) => s.camera)
  const owned = useGame((s) => s.profile.rices.join())
  const using = useGame((s) => s.profile.using)
  const rebirths = useGame((s) => s.profile.rebirths)
  const groupRef = useRef(null)
  const [lettered, setLettered] = useState(false)

  useFrame((state) => {
    // The clock of every animated pattern in the game.
    toyTime.value = state.clock.elapsedTime
    if (groupRef.current) groupRef.current.visible = camera.position.z > LOBBY_GONE
  })

  useEffect(() => {
    let cancelled = false
    glyphsReady().then(() => !cancelled && setLettered(true))
    return () => {
      cancelled = true
    }
  }, [])
  useEffect(() => {
    textMaterial('billboard').uniforms.uMaxDistance.value = labelDistance
  }, [labelDistance])

  const { blocks, props, floor, words } = useMemo(() => {
    performance.mark('pp:world-start')
    const set = new BlockSet()
    const round = new PropBuilder()
    const text = new TextBuilder()
    const ground = buildLobby(set, round, text)
    const { toy } = sharedMaterials()
    const out = { blocks: set.buildAll(), props: asToyInstance(round.build(), toy), floor: asToyInstance(ground, toy), words: text }
    performance.mark('pp:world-end')
    return out
  }, [])
  useEffect(
    () => () => {
      blocks.forEach(disposeBlocks)
      for (const mesh of [props, floor]) {
        mesh.geometry.dispose()
        mesh.dispose()
      }
    },
    [blocks, props, floor],
  )

  const lettering = useMemo(() => (lettered ? words.build() : []), [lettered, words])
  useEffect(() => () => disposeText(lettering), [lettering])

  const signs = useMemo(() => {
    if (!lettered) return []
    const text = new TextBuilder()
    buildSigns(text, { rices: owned.split(','), using, rebirths })
    return text.build()
  }, [lettered, owned, using, rebirths])
  useEffect(() => () => disposeText(signs), [signs])

  return (
    <group ref={groupRef}>
      {blocks.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} castShadow={shadows} receiveShadow={shadows} />
      ))}
      <primitive object={props} castShadow={shadows} />
      <Gym />
      {/* After all that stands on it: what is hidden is never painted. */}
      <primitive object={floor} receiveShadow={shadows} renderOrder={0.5} />
      {[...lettering, ...signs].map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  )
}

export default World
