import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

import type { Finish } from '../content'
import { acquireSharedAssets, finishSettings as settings, rendererConfig } from './copper'

export function BottleScene({
  finish,
  variant = 'sealed',
  className,
}: {
  finish: Finish
  variant?: 'sealed' | 'open'
  className?: string
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const materialRef = useRef<THREE.MeshPhysicalMaterial | null>(null)
  const renderRef = useRef<(() => void) | null>(null)
  const [failed, setFailed] = useState(false)

  // Build the scene once per instance.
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

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    renderer.setPixelRatio(dpr)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y'
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
    const shared = acquireSharedAssets()
    scene.environment = shared.envMap

    const hemi = new THREE.HemisphereLight(0xfff1e2, 0xb86d43, 0.85)
    const key = new THREE.DirectionalLight(0xffcfa3, 3.0)
    key.position.set(3.2, 4.4, 3.2)
    const rim = new THREE.DirectionalLight(0xffe0c4, 1.6)
    rim.position.set(-4, 2.2, -2.6)
    const fill = new THREE.DirectionalLight(0xffc99e, 1.1)
    fill.position.set(-2.4, -0.6, 3)
    scene.add(hemi, key, rim, fill)

    // The sealed view centres the bottle on the origin; the open view stacks
    // the floating cap above it, so it keeps the model at y = 0.
    const baseY = variant === 'open' ? 0 : -0.88
    const group = new THREE.Group()
    group.position.y = baseY
    scene.add(group)

    const material = new THREE.MeshPhysicalMaterial({
      color: settings[finish].color,
      metalness: 1,
      roughness: settings[finish].roughness,
      clearcoat: settings[finish].clearcoat,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.35,
    })
    materialRef.current = material

    const capMaterial = material.clone()
    capMaterial.color.multiplyScalar(0.82)
    capMaterial.roughness = Math.min(1, material.roughness + 0.12)

    const body = new THREE.Mesh(shared.bodyGeo, material)

    const collar = new THREE.Mesh(shared.collarGeo, capMaterial)
    collar.rotation.x = Math.PI / 2
    collar.position.y = 1.567

    // Cap on its own pivot, so it can lift off in the open view.
    const capGroup = new THREE.Group()
    capGroup.position.y = 1.64
    const cap = new THREE.Mesh(shared.capGeo, capMaterial)
    const capTop = new THREE.Mesh(shared.capTopGeo, capMaterial)
    capTop.scale.y = 0.3
    capTop.position.y = 0.0625
    capGroup.add(cap, capTop)

    // Engraved wordmark: a very thin shell just outside the body surface.
    const engraveMaterial = new THREE.MeshStandardMaterial({
      color: 0x2b1607,
      metalness: 0.8,
      roughness: 0.55,
      alphaMap: shared.wordmark,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    })
    const engrave = new THREE.Mesh(shared.engraveGeo, engraveMaterial)
    engrave.position.y = 0.58

    group.add(body, collar, capGroup, engrave)

    // In the open view the cap hovers above the neck and the water shows.
    const openExtras: Array<{ dispose: () => void }> = []
    if (variant === 'open') {
      capGroup.position.y = 1.885
      capGroup.rotation.set(0.07, 0, 0.09)
      const waterGeo = new THREE.CircleGeometry(0.171, 64)
      const waterMat = new THREE.MeshPhysicalMaterial({
        color: 0x2a8fa8,
        roughness: 0.04,
        metalness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.6,
      })
      const water = new THREE.Mesh(waterGeo, waterMat)
      water.rotation.x = -Math.PI / 2
      water.position.y = 1.525
      group.add(water)
      openExtras.push(waterGeo, waterMat)
    }

    // Soft ground contact shadow beneath the bottle so it feels physically grounded.
    const shadowCanvas = document.createElement('canvas')
    shadowCanvas.width = 128
    shadowCanvas.height = 128
    const sctx = shadowCanvas.getContext('2d')
    if (sctx) {
      const grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 62)
      grad.addColorStop(0, 'rgba(38, 22, 12, 0.24)')
      grad.addColorStop(0.55, 'rgba(38, 22, 12, 0.08)')
      grad.addColorStop(1, 'rgba(38, 22, 12, 0)')
      sctx.fillStyle = grad
      sctx.fillRect(0, 0, 128, 128)
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas)
    const shadowGeo = new THREE.PlaneGeometry(1.4, 1.4)
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat)
    shadowMesh.rotation.x = -Math.PI / 2
    shadowMesh.position.y = baseY - 0.008
    scene.add(shadowMesh)
    openExtras.push(shadowTex, shadowGeo, shadowMat)

    let baseZ = 4

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host
      if (!w || !h) return
      renderer.setSize(w, h, false)
      const aspect = w / h
      camera.aspect = aspect
      if (variant === 'open') {
        baseZ = aspect < 0.85 ? 4.7 : aspect < 1.2 ? 4.4 : 4.2
        camera.position.set(0.55, 1.85, baseZ)
      } else {
        baseZ = aspect < 0.85 ? 4.8 : aspect < 1.2 ? 4.5 : 4.4
        camera.position.set(0, 0.18, baseZ)
      }
      camera.updateProjectionMatrix()
      renderRef.current?.()
    }
    resize()
    renderer.compile(scene, camera)
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    // Drag to spin, with a slow idle turn.
    let spin = variant === 'open' ? 0 : -0.42
    let target = spin
    const spinRate = variant === 'open' ? 0.05 : 0.22
    let dragging = false
    let lastX = 0
    const el = renderer.domElement

    let visible = false
    let raf = 0
    let last = performance.now()
    const startLoop = () => {
      if (visible && !raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    const onPointerDown = (event: PointerEvent) => {
      dragging = true
      lastX = event.clientX
      el.style.cursor = 'grabbing'
      el.setPointerCapture(event.pointerId)
      startLoop()
    }
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return
      target += (event.clientX - lastX) * 0.011
      lastX = event.clientX
      startLoop()
    }
    const onPointerUp = (event: PointerEvent) => {
      dragging = false
      el.style.cursor = 'grab'
      if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId)
    }
    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('pointercancel', onPointerUp)

    // In the hero the camera drifts down and in as the section scrolls away.
    let scrollProgress = 0
    const onScroll = () => {
      if (variant === 'open') return
      const rect = host.getBoundingClientRect()
      scrollProgress = Math.min(1, Math.max(0, -rect.top / Math.max(rect.height * 0.65, 1)))
      if (reduceMotion && visible) renderRef.current?.()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    const applyScene = (now: number) => {
      group.rotation.y = spin + scrollProgress * 1.4
      group.position.y = reduceMotion ? baseY : baseY + Math.sin(now / 1900) * 0.008

      if (variant === 'open') {
        capGroup.position.y = reduceMotion ? 1.885 : 1.885 + Math.sin(now / 1400) * 0.035
        capGroup.rotation.y = reduceMotion ? 0 : Math.sin(now / 2600) * 0.24
        camera.position.y = reduceMotion ? 1.85 : 1.85 + Math.sin(now / 4200) * 0.02
        camera.lookAt(0, 0.98, 0)
      } else {
        const p = scrollProgress
        camera.position.y = 0.18 + p * 0.30
        camera.position.z = baseZ - p * 0.25
        camera.lookAt(0, 0.05 * p, 0)
      }
    }

    renderRef.current = () => {
      if (!visible) return
      applyScene(performance.now())
      renderer.render(scene, camera)
    }

    const tick = (now: number) => {
      if (!visible) {
        raf = 0
        return
      }
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now

      if (!dragging && !reduceMotion) target += dt * spinRate
      spin += (target - spin) * Math.min(1, dt * 6)
      applyScene(now)
      renderer.render(scene, camera)

      const settled = reduceMotion && !dragging && Math.abs(target - spin) < 0.0005
      if (settled) {
        spin = target
        raf = 0
        return
      }
      raf = requestAnimationFrame(tick)
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible) {
          if (reduceMotion && !dragging && Math.abs(target - spin) < 0.0005) {
            renderRef.current?.()
          } else {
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

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('pointercancel', onPointerUp)
      for (const item of openExtras) item.dispose()
      material.dispose()
      capMaterial.dispose()
      engraveMaterial.dispose()
      shared.release()
      renderer.dispose()
      el.remove()
      materialRef.current = null
      renderRef.current = null
    }
    // Built once per instance; finish and variant are applied below or at build time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Swap the metal finish without rebuilding the scene.
  useEffect(() => {
    const material = materialRef.current
    if (!material) return
    const next = settings[finish]
    material.color.setHex(next.color)
    material.roughness = next.roughness
    material.clearcoat = next.clearcoat
    renderRef.current?.()
  }, [finish])

  return (
    <div ref={hostRef} className={className} aria-hidden="true">
      {failed ? (
        <div className="flex h-full items-end justify-center pb-10">
          <div className="h-[78%] w-32 rounded-[46%_46%_16%_16%/7%_7%_5%_5%] bg-[linear-gradient(100deg,#f6cba3,#c07c4c_42%,#6f4126_72%,#3d2415)] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]" />
        </div>
      ) : null}
    </div>
  )
}
