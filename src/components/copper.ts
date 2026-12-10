import * as THREE from 'three'

import type { Finish } from '../content'

// Reflectance per finish. Metalness stays at 1: the colour tints the
// reflection, which is what makes copper read as copper.
export const finishSettings: Record<Finish, { color: number; roughness: number; clearcoat: number }> = {
  polished: { color: 0xd98052, roughness: 0.18, clearcoat: 0 },
  brushed: { color: 0xc46b40, roughness: 0.36, clearcoat: 0 },
  aged: { color: 0x964c2a, roughness: 0.56, clearcoat: 0 },
}

export function rendererConfig() {
  const rawDpr = window.devicePixelRatio || 1
  const isMobile = window.innerWidth < 768
  return {
    dpr: isMobile || rawDpr >= 2 ? Math.min(rawDpr, 1.5) : rawDpr,
    antialias: rawDpr < 2,
  }
}

export function adaptiveSegments() {
  const low = window.innerWidth < 768 || (window.devicePixelRatio || 1) <= 1
  return {
    lathe: low ? 64 : 96,
    spline: low ? 64 : 96,
    radial: low ? 48 : 80,
    torus: low ? 14 : 20,
  }
}

/** The bottle silhouette, revolved 360°: base, straight body, shoulder, neck. */
export function bottleProfile(points = 110) {
  const curve = new THREE.SplineCurve([
    new THREE.Vector2(0.002, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.395, 0.014),
    new THREE.Vector2(0.432, 0.075),
    new THREE.Vector2(0.435, 0.17),
    new THREE.Vector2(0.435, 0.94),
    new THREE.Vector2(0.422, 1.09),
    new THREE.Vector2(0.365, 1.22),
    new THREE.Vector2(0.278, 1.325),
    new THREE.Vector2(0.202, 1.4),
    new THREE.Vector2(0.176, 1.455),
    new THREE.Vector2(0.176, 1.55),
    new THREE.Vector2(0.198, 1.565),
  ])
  return curve.getPoints(points).map((p) => new THREE.Vector2(Math.max(0, p.x), Math.max(0, p.y)))
}

export function cupProfilePoints(points = 90) {
  return new THREE.SplineCurve([
    new THREE.Vector2(0.002, 0),
    new THREE.Vector2(0.19, 0),
    new THREE.Vector2(0.245, 0.03),
    new THREE.Vector2(0.265, 0.33),
    new THREE.Vector2(0.27, 0.55),
    new THREE.Vector2(0.26, 0.567),
    new THREE.Vector2(0.238, 0.55),
    new THREE.Vector2(0.23, 0.35),
    new THREE.Vector2(0.216, 0.065),
    new THREE.Vector2(0.002, 0.05),
  ]).getPoints(points)
}

let cachedWordmarkCanvas: HTMLCanvasElement | null = null

function getWordmarkCanvas() {
  if (cachedWordmarkCanvas) return cachedWordmarkCanvas
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '400 220px "Instrument Serif", Georgia, serif'
  ctx.fillText('TAMRA', 1024, 455)
  ctx.font = '600 52px "Google Sans", Arial, sans-serif'
  ctx.fillText('J A I P U R   ·   7 5 0   M L', 1024, 615)
  cachedWordmarkCanvas = canvas
  return canvas
}

