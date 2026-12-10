import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

import {
  acquireSharedAssets,
  createWaterJetBuffer,
  finishSettings,
  POUR_TILT,
  rendererConfig,
  updateWaterJetBuffer,
} from './copper'

/**
 * The pour: the bottle tipped past horizontal with the cap set aside, a jet
 * arcing from the lip into a copper cup. Everything is built from the same
 * profile as the hero bottle, so the metal and proportions match.
 */
export function PourScene({
  className,
  onProgress,
}: {
  className?: string
  onProgress?: (progress: number) => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const progressCbRef = useRef(onProgress)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    progressCbRef.current = onProgress
  }, [onProgress])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const { dpr, antialias } = rendererConfig()
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias, alpha: true, powerPreference: 'high-performance' })
    } catch {
      setFailed(true)
      return
    }

    renderer.setPixelRatio(dpr)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.25
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y'
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60)
    const shared = acquireSharedAssets()
    scene.environment = shared.envMap

    const hemi = new THREE.HemisphereLight(0xfff1e2, 0xb86d43, 0.85)
    const key = new THREE.DirectionalLight(0xffcfa3, 3.0)
    key.position.set(3.4, 4.6, 3.2)
    const rim = new THREE.DirectionalLight(0xffe0c4, 1.6)
    rim.position.set(-4, 2.4, -2.6)
    const fill = new THREE.DirectionalLight(0xffc99e, 1.1)
    fill.position.set(-2.4, 0.6, 3)
    scene.add(hemi, key, rim, fill)

    const root = new THREE.Group()
    scene.add(root)

    const copper = new THREE.MeshPhysicalMaterial({
      color: finishSettings.polished.color,
      metalness: 1,
      roughness: finishSettings.polished.roughness,
      clearcoat: finishSettings.polished.clearcoat,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.7,
    })
    const capMaterial = copper.clone()
    capMaterial.color.multiplyScalar(0.82)
    capMaterial.roughness = Math.min(1, copper.roughness + 0.12)

    const disposables: Array<{ dispose: () => void }> = [copper, capMaterial]

    // --- the bottle, tipped ------------------------------------------------
    const bottle = new THREE.Group()
    bottle.position.set(-0.78, 1.16, 0)
    bottle.rotation.z = -POUR_TILT

    const body = new THREE.Mesh(shared.bodyGeo, copper)

    const collar = new THREE.Mesh(shared.collarGeo, capMaterial)
    collar.rotation.x = Math.PI / 2
    collar.position.y = 1.567

    // Engraved wordmark, same treatment as the other views.
    const engraveMaterial = new THREE.MeshStandardMaterial({
      color: 0x2b1607,
      metalness: 0.8,
      roughness: 0.55,
      alphaMap: shared.wordmark,
      transparent: true,
      depthWrite: false,
    })
    const engrave = new THREE.Mesh(shared.engraveGeo, engraveMaterial)
    engrave.position.y = 0.58
    disposables.push(engraveMaterial)

    bottle.add(body, collar, engrave)
    root.add(bottle)

    // Where the mouth actually ends up, after the tilt — and how far the jet
    // travels from it before reaching the cup.
    bottle.updateMatrixWorld(true)
    const mouth = bottle.localToWorld(new THREE.Vector3(0, 1.7, 0))
    const axis = bottle.localToWorld(new THREE.Vector3(0, 1.9, 0)).sub(mouth).normalize()
    const out = new THREE.Vector3(axis.x, 0, axis.z)
    if (out.lengthSq() < 1e-6) out.set(1, 0, 0)
    out.normalize()
    const cupCenter = new THREE.Vector3(mouth.x, 0, mouth.z).addScaledVector(out, 0.5)

    // --- the cap, set down on its side -------------------------------------
    const capGroup = new THREE.Group()
    const cap = new THREE.Mesh(shared.capGeo, capMaterial)
    const capTop = new THREE.Mesh(shared.capTopGeo, capMaterial)
    capTop.scale.y = 0.3
    capTop.position.y = 0.0625
    capGroup.add(cap, capTop)
    capGroup.rotation.set(Math.PI / 2, 0, 0.4)
    capGroup.position.set(-0.95, 0.185, 0.35)
    root.add(capGroup)

    // --- the cup -----------------------------------------------------------
    const cupMaterial = copper.clone()
    cupMaterial.side = THREE.DoubleSide
    const cup = new THREE.Mesh(shared.cupGeo, cupMaterial)
    cup.scale.set(1.35, 1.15, 1.35)
    cup.position.set(cupCenter.x, 0, cupCenter.z)
    root.add(cup)
    disposables.push(cupMaterial)

    // --- the water ---------------------------------------------------------
    const waterMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x2a8fa8,
      roughness: 0.04,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      envMapIntensity: 1.5,
    })
    disposables.push(waterMaterial)

    const surfaceY = 0.6
    const surfaceGeo = new THREE.CircleGeometry(0.295, 64)
    const surface = new THREE.Mesh(surfaceGeo, waterMaterial)
    surface.rotation.x = -Math.PI / 2
    surface.position.set(cupCenter.x, surfaceY, cupCenter.z)
    surface.visible = false
    root.add(surface)
    disposables.push(surfaceGeo)

    // The jet: pre-allocated fixed-topology buffer updated in-place on scroll.
    const from = new THREE.Vector3()
    const to = new THREE.Vector3(cupCenter.x, 0.224, cupCenter.z)
    const streamGeometry = createWaterJetBuffer(48, 16)
    const stream = new THREE.Mesh(streamGeometry, waterMaterial)
    stream.visible = false
    stream.frustumCulled = false
    root.add(stream)
    disposables.push(streamGeometry)

    // Splash droplets thrown up above the rim where the stream lands.
    const splash = new THREE.Group()
    const dropGeo = new THREE.SphereGeometry(1, 12, 8)
    disposables.push(dropGeo)
    for (let i = 0; i < 7; i += 1) {
      const angle = (i / 7) * Math.PI * 2
      const drop = new THREE.Mesh(dropGeo, waterMaterial)
      const radius = 0.11 + (i % 3) * 0.035
      drop.scale.setScalar(0.022 + (i % 3) * 0.008)
      drop.position.set(
        Math.cos(angle) * radius,
        0.06 + (i % 4) * 0.032,
        Math.sin(angle) * radius * 0.7,
      )
      splash.add(drop)
    }
    splash.position.set(cupCenter.x, 0.22, cupCenter.z)
    splash.visible = false
    root.add(splash)

    // A high-contrast ripple ring where the stream lands.
    const rippleMaterial = new THREE.MeshBasicMaterial({ color: 0xe8f9fc, transparent: true, opacity: 0.78 })
    const rippleGeo = new THREE.TorusGeometry(0.095, 0.012, 10, 48)
    const ripple = new THREE.Mesh(rippleGeo, rippleMaterial)
    ripple.rotation.x = -Math.PI / 2
    ripple.position.set(cupCenter.x, 0.224, cupCenter.z)
    ripple.visible = false
    root.add(ripple)
    disposables.push(rippleGeo, rippleMaterial)

    // Soft shadows to sit the cup and cap on the floor.
    const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 })
    const shadowGeo = new THREE.CircleGeometry(1, 48)
    const cupShadow = new THREE.Mesh(shadowGeo, shadowMaterial)
    cupShadow.rotation.x = -Math.PI / 2
    cupShadow.scale.set(0.52, 0.52, 1)
    cupShadow.position.set(cupCenter.x, 0.001, cupCenter.z)
    const capShadow = new THREE.Mesh(shadowGeo, shadowMaterial)
    capShadow.rotation.x = -Math.PI / 2
    capShadow.scale.set(0.2, 0.14, 1)
    capShadow.position.set(-0.95, 0.001, 0.35)
    root.add(cupShadow, capShadow)
    disposables.push(shadowGeo, shadowMaterial)

    // --- framing -----------------------------------------------------------
    // Union of poured pose (tilt = 1) and upright pose (tilt = 0) so the
    // upright neck never crops at progress = 0.
    const box = new THREE.Box3().setFromObject(root)
    bottle.rotation.z = 0
    bottle.updateMatrixWorld(true)
    box.union(new THREE.Box3().setFromObject(root))
    bottle.rotation.z = -POUR_TILT
    bottle.updateMatrixWorld(true)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const halfFov = (camera.fov * Math.PI) / 360
      const fitHeight = size.y / (2 * Math.tan(halfFov))
      const fitWidth = size.x / (2 * Math.tan(halfFov) * camera.aspect)
      const distance = Math.max(fitHeight, fitWidth) * (camera.aspect > 1.2 ? 1.18 : 1.24)
      camera.position.set(center.x, center.y + size.y * 0.26, center.z + distance)
      camera.lookAt(center.x, center.y, center.z)
      if (visible) renderer.render(scene, camera)
    }

    let visible = false
    let raf = 0
    let lastJet = -1
    let lastTilt = -1
    let lastSurfaceY = -1

    // Scroll-driven pour: damped progress target so rAF pauses when stationary.
    let progressTarget = 0
    let progress = 0
    const startLoop = () => {
      if (visible && !reduceMotion && !raf) {
        raf = requestAnimationFrame(tick)
      }
    }
    const measureProgress = () => {
      const rect = host.getBoundingClientRect()
      const startY = window.innerHeight * 0.92
      const total = window.innerHeight * 0.72 + rect.height * 0.28
      progressTarget = total > 0 ? Math.min(1, Math.max(0, (startY - rect.top) / total)) : 0
      startLoop()
    }
    measureProgress()
    window.addEventListener('scroll', measureProgress, { passive: true })
    window.addEventListener('resize', measureProgress, { passive: true })

    const smoothstep = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
      return t * t * (3 - 2 * t)
    }

    const applyState = (p: number) => {
      const tilt = smoothstep(0, 0.4, p)
      bottle.rotation.z = -POUR_TILT * tilt
      bottle.updateMatrixWorld(true)

      const fill = smoothstep(0.45, 0.95, p)
      const currentSurfaceY = 0.22 + fill * 0.38
      const jetProgress = smoothstep(0.25, 0.55, p)
      const wet = smoothstep(0.42, 0.52, p)

      surface.visible = wet > 0.001
      surface.position.y = currentSurfaceY
      splash.visible = wet > 0.001
      splash.position.y = currentSurfaceY
      splash.scale.setScalar(wet)
      ripple.visible = wet > 0.001
      ripple.position.y = currentSurfaceY + 0.004

      stream.visible = jetProgress > 0.004
      if (
        stream.visible &&
        (Math.abs(jetProgress - lastJet) > 0.003 ||
          Math.abs(tilt - lastTilt) > 0.003 ||
          Math.abs(currentSurfaceY - lastSurfaceY) > 0.003)
      ) {
        bottle.localToWorld(from.set(0, 1.5, 0))
        to.set(cupCenter.x, currentSurfaceY + 0.004, cupCenter.z)
        updateWaterJetBuffer(streamGeometry, {
          from,
          to,
          out,
          progress: jetProgress,
          radius: 0.072,
          wobble: 1.7 + p * 2.2,
          segments: 48,
          radial: 16,
        })
        lastJet = jetProgress
        lastTilt = tilt
        lastSurfaceY = currentSurfaceY
      }

      const cycle = (p * 4) % 1
      ripple.scale.setScalar((1 + cycle * 1.4) * (0.6 + 0.4 * p) * wet)
      rippleMaterial.opacity = 0.78 * (1 - cycle * 0.65) * wet
      waterMaterial.opacity = 0.82 + 0.1 * p
      progressCbRef.current?.(p)
    }

    const tick = () => {
      if (!visible) {
        raf = 0
        return
      }
      progress += (progressTarget - progress) * 0.22
      const settled = Math.abs(progressTarget - progress) < 0.0005
      if (settled) progress = progressTarget
      applyState(progress)
      renderer.render(scene, camera)
      raf = settled ? 0 : requestAnimationFrame(tick)
    }

    if (reduceMotion) {
      // Static, fully-poured state when motion is reduced.
      progressTarget = 1
      progress = 1
      applyState(1)
    } else {
      progress = progressTarget
      applyState(progress)
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible) {
          if (reduceMotion) {
            renderer.render(scene, camera)
          } else {
            applyState(progress)
            renderer.render(scene, camera)
            startLoop()
          }
        } else if (raf) {
          cancelAnimationFrame(raf)
          raf = 0
        }
      },
      { threshold: 0.01 },
    )
    io.observe(host)

    resize()
    renderer.compile(scene, camera)
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', measureProgress)
      window.removeEventListener('resize', measureProgress)
      io.disconnect()
      observer.disconnect()
      for (const item of disposables) item.dispose()
      shared.release()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <div ref={hostRef} className={className} aria-hidden="true">
      {failed ? (
        <div className="flex h-full items-end justify-center pb-10">
          <div className="h-[70%] w-40 rounded-[46%_46%_16%_16%/7%_7%_5%_5%] bg-[linear-gradient(100deg,#f6cba3,#c07c4c_42%,#6f4126_72%,#3d2415)] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]" />
        </div>
      ) : null}
    </div>
  )
}
