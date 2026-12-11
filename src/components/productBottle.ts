import * as THREE from 'three'

import type { Finish, Product } from '../content'
import { adaptiveSegments, finishSettings } from './copper'

// Parametric bottle builder. Every product is revolved from the silhouette
// points in `content.ts`, so a new shape is data only: no 3D file, no new code.
// Geometry is cached per product and radical resolution, because a scroll or a
// finish change must never rebuild a lathe.

export type BottleModel = {
  group: THREE.Group
  size: THREE.Vector3
  applyFinish: (finish: Finish) => void
  dispose: () => void
}

const geometryCache = new Map<string, THREE.BufferGeometry>()

function sharedGeometry(key: string, build: () => THREE.BufferGeometry) {
  const hit = geometryCache.get(key)
  if (hit) return hit
  const geometry = build()
  geometryCache.set(key, geometry)
  return geometry
}

/** Revolve a product's silhouette into a smooth profile. */
export function silhouetteCurve(product: Product, resolution = 96) {
  const curve = new THREE.SplineCurve(
    product.silhouette.map(([radius, height]) => new THREE.Vector2(Math.max(0, radius), Math.max(0, height))),
  )
  return curve.getPoints(resolution)
}

export function bottleHeight(product: Product) {
  return product.silhouette.reduce((tallest, [, height]) => Math.max(tallest, height), 0)
}

function capGeometryKey(product: Product, radial: number) {
  return `cap:${product.id}:${product.cap}:${radial}`
}

export function buildBottle(product: Product, finish: Finish): BottleModel {
  const radial = adaptiveSegments().lathe
  const height = bottleHeight(product)
  const neck = product.neckRadius

  const bodyGeo = sharedGeometry(`body:${product.id}:${radial}`, () => {
    const geometry = new THREE.LatheGeometry(silhouetteCurve(product), radial)
    geometry.computeVertexNormals()
    return geometry
  })

  const collarGeo = sharedGeometry(`collar:${product.id}:${radial}`, () =>
    new THREE.TorusGeometry(neck * 1.03, neck * 0.105, 14, radial),
  )

  const settings = finishSettings[finish]
  const metal = new THREE.MeshPhysicalMaterial({
    color: settings.color,
    metalness: 1,
    roughness: settings.roughness,
    clearcoat: settings.clearcoat,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.35,
  })

  const capMetal = metal.clone()
  capMetal.color.multiplyScalar(0.82)
  capMetal.roughness = Math.min(1, metal.roughness + 0.12)

  const cork = new THREE.MeshStandardMaterial({ color: 0xb0895c, roughness: 0.86, metalness: 0 })

  const body = new THREE.Mesh(bodyGeo, metal)
  const collar = new THREE.Mesh(collarGeo, capMetal)
  collar.rotation.x = Math.PI / 2
  collar.position.y = height

  const capGroup = new THREE.Group()
  if (product.cap === 'cork') {
    const corkHeight = neck * 0.86
    const corkGeo = sharedGeometry(capGeometryKey(product, radial), () => {
      const cylinder = new THREE.CylinderGeometry(neck * 0.95, neck * 0.93, corkHeight, radial)
      return cylinder
    })
    const domeGeo = sharedGeometry(`${capGeometryKey(product, radial)}:dome`, () =>
      new THREE.SphereGeometry(neck * 0.95, Math.round(radial / 2), 12, 0, Math.PI * 2, 0, Math.PI / 2),
    )
    const corkBody = new THREE.Mesh(corkGeo, cork)
    corkBody.position.y = height + corkHeight / 2
    const domed = new THREE.Mesh(domeGeo, cork)
    domed.scale.y = 0.32
    domed.position.y = height + corkHeight
    capGroup.add(corkBody, domed)
  } else {
    const capHeight = neck * 0.72
    const capGeo = sharedGeometry(capGeometryKey(product, radial), () =>
      new THREE.CylinderGeometry(neck * 0.99, neck * 1.02, capHeight, radial),
    )
    const capDomeGeo = sharedGeometry(`${capGeometryKey(product, radial)}:dome`, () =>
      new THREE.SphereGeometry(neck * 0.99, Math.round(radial / 2), 12, 0, Math.PI * 2, 0, Math.PI / 2),
    )
    const cap = new THREE.Mesh(capGeo, capMetal)
    cap.position.y = height + capHeight / 2
    const capDome = new THREE.Mesh(capDomeGeo, capMetal)
    capDome.scale.y = 0.3
    capDome.position.y = height + capHeight
    capGroup.add(cap, capDome)
  }

  const group = new THREE.Group()
  group.add(body, collar, capGroup)

  // Centre the whole bottle on the origin, so every product frames the same way.
  // The centring lives on an inner group, so callers can still move the outer
  // group for a hover or idle drift without losing the centre.
  const box = new THREE.Box3().setFromObject(group)
  const center = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3())

  const root = new THREE.Group()
  group.position.set(-center.x, -center.y, -center.z)
  root.add(group)

  return {
    group: root,
    size,
    applyFinish: (next) => {
      const values = finishSettings[next]
      metal.color.setHex(values.color)
      metal.roughness = values.roughness
      metal.clearcoat = values.clearcoat
      capMetal.color.setHex(values.color).multiplyScalar(0.82)
      capMetal.roughness = Math.min(1, values.roughness + 0.12)
      capMetal.clearcoat = values.clearcoat
    },
    dispose: () => {
      // Geometries stay in the shared cache: other scenes may still use them.
      metal.dispose()
      capMetal.dispose()
      cork.dispose()
    },
  }
}