/** The wordmark, as an alpha map for a thin shell that sits on the metal. */
export function wordmarkTexture() {
  const canvas = getWordmarkCanvas()
  if (!canvas) return null
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * High-contrast procedural studio equirectangular environment map with dark
 * negative-fill bands and warm softbox strips so metallic copper reads rich
 * and lustrous rather than washed out.
 */
function createStudioEnvMap(): THREE.CanvasTexture | null {
  const width = 512
  const height = 256
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Soft, diffused white-studio cyclorama with warm natural floor bounce
  // (avoids artificial hard-edged zebra stripes on cylindrical metal).
  const bg = ctx.createLinearGradient(0, 0, 0, height)
  bg.addColorStop(0, '#f7f3ee')
  bg.addColorStop(0.26, '#e6dcd2')
  bg.addColorStop(0.48, '#b8a290')
  bg.addColorStop(0.62, '#9a7c65')
  bg.addColorStop(0.82, '#c8b09c')
  bg.addColorStop(1, '#8c6b54')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  const addSoftGlow = (cx: number, cy: number, rx: number, ry: number, inner: string) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(1, ry / rx)
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
    grad.addColorStop(0, inner)
    grad.addColorStop(0.55, inner.replace(/[\d.]+\)$/, '0.35)'))
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Broad, feathered studio softboxes and natural negative-fill falloff.
  addSoftGlow(width * 0.18, height * 0.36, width * 0.16, height * 0.34, 'rgba(255, 250, 245, 0.85)')
  addSoftGlow(width * 0.54, height * 0.3, width * 0.22, height * 0.32, 'rgba(255, 246, 236, 0.72)')
  addSoftGlow(width * 0.82, height * 0.42, width * 0.15, height * 0.28, 'rgba(244, 247, 252, 0.55)')
  addSoftGlow(width * 0.38, height * 0.54, width * 0.12, height * 0.26, 'rgba(72, 46, 32, 0.45)')

  const texture = new THREE.CanvasTexture(canvas)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

type SharedAssets = {
  bodyGeo: THREE.LatheGeometry
  collarGeo: THREE.TorusGeometry
  engraveGeo: THREE.CylinderGeometry
  capGeo: THREE.CylinderGeometry
  capTopGeo: THREE.SphereGeometry
  cupGeo: THREE.LatheGeometry
  wordmark: THREE.CanvasTexture | null
  envMap: THREE.CanvasTexture | null
}

let sharedPool: SharedAssets | null = null
let sharedRefs = 0

/**
 * Share heavy bottle/cup geometries, wordmark texture, and studio envMap across
 * scenes, disposing them only when the last mounted scene releases.
 */
export function acquireSharedAssets() {
  if (!sharedPool) {
    const seg = adaptiveSegments()
    const bodyGeo = new THREE.LatheGeometry(bottleProfile(seg.spline), seg.lathe)
    bodyGeo.computeVertexNormals()
    const collarGeo = new THREE.TorusGeometry(0.181, 0.02, seg.torus, seg.radial)
    const engraveGeo = new THREE.CylinderGeometry(0.4378, 0.4378, 0.5, seg.radial, 1, true, -0.85, 1.7)
    const capGeo = new THREE.CylinderGeometry(0.181, 0.187, 0.125, seg.radial)
    const capTopGeo = new THREE.SphereGeometry(0.181, Math.round(seg.radial / 2), 16, 0, Math.PI * 2, 0, Math.PI / 2)
    const cupGeo = new THREE.LatheGeometry(cupProfilePoints(seg.spline), seg.lathe)
    cupGeo.computeVertexNormals()
    const wordmark = wordmarkTexture()
    const envMap = createStudioEnvMap()
    sharedPool = { bodyGeo, collarGeo, engraveGeo, capGeo, capTopGeo, cupGeo, wordmark, envMap }
  }
  sharedRefs += 1
  let released = false
  return {
    ...sharedPool,
    release: () => {
      if (released) return
      released = true
      sharedRefs = Math.max(0, sharedRefs - 1)
      if (sharedRefs === 0 && sharedPool) {
        sharedPool.bodyGeo.dispose()
        sharedPool.collarGeo.dispose()
        sharedPool.engraveGeo.dispose()
        sharedPool.capGeo.dispose()
        sharedPool.capTopGeo.dispose()
        sharedPool.cupGeo.dispose()
        sharedPool.wordmark?.dispose()
        sharedPool.envMap?.dispose()
        sharedPool = null
      }
    },
  }
}

/** Tilt at the peak of the pour: past horizontal, so the lip is the low point
 *  and the water runs off it instead of pooling in the neck. */
export const POUR_TILT = (88 * Math.PI) / 180

/**
 * A falling jet, as a tapered tube. It leaves the lip heading `out`, bows over
 * under its own weight and drops into the cup; the radius narrows as the water
 * accelerates away from the lip. `progress` (0–1) grows the jet from the lip,
 * so a pour starts as a short curve and only then reaches the water. `from`
 * should sit just inside the mouth, so the tube emerges from the neck with no
 * seam.
 */
export function waterJetGeometry({
  from,
  to,
  out,
  progress = 1,
  radius = 0.05,
  wobble = 0,
  segments = 60,
  radial = 18,
}: {
  from: THREE.Vector3
  to: THREE.Vector3
  out: THREE.Vector3
  progress?: number
  radius?: number
  wobble?: number
  segments?: number
  radial?: number
}): THREE.BufferGeometry {
  const travel = Math.max(0.08, from.distanceTo(to))
  const heading = out.clone()
  heading.y = 0
  if (heading.lengthSq() < 1e-6) heading.set(1, 0, 0)
  heading.normalize()

  // Leaves the lip along the mouth, bows outward, then straightens and falls.
  // The last control point sits above the landing point, so the jet meets the
  // water near-vertically instead of skidding into it.
  const controlA = from.clone().addScaledVector(heading, travel * 0.55)
  controlA.y -= travel * 0.06
  const controlB = to.clone()
  controlB.y += travel * 0.42
  const curve = new THREE.CubicBezierCurve3(from.clone(), controlA, controlB, to.clone())

  const reach = Math.min(1, Math.max(0.04, progress))
  const count = Math.max(3, Math.round(segments * reach))
  const points: THREE.Vector3[] = []
  for (let i = 0; i <= count; i += 1) {
    const t = (i / count) * reach
    const point = curve.getPoint(t)
    // A little side-to-side life, growing as the water speeds up.
    if (wobble) {
      const sway = Math.sin(t * 11 + wobble) * 0.012 * t
      point.x -= heading.z * sway
      point.z += heading.x * sway
    }
    points.push(point)
  }

  // The leading edge closes to a rounded bead, so a jet that has not reached
  // the water yet reads as falling water rather than a cut pipe.
  const tipAt = (u: number) => {
    if (u < 0.9) return 1
    const k = (u - 0.9) / 0.1
    const eased = k * k * (3 - 2 * k)
    return 1 - 0.82 * eased
  }
  // The base swells slightly so the jet fills the mouth it leaves, instead of
  // starting as a thin cut pipe floating beside the lip.
  const radiusAt = (u: number) =>
    radius *
    (1 + 0.35 * Math.pow(1 - u, 2.2)) *
    (1 - 0.4 * Math.pow(u, 0.9)) *
    (1 + 0.06 * Math.sin(u * 9)) *
    tipAt(u)

  const positions: number[] = []
  let previousNormal: THREE.Vector3 | null = null
  for (let i = 0; i < points.length; i += 1) {
    const point = points[i]
    const tangent =
      i === 0
        ? points[Math.min(1, points.length - 1)].clone().sub(point)
        : point.clone().sub(points[i - 1])
    if (tangent.lengthSq() < 1e-9) tangent.set(0, -1, 0)
    tangent.normalize()

    // Parallel-transport the ring frame so the tube never twists on itself.
    let normal: THREE.Vector3
    if (previousNormal) {
      normal = previousNormal.clone().projectOnPlane(tangent)
    } else {
      normal = new THREE.Vector3(0, 1, 0).projectOnPlane(tangent)
      if (normal.lengthSq() < 1e-6) normal = new THREE.Vector3(1, 0, 0).projectOnPlane(tangent)
    }
    if (normal.lengthSq() < 1e-9) normal.set(1, 0, 0)
    normal.normalize()
    previousNormal = normal

    const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize()
    const r = radiusAt(points.length > 1 ? i / (points.length - 1) : 0)
    for (let j = 0; j < radial; j += 1) {
      const angle = (j / radial) * Math.PI * 2
      const vertex = point
        .clone()
        .addScaledVector(normal, Math.cos(angle) * r)
        .addScaledVector(binormal, Math.sin(angle) * r)
      positions.push(vertex.x, vertex.y, vertex.z)
    }
  }

  const indices: number[] = []
  for (let i = 0; i < points.length - 1; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const a = i * radial + j
      const b = i * radial + ((j + 1) % radial)
      const c = (i + 1) * radial + j
      const d = (i + 1) * radial + ((j + 1) % radial)
      indices.push(a, c, b, b, c, d)
    }
  }

  // Close both ends, so a growing jet reads as water rather than an open pipe.
  const cap = (ringIndex: number, flip: boolean) => {
    const point = points[ringIndex]
    const center = positions.length / 3
    positions.push(point.x, point.y, point.z)
    const ring = ringIndex * radial
    for (let j = 0; j < radial; j += 1) {
      const a = ring + j
      const b = ring + ((j + 1) % radial)
      if (flip) indices.push(center, b, a)
      else indices.push(center, a, b)
    }
  }
  cap(0, false)
  cap(points.length - 1, true)

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * Pre-allocated fixed-topology water jet buffer for in-place updates during
 * scroll/rAF without per-frame geometry allocations.
 */
export function createWaterJetBuffer(segments = 48, radial = 16): THREE.BufferGeometry {
  const ringCount = segments + 1
  const vertexCount = ringCount * radial + 2
  const positions = new Float32Array(vertexCount * 3)
  const normals = new Float32Array(vertexCount * 3)
  const indices: number[] = []

  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const a = i * radial + j
      const b = i * radial + ((j + 1) % radial)
      const c = (i + 1) * radial + j
      const d = (i + 1) * radial + ((j + 1) % radial)
      indices.push(a, c, b, b, c, d)
    }
  }

  const startCenter = ringCount * radial
  const endCenter = startCenter + 1
  for (let j = 0; j < radial; j += 1) {
    const a = j
    const b = (j + 1) % radial
    indices.push(startCenter, a, b)
    const ea = segments * radial + j
    const eb = segments * radial + ((j + 1) % radial)
    indices.push(endCenter, eb, ea)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geometry.setIndex(indices)
  return geometry
}

