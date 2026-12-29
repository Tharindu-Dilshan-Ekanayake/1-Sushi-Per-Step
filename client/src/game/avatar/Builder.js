import { BufferAttribute, Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { toColor } from '../blocks'

const _m = new Matrix4()
const _q = new Quaternion()
const _p = new Vector3()
const _s = new Vector3()
const _e = new Euler()

/** Puts little shapes together into one mesh with its colours in its corners. */
export class Builder {
  constructor() {
    this.parts = []
  }

  at(source, position, scale, color, rotation) {
    _q.identity()
    if (rotation) _q.setFromEuler(_e.set(...rotation))
    if (Array.isArray(scale)) _s.set(...scale)
    else _s.setScalar(scale)
    const g = source.clone()
    g.deleteAttribute('uv')
    const n = g.getAttribute('position').count
    const colors = new Float32Array(n * 3)
    const c = toColor(color)
    for (let i = 0; i < n; i += 1) c.toArray(colors, i * 3)
    g.setAttribute('color', new BufferAttribute(colors, 3))
    g.applyMatrix4(_m.compose(_p.set(...position), _q, _s))
    this.parts.push(g)
    return this
  }

  build() {
    const merged = mergeGeometries(this.parts, false)
    for (const part of this.parts) part.dispose()
    this.parts = []
    return merged
  }
}
