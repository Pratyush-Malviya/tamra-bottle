import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

import type { Finish, Product } from '../content'
import { rendererConfig, studioEnvMap } from './copper'
import { buildBottle } from './productBottle'

/**
 * One product, one canvas. The camera is fitted to the bottle's own bounding
 * box, so a short bottle and a tall bottle both fill the frame.
 */
export function ProductScene({
  product,
  finish,
  className,
}: {
  product: Product
  finish: Finish
  className?: string
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const applyFinishRef = useRef<((next: Finish) => void) | null>(null)
  const renderRef = useRef<(() => void) | null>(null)
  const [failed, setFailed] = useState(false)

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
    const envMap = studioEnvMap()
    scene.environment = envMap

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)

    const hemi = new THREE.HemisphereLight(0xfff1e2, 0xb86d43, 0.85)
    const key = new THREE.DirectionalLight(0xffcfa3, 3.0)
    key.position.set(3.2, 4.4, 3.2)
    const rim = new THREE.DirectionalLight(0xffe0c4, 1.6)
    rim.position.set(-4, 2.2, -2.6)
    const fill = new THREE.DirectionalLight(0xffc99e, 1.1)
    fill.position.set(-2.4, -0.6, 3)
    scene.add(hemi, key, rim, fill)

    const model = buildBottle(product, finish)
    scene.add(model.group)
    applyFinishRef.current = model.applyFinish

    let baseZ = 4
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host
      if (!w || !h) return
      renderer.setSize(w, h, false)
      const aspect = w / h
      camera.aspect = aspect
      camera.updateProjectionMatrix()

      // Fit both the height and the width of this product's own box.
      const halfTan = Math.tan((camera.fov * Math.PI) / 360)
      const fitHeight = model.size.y / 2 / halfTan
      const fitWidth = model.size.x / 2 / (halfTan * aspect)
      baseZ = Math.max(fitHeight, fitWidth) * 1.24
      camera.position.set(0, 0, baseZ)
      camera.lookAt(0, 0, 0)
      renderRef.current?.()
    }
    resize()
    renderer.compile(scene, camera)
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    // Drag to turn, with a slow idle turn.
    let spin = -0.42
    let target = spin
    let dragging = false
    let lastX = 0
    const el = renderer.domElement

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

    let visible = false
    let raf = 0
    let last = performance.now()

    const paint = (now: number) => {
      model.group.rotation.y = spin
      model.group.position.y = reduceMotion ? model.group.position.y : Math.sin(now / 2100) * 0.006
      renderer.render(scene, camera)
    }

    renderRef.current = () => {
      if (!visible) return
      paint(performance.now())
    }

    const tick = (now: number) => {
      if (!visible) {
        raf = 0
        return
      }
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      if (!dragging && !reduceMotion) target += dt * 0.2
      spin += (target - spin) * Math.min(1, dt * 6)
      paint(now)
      raf = requestAnimationFrame(tick)
    }

    const startLoop = () => {
      if (visible && !raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible) {
          if (reduceMotion) {
            paint(performance.now())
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
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('pointercancel', onPointerUp)
      model.dispose()
      envMap?.dispose()
      renderer.dispose()
      el.remove()
      applyFinishRef.current = null
      renderRef.current = null
    }
    // Rebuilt only when the product changes; the finish is applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id])

  useEffect(() => {
    applyFinishRef.current?.(finish)
    renderRef.current?.()
  }, [finish])

  return (
    <div ref={hostRef} className={className} aria-hidden="true">
      {failed ? (
        <div className="flex h-full items-end justify-center pb-10">
          <div className="h-[70%] w-24 rounded-[46%_46%_16%_16%/7%_7%_5%_5%] bg-[linear-gradient(100deg,#f6cba3,#c07c4c_42%,#6f4126_72%,#3d2415)] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]" />
        </div>
      ) : null}
    </div>
  )
}
