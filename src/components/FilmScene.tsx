import { useEffect, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'

import { acquireSharedAssets, finishSettings, POUR_TILT, rendererConfig, waterJetGeometry } from './copper'

/**
 * A scroll-scrubbed product film: 120 frames, interpolated continuously as the
 * reader scrolls so motion stays silky smooth while still mapping cleanly to
 * discrete chapter readouts.
 */
export const FRAME_COUNT = 120

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const smooth = (value: number) => value * value * (3 - 2 * value)
const ramp = (frame: number, from: number, to: number) =>
  smooth(clamp01((frame - from) / Math.max(1, to - from)))

export function FilmScene({
  trackRef,
  onFrame,
  onProgress,
  className,
}: {
  trackRef: RefObject<HTMLDivElement | null>
  onFrame?: (frame: number) => void
  onProgress?: (progress: number, frame: number) => void
  className?: string
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef(onFrame)
  const progressRef = useRef(onProgress)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    frameRef.current = onFrame
    progressRef.current = onProgress
  }, [onFrame, onProgress])

  useEffect(() => {
    const host = hostRef.current
    const track = trackRef.current
    if (!host || !track) return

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
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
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

    // --- the bottle --------------------------------------------------------
    // Tilt lives on the pivot, spin on the bottle itself: a single Euler would
    // swing the tipped neck around the vertical and away from the cup.
    const bottleRoot = new THREE.Group()
    bottleRoot.position.set(-0.42, 0.45, 0)
    const bottle = new THREE.Group()
    bottleRoot.add(bottle)
    root.add(bottleRoot)

    bottle.add(new THREE.Mesh(shared.bodyGeo, copper))

    const collar = new THREE.Mesh(shared.collarGeo, capMaterial)
    collar.rotation.x = Math.PI / 2
    collar.position.y = 1.567
    bottle.add(collar)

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
    bottle.add(engrave)
    disposables.push(engraveMaterial)

    // --- the cap, a sibling so it can be set down --------------------------
    const capGroup = new THREE.Group()
    const cap = new THREE.Mesh(shared.capGeo, capMaterial)
    const capTop = new THREE.Mesh(shared.capTopGeo, capMaterial)
    capTop.scale.y = 0.3
    capTop.position.y = 0.0625
    capGroup.add(cap, capTop)
    root.add(capGroup)

    // --- the pour pose -----------------------------------------------------
    // The bottle lifts and tips past horizontal, so the lip is its low point.
    // The cup sits a little ahead of the mouth, which gives the jet room to arc
    // on its way down instead of dropping in a straight line.
    const REST_POS = new THREE.Vector3(-0.42, 0.45, 0)
    const POUR_POS = new THREE.Vector3(-0.78, 1.16, 0)

    bottleRoot.position.copy(POUR_POS)
    bottleRoot.rotation.z = -POUR_TILT
    bottleRoot.updateMatrixWorld(true)
    const pourMouth = bottle.localToWorld(new THREE.Vector3(0, 1.7, 0))
    const pourAxis = bottle.localToWorld(new THREE.Vector3(0, 1.9, 0)).sub(pourMouth).normalize()
    bottleRoot.position.copy(REST_POS)
    bottleRoot.rotation.z = 0
    bottleRoot.updateMatrixWorld(true)

    const pourOut = new THREE.Vector3(pourAxis.x, 0, pourAxis.z)
    if (pourOut.lengthSq() < 1e-6) pourOut.set(1, 0, 0)
    pourOut.normalize()
    const cupCenter = new THREE.Vector3()
    // The cup moves out on a wide stage, so the pour spans the whole width
    // instead of bunching in the middle with dead margins either side.
    const layoutCup = () => {
      // 0.5 keeps the arc dramatic while leaving the right side column room;
      // the camera orbits, so changing the distance barely moves the cup.
      const arc = 0.5
      cupCenter.set(pourMouth.x, 0, pourMouth.z).addScaledVector(pourOut, arc)
    }
    layoutCup()

    const cupMaterial = copper.clone()
    cupMaterial.side = THREE.DoubleSide
    const cup = new THREE.Mesh(shared.cupGeo, cupMaterial)
    cup.scale.set(1.35, 1.15, 1.35)
    cup.position.set(cupCenter.x, 0, cupCenter.z)
    root.add(cup)
    disposables.push(cupMaterial)

    // --- water: surface, stream, droplets, ripple --------------------------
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

    const surfaceGeo = new THREE.CircleGeometry(1, 64)
    const surface = new THREE.Mesh(surfaceGeo, waterMaterial)
    surface.rotation.x = -Math.PI / 2
    surface.scale.setScalar(0.3)
    root.add(surface)
    disposables.push(surfaceGeo)

    // The jet is re-cut from the current mouth → water pose instead of being a
    // fixed stick, so it can bow, taper and grow with the pour.
    const stream = new THREE.Mesh(new THREE.BufferGeometry(), waterMaterial)
    root.add(stream)
    let streamGeometry: THREE.BufferGeometry | null = stream.geometry
    let streamKey = ''
    disposables.push({ dispose: () => stream.geometry.dispose() })

    const splash = new THREE.Group()
    const dropGeo = new THREE.SphereGeometry(1, 12, 8)
    disposables.push(dropGeo)
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2 + 0.4
      const radius = 0.1 + (i % 3) * 0.035
      const drop = new THREE.Mesh(dropGeo, waterMaterial)
      drop.scale.setScalar(0.015 + (i % 3) * 0.007)
      drop.position.set(Math.cos(angle) * radius, 0.02 + (i % 4) * 0.02, Math.sin(angle) * radius * 0.7)
      splash.add(drop)
    }
    root.add(splash)

    const rippleMaterial = new THREE.MeshBasicMaterial({ color: 0xe8f9fc, transparent: true, opacity: 0.72 })
    const rippleGeo = new THREE.TorusGeometry(0.09, 0.011, 10, 48)
    const ripple = new THREE.Mesh(rippleGeo, rippleMaterial)
    ripple.rotation.x = -Math.PI / 2
    root.add(ripple)
    disposables.push(rippleGeo, rippleMaterial)

    // --- depth ------------------------------------------------------------
    // Real parallax inside the render: a dust field the camera flies through,
    // and halo rings set behind the subject. Both live in world space, so the
    // orbit slides them against the bottle instead of carrying them along.
    const softDot = (() => {
      const size = 64
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) return null
      const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
      grad.addColorStop(0, 'rgba(143,93,62,0.85)')
      grad.addColorStop(0.45, 'rgba(99,99,99,0.35)')
      grad.addColorStop(1, 'rgba(99,99,99,0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, size, size)
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      return texture
    })()

    const DUST_COUNT = 260
    const dustPositions = new Float32Array(DUST_COUNT * 3)
    for (let i = 0; i < DUST_COUNT; i += 1) {
      const radius = 3.1 + Math.random() * 7
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      dustPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
      dustPositions[i * 3 + 1] = radius * Math.cos(phi) * 0.5 + 0.9
      dustPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)
    }
    const dustGeo = new THREE.BufferGeometry()
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
    const dustMaterial = new THREE.PointsMaterial({
      map: softDot ?? undefined,
      color: 0x8f5d3e,
      size: 0.022,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })
    const dust = new THREE.Points(dustGeo, dustMaterial)
    dust.frustumCulled = false
    root.add(dust)
    disposables.push(dustGeo, dustMaterial)

    const backdrop = new THREE.Group()
    scene.add(backdrop)
    const halos: THREE.Mesh[] = []
    for (const [radius, opacity] of [
      [1.55, 0.22],
      [2.25, 0.14],
      [3.1, 0.09],
      [4.15, 0.05],
    ] as const) {
      const haloGeo = new THREE.RingGeometry(radius, radius + 0.009, 160)
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x636363,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      })
      const halo = new THREE.Mesh(haloGeo, haloMat)
      backdrop.add(halo)
      halos.push(halo)
      disposables.push(haloGeo, haloMat)
    }
    const glowMat = new THREE.SpriteMaterial({
      map: softDot ?? undefined,
      color: 0x8f5d3e,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })
    const glow = new THREE.Sprite(glowMat)
    glow.scale.setScalar(8)
    glow.position.z = -0.6
    backdrop.add(glow)
    disposables.push(glowMat)
    if (softDot) disposables.push(softDot)

    // --- keyframed state ---------------------------------------------------
    const CAP_REST = new THREE.Vector3(-0.16, 0.19, 0.62)
    // On its side, axis along the floor, so the profile reads as a cap.
    const CAP_LYING = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.35, Math.PI / 2))
    const TARGET_START = new THREE.Vector3(-0.3, 1.25, 0)
    const TARGET_END = new THREE.Vector3(-0.45, 0.88, 0)
    const mouth = new THREE.Vector3()
    const camTarget = new THREE.Vector3()
    const capSpin = new THREE.Quaternion()
    const bottleQuat = new THREE.Quaternion()
    const spinEuler = new THREE.Euler(0, 0, 0)

    // The subject itself: every pose the bottle, cap and cup take, so a narrow
    // screen can centre and fit the real render instead of a guessed width.
    const subjectBox = new THREE.Box3()
    const measureSubject = () => {
      subjectBox.makeEmpty()
      for (const posed of [false, true]) {
        bottleRoot.position.copy(posed ? POUR_POS : REST_POS)
        bottleRoot.rotation.z = posed ? -POUR_TILT : 0
        bottleRoot.updateMatrixWorld(true)
        subjectBox.expandByObject(bottleRoot)
        subjectBox.expandByObject(capGroup)
        subjectBox.expandByObject(cup)
      }
    }
    measureSubject()
    const subjectSize = subjectBox.getSize(new THREE.Vector3())
    const subjectCenter = subjectBox.getCenter(new THREE.Vector3())

    // The upright bottle on its own, so the hero can centre it vertically in
    // the stage whatever the screen shape, instead of guessing a lift.
    const restBox = new THREE.Box3()
    bottleRoot.position.copy(REST_POS)
    bottleRoot.rotation.z = 0
    bottleRoot.updateMatrixWorld(true)
    restBox.setFromObject(bottleRoot)
    const restCenter = restBox.getCenter(new THREE.Vector3())

    let baseDistance = 4.9
    // The stage is the whole viewport now, with copy over the bottom edge, so
    // the framing lifts the bottle slightly above centre. On wide screens the
    // subject also slides right, clear of the copy column.
    let focalLift = 0.3
    let lateralBias = 0

    // Pointer parallax: a damped slide of the whole camera, so the near dust
    // crosses the subject while it barely moves.
    const pointer = { tx: 0, ty: 0, x: 0, y: 0 }
    const camRight = new THREE.Vector3()
    const camUp = new THREE.Vector3()
    const camShift = new THREE.Vector3()
    const backDir = new THREE.Vector3()
    const haloSpin = new THREE.Quaternion()
    const HALO_AXIS = new THREE.Vector3(0, 0, 1)

    const applyFrame = (frame: number) => {
      const p = frame / (FRAME_COUNT - 1)

      // Frames 40–68: it lifts and tips past horizontal to pour.
      const tipping = ramp(frame, 40, 68)
      bottleRoot.position.lerpVectors(REST_POS, POUR_POS, tipping)
      bottleRoot.rotation.z = -tipping * POUR_TILT
      bottleRoot.updateMatrixWorld(true)

      // --- camera -----------------------------------------------------------
      // The camera is placed before the bottle turns, so the hero can aim the
      // engraved wordmark at the lens instead of guessing a fixed angle.
      // Camera: drifts from the upright bottle to the pour, orbiting as it goes.
      camTarget.lerpVectors(TARGET_START, TARGET_END, ramp(frame, 30, 70))
      // Narrow screens have no copy column beside the render, so the subject
      // sits dead centre instead of being pushed off to one side: the bottle
      // first, then the whole pour as the bottle tips over the cup.
      if (camera.aspect <= 1.15) {
        camTarget.x = THREE.MathUtils.lerp(REST_POS.x, subjectCenter.x, tipping)
        camTarget.y = subjectCenter.y
      }
      const azimuth = -0.34 + p * 0.78
      const elevation = 0.1 + p * 0.32

      // Chapter one: the bottle sits large and to the right of the hero copy,
      // then eases back to the centre as the chapters begin. The weight falls
      // from 1 to 0 over frames 1–18, while the film is still sealed, so the
      // pull to the middle reads as one continuous camera move.
      const wide = camera.aspect > 1.15
      const hero = 1 - smooth(clamp01((p - 0.008) / 0.144))

      // Wide screens close in as the pour starts, so the film fills the stage
      // and the stream, cup and arc all read at full size.
      const zoom = wide ? 1.04 - 0.1 * ramp(frame, 26, 62) : 1.04 - 0.04 * Math.sin(p * Math.PI)
      // In the hero the lens is closer, so the same bottle reads much larger.
      // The pull-back stops short of filling the stage, so the neck and the
      // base keep a margin instead of running off the top edge.
      const radius = baseDistance * zoom * (wide ? 1 - 0.18 * hero : 1 - 0.1 * hero)
      camTarget.y -= focalLift
      // Centre the look-at on the upright bottle, so it sits on the middle line
      // of the right column rather than riding high. The lens sits above the
      // subject and looks down, so the projected centre lands a touch high; a
      // small drop measured in frame heights puts it back on the line.
      if (wide) {
        const heroCentreY = restCenter.y + radius * 0.017
        camTarget.y = THREE.MathUtils.lerp(camTarget.y, heroCentreY, hero)
      }
      // Bias along the camera's own right axis, so the subject keeps its place
      // in the layout as the camera orbits. The hero adds a stronger push to
      // the right, clear of the copy column.
      const bias = lateralBias + (wide ? 0.95 * hero : 0)
      camTarget.x -= bias * Math.cos(azimuth)
      camTarget.z += bias * Math.sin(azimuth)
      camera.position.set(
        camTarget.x + radius * Math.cos(elevation) * Math.sin(azimuth),
        camTarget.y + radius * Math.sin(elevation),
        camTarget.z + radius * Math.cos(elevation) * Math.cos(azimuth),
      )
      camera.lookAt(camTarget)

      // Slide the camera with the pointer; the target follows at a third of the
      // distance, so the composition drifts just enough to read as depth.
      camera.updateMatrixWorld()
      camRight.setFromMatrixColumn(camera.matrixWorld, 0)
      camUp.setFromMatrixColumn(camera.matrixWorld, 1)
      camShift
        .copy(camRight)
        .multiplyScalar(pointer.x * 0.36)
        .addScaledVector(camUp, -pointer.y * 0.24)
      camera.position.add(camShift)
      camTarget.addScaledVector(camShift, 0.34)
      camera.lookAt(camTarget)

      // The bottle turns through the whole sequence. In chapter one it turns
      // its face to the lens, so the wordmark reads straight on and clearly
      // before the film starts, then the slow spin takes over.
      const spin = 0.45 + p * 2.4
      const facing = Math.atan2(
        camera.position.x - bottleRoot.position.x,
        camera.position.z - bottleRoot.position.z,
      )
      // Pick the turn nearest the facing angle, so the blend never unwinds a
      // whole circle on the way in.
      const spinNearest = spin + Math.round((facing - spin) / (Math.PI * 2)) * Math.PI * 2
      bottle.rotation.y = THREE.MathUtils.lerp(spinNearest, facing, hero)
      bottleRoot.updateMatrixWorld(true)

      // Frames 20–34: the cap unscrews and lifts. 32–52: it is set aside.
      const lift = ramp(frame, 20, 34)
      const aside = ramp(frame, 32, 52)
      bottle.localToWorld(mouth.set(0, 1.66, 0))
      capGroup.position.copy(mouth)
      capGroup.position.y += lift * 0.52
      capGroup.position.lerp(CAP_REST, aside)
      spinEuler.set(0, lift * Math.PI * 2.4, 0)
      capSpin.setFromEuler(spinEuler)
      bottle.getWorldQuaternion(bottleQuat)
      capGroup.quaternion.copy(bottleQuat).multiply(capSpin)
      capGroup.quaternion.slerp(CAP_LYING, aside)

      // Frames 34–44: the cup is set down under the mouth.
      const cupIn = ramp(frame, 34, 44)
      cup.visible = cupIn > 0.001
      cup.scale.set(1.35 * cupIn, 1.15 * cupIn, 1.35 * cupIn)
      cup.position.set(cupCenter.x, 0, cupCenter.z)

      // Frames 68–106: the cup fills.
      const waterLevel = 0.2 + ramp(frame, 68, 106) * 0.34
      surface.visible = frame >= 58
      surface.position.set(cupCenter.x, waterLevel, cupCenter.z)

      // Frames 50–72: water leaves the lip, bows over and reaches the cup. The
      // jet is only rebuilt when its pose changes, so the pointer glide can
      // re-run this frame without allocating a tube on every rAF.
      const flow = ramp(frame, 50, 72)
      stream.visible = flow > 0.004
      if (stream.visible) {
        // Start the jet inside the neck (the rim is at 1.565), so the tube is
        // born in the mouth and the lip hides its open end at every tilt.
        bottle.localToWorld(mouth.set(0, 1.5, 0))
        const key = [mouth.x, mouth.y, mouth.z, cupCenter.x, cupCenter.z, waterLevel, flow]
          .map((value) => value.toFixed(3))
          .join('|')
        if (key !== streamKey) {
          streamKey = key
          const previous = streamGeometry
          streamGeometry = waterJetGeometry({
            from: mouth.clone(),
            to: new THREE.Vector3(cupCenter.x, waterLevel + 0.004, cupCenter.z),
            out: pourOut,
            progress: flow,
            radius: 0.066,
            wobble: frame * 0.08,
          })
          stream.geometry = streamGeometry
          previous?.dispose()
        }
      }

      // Droplets and ripple ride the water surface.
      const wet = ramp(frame, 60, 68)
      splash.visible = wet > 0.001
      splash.position.set(cupCenter.x, waterLevel, cupCenter.z)
      ripple.visible = wet > 0.001
      if (ripple.visible) {
        const cycle = ((frame - 60) % 26) / 26
        ripple.position.set(cupCenter.x, waterLevel + 0.006, cupCenter.z)
        ripple.scale.setScalar((0.75 + cycle * 1.7) * wet)
        rippleMaterial.opacity = 0.42 * (1 - cycle) * wet
      }

      // Dust turns with the scroll and leans with the pointer.
      dust.rotation.y = p * 0.62 + pointer.x * 0.14
      dust.rotation.x = pointer.y * 0.07

      // Halos hang behind the subject, square to the lens, turning slowly.
      backDir.subVectors(camTarget, camera.position).normalize()
      backdrop.position.copy(camTarget).addScaledVector(backDir, 2.4)
      backdrop.quaternion.copy(camera.quaternion).multiply(haloSpin.setFromAxisAngle(HALO_AXIS, p * 0.55))
      glow.scale.setScalar(7.6 + p * 1.6)
      glowMat.opacity = 0.14 + Math.sin(p * Math.PI) * 0.1
      halos.forEach((halo, i) => {
        const mat = halo.material as THREE.MeshBasicMaterial
        mat.opacity = [0.22, 0.14, 0.09, 0.05][i] * (0.55 + Math.sin(p * Math.PI) * 0.9)
      })
    }

    const render = () => renderer.render(scene, camera)

    // Scroll position → continuous float frame, damped in rAF when scrolling.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let targetFrame = 0
    let currentFrame = 0
    let lastReportedInt = -1
    let visible = false
    let scrollRaf = 0

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host
      if (!w || !h) return
      renderer.setSize(w, h, false)
      const aspect = w / h
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      const halfTan = Math.tan((camera.fov * Math.PI) / 360)
      const fitHeight = subjectSize.y / (2 * halfTan)
      const fitWidth = subjectSize.x / (2 * halfTan * aspect)
      // Portrait and square stages fit the whole subject with a small margin,
      // so the cup never runs off the edge.
      baseDistance =
        aspect <= 1.15
          ? Math.max(fitHeight, fitWidth) * 1.3
          : aspect > 2.05
            ? 6.6
            : aspect > 1.5
              ? 6.8
              : 7.2
      focalLift = aspect > 1.5 ? 0.08 : aspect > 1.0 ? 0.12 : 0
      lateralBias = aspect > 1.5 ? 0.15 : aspect > 1.15 ? 0.2 : 0
      layoutCup()
      applyFrame(currentFrame)
      if (visible) render()
    }

    const stepScroll = () => {
      if (!visible) {
        scrollRaf = 0
        return
      }
      currentFrame += (targetFrame - currentFrame) * 0.22
      const settled = Math.abs(targetFrame - currentFrame) < 0.02
      if (settled) currentFrame = targetFrame
      applyFrame(currentFrame)
      render()
      const intFrame = Math.round(currentFrame)
      progressRef.current?.(currentFrame / (FRAME_COUNT - 1), intFrame)
      if (intFrame !== lastReportedInt) {
        lastReportedInt = intFrame
        frameRef.current?.(intFrame)
      }
      scrollRaf = settled ? 0 : requestAnimationFrame(stepScroll)
    }

    const measure = () => {
      const rect = track.getBoundingClientRect()
      const total = rect.height - window.innerHeight
      const progress = total > 0 ? clamp01(-rect.top / total) : 0
      targetFrame = progress * (FRAME_COUNT - 1)
      if (reduceMotion) {
        currentFrame = targetFrame
        applyFrame(currentFrame)
        if (visible) render()
        const intFrame = Math.round(currentFrame)
        progressRef.current?.(progress, intFrame)
        if (intFrame !== lastReportedInt) {
          lastReportedInt = intFrame
          frameRef.current?.(intFrame)
        }
        return
      }
      if (visible && !scrollRaf) {
        scrollRaf = requestAnimationFrame(stepScroll)
      }
    }

    const observer = new ResizeObserver(resize)
    observer.observe(host)

    const io = new IntersectionObserver(
      ([entry]) => {
        const was = visible
        visible = entry.isIntersecting
        if (visible && !was) {
          applyFrame(currentFrame)
          render()
          if (!reduceMotion && Math.abs(targetFrame - currentFrame) >= 0.02 && !scrollRaf) {
            scrollRaf = requestAnimationFrame(stepScroll)
          }
        } else if (!visible && scrollRaf) {
          cancelAnimationFrame(scrollRaf)
          scrollRaf = 0
        }
      },
      { threshold: 0.01 },
    )
    io.observe(host)

    // The pointer glide is its own short loop; it stops once it settles, so the
    // scene still never animates on its own.
    let pointerRaf = 0
    const stepPointer = () => {
      pointer.x += (pointer.tx - pointer.x) * 0.1
      pointer.y += (pointer.ty - pointer.y) * 0.1
      const settled = Math.abs(pointer.tx - pointer.x) < 0.0015 && Math.abs(pointer.ty - pointer.y) < 0.0015
      if (settled) {
        pointer.x = pointer.tx
        pointer.y = pointer.ty
      }
      applyFrame(currentFrame)
      if (visible) render()
      pointerRaf = settled ? 0 : requestAnimationFrame(stepPointer)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!visible) return
      pointer.tx = (event.clientX / window.innerWidth) * 2 - 1
      pointer.ty = (event.clientY / window.innerHeight) * 2 - 1
      if (reduceMotion) return
      if (!pointerRaf) pointerRaf = requestAnimationFrame(stepPointer)
    }

    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    resize()
    measure()
    renderer.compile(scene, camera)

    return () => {
      if (scrollRaf) cancelAnimationFrame(scrollRaf)
      if (pointerRaf) cancelAnimationFrame(pointerRaf)
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      window.removeEventListener('pointermove', onPointerMove)
      io.disconnect()
      observer.disconnect()
      for (const item of disposables) item.dispose()
      shared.release()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [trackRef])

  return (
    <div ref={hostRef} className={className} aria-hidden="true">
      {failed ? (
        <div className="flex h-full items-center justify-center">
          <div className="h-[70%] w-32 rounded-[46%_46%_16%_16%/7%_7%_5%_5%] bg-[linear-gradient(100deg,#f6cba3,#c07c4c_42%,#6f4126_72%,#3d2415)] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]" />
        </div>
      ) : null}
    </div>
  )
}