const _heading = new THREE.Vector3()
const _ctrlA = new THREE.Vector3()
const _ctrlB = new THREE.Vector3()
const _curve = new THREE.CubicBezierCurve3()
const _pt = new THREE.Vector3()
const _nextPt = new THREE.Vector3()
const _tangent = new THREE.Vector3()
const _normal = new THREE.Vector3()
const _prevNormal = new THREE.Vector3()
const _binormal = new THREE.Vector3()
const _upAxis = new THREE.Vector3(0, 1, 0)
const _xAxis = new THREE.Vector3(1, 0, 0)

export function updateWaterJetBuffer(
  geometry: THREE.BufferGeometry,
  {
    from,
    to,
    out,
    progress = 1,
    radius = 0.05,
    wobble = 0,
    segments = 48,
    radial = 16,
  }: {
    from: THREE.Vector3
    to: THREE.Vector3
    out: THREE.Vector3
    progress?: number
    radius?: number
    wobble?: number
    segments?: number
    radial?: number
  },
) {
  const travel = Math.max(0.08, from.distanceTo(to))
  _heading.copy(out)
  _heading.y = 0
  if (_heading.lengthSq() < 1e-6) _heading.set(1, 0, 0)
  _heading.normalize()

  _ctrlA.copy(from).addScaledVector(_heading, travel * 0.55)
  _ctrlA.y -= travel * 0.06
  _ctrlB.copy(to)
  _ctrlB.y += travel * 0.42
  _curve.v0.copy(from)
  _curve.v1.copy(_ctrlA)
  _curve.v2.copy(_ctrlB)
  _curve.v3.copy(to)

  const reach = Math.min(1, Math.max(0.04, progress))
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute
  const arr = posAttr.array as Float32Array

  const tipAt = (u: number) => {
    if (u < 0.9) return 1
    const k = (u - 0.9) / 0.1
    const eased = k * k * (3 - 2 * k)
    return 1 - 0.82 * eased
  }
  const radiusAt = (u: number) =>
    radius *
    (1 + 0.35 * Math.pow(1 - u, 2.2)) *
    (1 - 0.4 * Math.pow(u, 0.9)) *
    (1 + 0.06 * Math.sin(u * 9)) *
    tipAt(u)

  let hasPrev = false
  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments
    const t = u * reach
    _curve.getPoint(t, _pt)
    if (wobble) {
      const sway = Math.sin(t * 11 + wobble) * 0.012 * t
      _pt.x -= _heading.z * sway
      _pt.z += _heading.x * sway
    }

    const tNext = Math.min(1, (Math.min(segments, i + 1) / segments) * reach)
    if (i < segments) {
      _curve.getPoint(tNext, _nextPt)
      _tangent.subVectors(_nextPt, _pt)
    } else {
      const tPrev = (Math.max(0, i - 1) / segments) * reach
      _curve.getPoint(tPrev, _nextPt)
      _tangent.subVectors(_pt, _nextPt)
    }
    if (_tangent.lengthSq() < 1e-9) _tangent.set(0, -1, 0)
    _tangent.normalize()

    if (hasPrev) {
      _normal.copy(_prevNormal).projectOnPlane(_tangent)
    } else {
      _normal.copy(_upAxis).projectOnPlane(_tangent)
      if (_normal.lengthSq() < 1e-6) _normal.copy(_xAxis).projectOnPlane(_tangent)
      hasPrev = true
    }
    if (_normal.lengthSq() < 1e-9) _normal.set(1, 0, 0)
    _normal.normalize()
    _prevNormal.copy(_normal)

    _binormal.crossVectors(_tangent, _normal).normalize()
    const r = radiusAt(u)
    const base = i * radial * 3
    for (let j = 0; j < radial; j += 1) {
      const angle = (j / radial) * Math.PI * 2
      const ca = Math.cos(angle) * r
      const sa = Math.sin(angle) * r
      const idx = base + j * 3
      arr[idx] = _pt.x + _normal.x * ca + _binormal.x * sa
      arr[idx + 1] = _pt.y + _normal.y * ca + _binormal.y * sa
      arr[idx + 2] = _pt.z + _normal.z * ca + _binormal.z * sa
    }
  }

  const startCenterIdx = (segments + 1) * radial * 3
  _curve.getPoint(0, _pt)
  arr[startCenterIdx] = _pt.x
  arr[startCenterIdx + 1] = _pt.y
  arr[startCenterIdx + 2] = _pt.z

  const endCenterIdx = startCenterIdx + 3
  _curve.getPoint(reach, _pt)
  if (wobble) {
    const sway = Math.sin(reach * 11 + wobble) * 0.012 * reach
    _pt.x -= _heading.z * sway
    _pt.z += _heading.x * sway
  }
  arr[endCenterIdx] = _pt.x
  arr[endCenterIdx + 1] = _pt.y
  arr[endCenterIdx + 2] = _pt.z

  posAttr.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
}
