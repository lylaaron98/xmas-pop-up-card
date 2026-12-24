import * as THREE from 'three'
import * as S from './shaders.js'
import * as art from './art.js'
import { DAY, THEMES } from './content.js'
import { createCharacters } from './characters.js'
import { createNorthPole } from './northpole.js'

// Colours are picked by eye as sRGB, so skip the linear workflow.
THREE.ColorManagement.enabled = false

const END = 6.2 // seconds the opening takes
const clamp = (x) => Math.min(1, Math.max(0, x))
const span = (t, start, length) => clamp((t - start) / length)
const inOut = (x) => x * x * x * (x * (6 * x - 15) + 10)
const outCubic = (x) => 1 - (1 - x) ** 3
const outBack = (x) => 1 + 2.3 * (x - 1) ** 3 + 1.3 * (x - 1) ** 2
const lerp = (a, b, k) => a + (b - a) * k

function outBounce(x) {
  if (x < 0.5) return 4 * x * x
  if (x < 0.8) return 1 - 0.7 * (0.0225 - (x - 0.65) ** 2) * 4
  return 1 - 0.7 * (0.01 - (x - 0.9) ** 2) * 2
}

export function createScene(canvas, { reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(16, 1, 1, 200)

  const time = { value: 0 }
  const lit = { value: 0 }
  const day = { value: 0, goal: 0 }
  const draw = { value: 0 }
  const px = { value: 100 }
  const palette = {
    sky: [0, 1, 2, 3].map(() => new THREE.Color()),
    card: [new THREE.Color(), new THREE.Color()],
    paper: new THREE.Color(),
  }
  const goal = { sky: palette.sky.map((c) => c.clone()), card: palette.card.map((c) => c.clone()), paper: new THREE.Color() }

  // Sky and the North Pole
  const pole = createNorthPole()
  const skyUniforms = { uSky: { value: palette.sky }, uRes: { value: new THREE.Vector2(1, 1) }, uShift: { value: new THREE.Vector2() }, uTime: time, uDay: day, uPaint: { value: pole.layers.map((l) => l.paint.texture) }, uLamps: { value: pole.layers.map((l) => l.lamps.texture) } }
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ vertexShader: S.skyVert, fragmentShader: S.skyFrag, uniforms: skyUniforms, depthTest: false, depthWrite: false }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -10
  scene.add(sky)

  // Card: two halves joined at the fold (z = 0). The back half swings on it.
  const messageTex = art.canvasTexture(2048, 1638)
  const coverTex = art.canvasTexture(2048, 1638)
  const reveal = { value: 0 }

  function panel(z0, z1, y, { kind, map, up = true, order, revealBy = { value: 2 } }) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-2, y, z0, -2, y, z1, 2, y, z1, 2, y, z0], 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(up ? [0, 1, 0, 0, 1, 0, 1, 1] : [0, 0, 0, 1, 1, 1, 1, 0], 2))
    geo.setIndex(up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])
    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: S.cardVert,
        fragmentShader: S.cardFrag,
        transparent: true,
        side: kind === 2 ? THREE.DoubleSide : THREE.FrontSide,
        uniforms: {
          uA: { value: palette.card[0] },
          uB: { value: palette.card[1] },
          uLit: kind === 0 ? lit : { value: 0 },
          uShade: { value: 1 },
          uKind: { value: kind },
          uReveal: revealBy,
          uHasMap: { value: map ? 1 : 0 },
          uMap: { value: map ?? null },
        },
      }),
    )
    mesh.renderOrder = order
    return mesh
  }

  const front = panel(0, 3.2, 0, { kind: 0, map: messageTex.texture, order: 2, revealBy: reveal })
  const back = new THREE.Group()
  const backInside = panel(-3.2, 0, 0, { kind: 0, order: 3 })
  const cover = panel(-3.2, 0, -0.06, { kind: 1, map: coverTex.texture, up: false, order: 4 })
  back.add(panel(-3.2, 0, -0.05, { kind: 2, order: 1 }), backInside, cover)
  scene.add(panel(0, 3.2, -0.05, { kind: 2, order: 1 }), front, back)

  // "Click me!" tag that floats beside the closed card
  const prompt = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.79),
    new THREE.MeshBasicMaterial({ map: art.promptTexture(), transparent: true, depthWrite: false }),
  )
  prompt.rotation.x = -Math.PI / 2
  prompt.renderOrder = 6
  scene.add(prompt)

  // Paper trees: two halves folded down the middle, like a real pop-up
  function halfTree(h, w, tiers) {
    const s = new THREE.Shape()
    s.moveTo(0, h)
    let x = 0
    let y = h
    for (let i = 1; i <= tiers; i++) {
      const tipX = w * (i / tiers) ** 0.8
      const tipY = h * (1 - (0.93 * i) / tiers)
      s.quadraticCurveTo(x + (tipX - x) * 0.35, y + (tipY - y) * 0.62, tipX * 0.97, tipY + h * 0.012)
      s.quadraticCurveTo(tipX * 1.03, tipY - h * 0.022, tipX * 0.9, tipY - h * 0.012)
      x = tipX * 0.62
      y = tipY + h * 0.012
      s.quadraticCurveTo(tipX * 0.75, tipY - h * 0.004, x, y)
    }
    s.lineTo(w * 0.09, y)
    s.lineTo(w * 0.09, 0)
    s.lineTo(0, 0)
    return new THREE.ShapeGeometry(s, 10)
  }

  const FOLD = 0.42
  const trees = [
    { x: 0, z: -0.1, h: 2.75, w: 0.92, tiers: 5, start: 1.0, length: 1.15, warm: 1 },
    { x: -1.3, z: -1.75, h: 1.6, w: 0.52, tiers: 4, start: 0.95, length: 0.95, warm: 0 },
    { x: 1.1, z: -2.35, h: 1.1, w: 0.36, tiers: 4, start: 1.12, length: 0.9, warm: 0 },
  ].map((spec) => {
    const root = new THREE.Group()
    root.position.set(spec.x, 0.01, spec.z)
    const lift = new THREE.Group()
    const geo = halfTree(spec.h, spec.w, spec.tiers)
    for (const side of [-1, 1]) {
      const half = new THREE.Mesh(
        geo,
        new THREE.ShaderMaterial({
          vertexShader: S.paperVert,
          fragmentShader: S.paperFrag,
          side: THREE.DoubleSide,
          uniforms: {
            uPaper: { value: palette.paper },
            uH: { value: spec.h },
            uLit: lit,
            uShade: { value: side < 0 ? 1.03 : 0.9 },
            uWarm: { value: spec.warm },
          },
        }),
      )
      half.scale.x = side
      half.rotation.y = side * FOLD
      lift.add(half)
    }
    // Shadow: the same silhouette laid along the card
    const shadow = new THREE.Group()
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(
        geo,
        new THREE.ShaderMaterial({
          vertexShader: S.paperVert,
          fragmentShader: S.shadowFrag,
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          uniforms: { uH: { value: spec.h }, uAlpha: { value: spec.warm ? 0.2 : 0.42 } },
        }),
      )
      m.scale.x = side
      m.renderOrder = 5
      shadow.add(m)
    }
    shadow.rotation.set(-Math.PI / 2, 0, 1.15)
    root.add(shadow, lift)
    scene.add(root)
    return { ...spec, root, lift, shadow }
  })
  const main = trees[0]

  // Baubles sit on the main tree's two halves
  const baubleMat = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vN; void main(){ vec3 n = normalize(vN);
      vec3 c = mix(vec3(.36,.0,.16), vec3(.86,.07,.3), smoothstep(-.5,.9,dot(n, normalize(vec3(-.4,.7,.6)))));
      c += vec3(1.,.8,.8)*.9*pow(max(dot(n, normalize(vec3(-.35,.55,.75))),0.),24.);
      gl_FragColor = vec4(c,1.); }`,
  })
  const ball = new THREE.SphereGeometry(0.075, 20, 14)
  const baubles = [
    [0.34, 0.4], [-0.52, 0.55], [0.3, 1.0], [-0.2, 1.02], [-0.36, 1.42], [0.05, 1.6], [0.27, 1.95],
  ].map(([u, y]) => {
    const m = new THREE.Mesh(ball, baubleMat)
    m.position.set(u * Math.cos(FOLD), y, -Math.abs(u) * Math.sin(FOLD) + 0.05)
    main.lift.add(m)
    return m
  })

  // Ribbon of light spiralling up the tree
  class Spiral extends THREE.Curve {
    getPoint(k, out = new THREE.Vector3()) {
      const a = k * Math.PI * 2 * 5.2 + 2
      const r = 0.16 + 0.82 * (1 - k) ** 0.85
      return out.set(Math.cos(a) * r, 0.12 + k * 2.55, Math.sin(a) * r)
    }
  }
  const spiral = new Spiral()
  const spiralGroup = new THREE.Group()
  spiralGroup.position.copy(main.root.position)
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }
  for (const [radius, alpha] of [[0.012, 0.5], [0.042, 0.09]]) {
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(spiral, 420, radius, 6),
      new THREE.ShaderMaterial({ ...additive, vertexShader: S.ribbonVert, fragmentShader: S.ribbonFrag, uniforms: { uDraw: draw, uTime: time, uAlpha: { value: alpha } } }),
    )
    tube.renderOrder = 8
    spiralGroup.add(tube)
  }

  function points(count, vertexShader, fragmentShader, uniforms, extra = {}) {
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const seed = Float32Array.from({ length: count * 4 }, Math.random)
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    const p = new THREE.Points(geo, new THREE.ShaderMaterial({ ...additive, ...extra, vertexShader, fragmentShader, uniforms: { uPx: px, uTime: time, ...uniforms } }))
    p.frustumCulled = false
    p.renderOrder = 10
    return p
  }

  const lights = points(80, S.lightsVert, S.sparkFrag, { uDraw: draw })
  lights.geometry.setAttribute('aK', new THREE.BufferAttribute(Float32Array.from({ length: 80 }, (_, i) => (i + 0.5) / 80), 1))
  const v = new THREE.Vector3()
  for (let i = 0; i < 80; i++) lights.geometry.attributes.position.setXYZ(i, ...spiral.getPoint((i + 0.5) / 80, v))
  spiralGroup.add(lights)
  scene.add(spiralGroup)

  // Star and its glow
  const starAt = new THREE.Vector3(main.x, main.h + 0.13, main.z)
  const glowMap = art.glowTexture()
  const sprite = (map, color, order) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, ...additive, depthTest: true }))
    s.renderOrder = order
    s.position.copy(starAt)
    scene.add(s)
    return s
  }
  const halo = sprite(glowMap, '#ff9d33', 0)
  // Normal blending keeps the glow orange over the blue sky
  halo.material.blending = THREE.NormalBlending
  const core = sprite(glowMap, '#ffb04a', 9)
  const starSprite = sprite(art.starTexture(), '#ffffff', 11)
  const footGlow = sprite(glowMap, '#ffc27a', 9)
  footGlow.position.set(main.x, 0.16, main.z + 0.25)
  const embers = points(46, S.emberVert, S.sparkFrag, { uLit: lit })
  embers.position.copy(starAt)
  scene.add(embers)

  // Gifts
  const giftGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const shadowMat = new THREE.MeshBasicMaterial({ map: glowMap, color: '#2c2650', transparent: true, opacity: 0.6, depthWrite: false })
  const gifts = [
    [-0.78, 0.12, 0.5, '#d81f33', '#ffeede'],
    [0.62, 0.42, 0.38, '#1f86dd', '#16408f'],
    [-0.62, 0.68, 0.3, '#25305f', '#f7b524'],
    [1.12, 0.6, 0.19, '#f0b429', '#8d2468'],
  ].map(([x, z, size, box, ribbon], i) => {
    // Box faces: +x, -x, +y, -y, +z, -z
    const faces = [0.3, 0.02, 0, 0.4, 0.26, 0.4].map(
      (shade, f) => new THREE.MeshBasicMaterial({ map: art.giftTexture(box, ribbon, shade, f === 2) }),
    )
    const mesh = new THREE.Mesh(giftGeo, faces)
    mesh.position.set(x, 0.01, z)
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(x - size * 0.12, 0.012, z + size * 0.1)
    shadow.renderOrder = 5
    scene.add(mesh, shadow)
    return { mesh, shadow, size, start: 1.55 + i * 0.13, hop: 9 }
  })

  // Dwarfs walk in from the back of the card, each with a present
  const cast = createCharacters(day)
  const dwarfs = [
    { hat: '#d3203a', coat: '#2f7d5b', paper: '#f2b53c', ribbon: '#a3203a', start: 2.9, path: [[-0.5, -3.0], [-0.55, -1.7], [-1.0, -0.9], [-1.5, -0.35]] },
    { hat: '#2f8f5f', coat: '#b32638', paper: '#f7efe4', ribbon: '#d3203a', start: 3.15, path: [[0.35, -3.0], [0.5, -1.9], [1.1, -1.4], [1.72, -1.15]] },
    { hat: '#2b6fc2', coat: '#7a3f8f', paper: '#e8556b', ribbon: '#fff0d8', start: 3.45, path: [[0.0, -3.0], [0.2, -1.7], [1.1, -0.9], [1.68, 0.05]] },
    { hat: '#e9a22c', coat: '#2c5f9e', paper: '#3aa66a', ribbon: '#fff0d8', start: 3.75, path: [[-0.2, -3.0], [-0.4, -1.8], [-1.7, -0.7], [-1.62, 0.62]] },
  ].map((spec, i) => {
    const d = cast.dwarf(spec)
    const curve = new THREE.CatmullRomCurve3(spec.path.map(([x, z]) => new THREE.Vector3(x, 0.01, z)))
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat)
    shadow.rotation.x = -Math.PI / 2
    shadow.renderOrder = 5
    scene.add(d.root, shadow)
    return { ...d, curve, shadow, start: spec.start, phase: i * 1.7, hop: 9 }
  })
  const spot = new THREE.Vector3()
  const heading = new THREE.Vector3()
  function poseDwarfs() {
    const facing = -view.baseYaw * 0.9
    for (const d of dwarfs) {
      const k = span(t, d.start, 2.2)
      const show = outBack(span(t, d.start, 0.4))
      const walk = k < 1 ? 1 : 0
      d.root.visible = d.shadow.visible = k > 0
      if (k <= 0) continue
      const s = k * (2 - k) // walks briskly, then slows into place
      d.curve.getPoint(s, spot)
      d.curve.getTangent(Math.min(s, 0.98), heading)
      const stride = s * 34
      // Once in place: a little sway, and every few seconds the present goes up in the air
      const beat = (time.value * 0.55 + d.phase) % 3.4
      const toss = !walk && !reducedMotion && beat < 1 ? Math.sin(beat * Math.PI) : 0
      const jump = d.hop < 0.55 ? Math.sin((d.hop / 0.55) * Math.PI) : 0
      const bob = walk ? Math.abs(Math.sin(stride)) * 0.05 : 0
      d.root.position.set(spot.x, 0.01 + bob + jump * 0.45, spot.z)
      const settle = inOut(clamp((k - 0.72) / 0.28))
      let turn = Math.atan2(heading.x, heading.z)
      turn += Math.atan2(Math.sin(facing - turn), Math.cos(facing - turn)) * settle
      d.root.rotation.set(0, turn, walk ? Math.sin(stride) * 0.1 * (1 - settle) : reducedMotion ? 0 : Math.sin(time.value * 1.6 + d.phase) * 0.045)
      d.root.scale.setScalar(1.12 * Math.max(0.001, show))
      d.feet.forEach((f, i) => {
        const swing = walk ? Math.sin(stride + i * Math.PI) * (1 - settle) : 0
        f.position.z = swing * 0.07
        f.position.y = Math.max(0, swing) * 0.03
      })
      const squat = beat > 0.86 && beat < 1.3 && !walk && !reducedMotion ? Math.sin(((beat - 0.86) / 0.44) * Math.PI) : 0
      d.body.scale.set(1 + squat * 0.05, 1 - squat * 0.07, 1 + squat * 0.05)
      d.load.rotation.x = -toss * 0.5
      d.load.position.y = 0.19 - squat * 0.03
      d.gift.position.set(0, 0.215 - squat * 0.035 + toss * 0.62, 0.22)
      d.gift.rotation.set(0, toss ? inOut(beat) * Math.PI : 0, 0)
      d.shadow.position.set(spot.x - 0.04, 0.012, spot.z + 0.04)
      d.shadow.scale.setScalar(0.62 * Math.max(0.001, show) * (1 - jump * 0.3))
    }
  }

  // Santa: flies in, circles the tree twice, leaves, and comes back a little later
  const sleigh = cast.sleigh()
  const team = [
    { at: 0.72, side: -1 }, { at: 0.72, side: 1 }, { at: 1.2, side: -1 }, { at: 1.2, side: 1 }, { at: 1.68, side: 0 },
  ].map((slot, i) => ({ ...slot, ...cast.reindeer(slot.side === 0), beat: i * 0.9 }))
  const flight = new THREE.Group()
  flight.add(sleigh.root, ...team.map((d) => d.root))
  sleigh.root.scale.setScalar(1.12)
  for (const d of team) d.root.scale.setScalar(1.08)
  const reinMat = new THREE.LineBasicMaterial({ color: '#f2c877' })
  const reins = [-1, 1].map((side) => {
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)), reinMat)
    line.frustumCulled = false
    line.userData.side = side
    flight.add(line)
    return line
  })
  scene.add(flight)
  const showTrail = { value: 0 }
  const TRAIL = 110
  const trail = points(TRAIL, S.trailVert, S.sparkFrag, { uShow: showTrail })
  trail.geometry.setAttribute('aK', new THREE.BufferAttribute(Float32Array.from({ length: TRAIL }, (_, i) => i / TRAIL), 1))
  scene.add(trail)

  const TURN = 0.8 // radians a second
  const FROM = -0.8
  const TO = Math.PI * 4
  const REST = 5 // seconds between visits
  let flown = 0
  let here = 0
  const p0 = new THREE.Vector3()
  const p1 = new THREE.Vector3()
  function along(a, out) {
    const wide = clamp((view.w / view.h - 0.6) / 0.7)
    // Swings in from the far right and leaves the same way
    const away = Math.max(0, (FROM + 1.7 - a) / 1.7) ** 2 + Math.max(0, (a - TO + 1.7) / 1.7) ** 2 + (1 - here) * 1.6
    const across = Math.cos(a) * lerp(2.15, 2.95, wide) * (1 + away * 1.9 * Math.max(1, view.w / view.h / 1.7))
    const toward = Math.sin(a) * 2.0 * (1 + away * 0.4)
    const sin = Math.sin(view.baseYaw)
    const cos = Math.cos(view.baseYaw)
    return out.set(cos * across - sin * toward, 1.75 + 0.22 * Math.sin(a * 2 + 0.6) + away * 1.15, sin * across + cos * toward)
  }
  // Walks forward along the path, so the team keeps its spacing however fast the curve moves
  function ahead(a, distance) {
    const steps = 12
    for (let i = 0; i < steps; i++) a += (distance / steps) * (0.01 / Math.max(0.001, along(a + 0.01, p1).distanceTo(along(a, p0))))
    return a
  }
  function poseSanta(dt) {
    const wanted = t > 4.2 && direction >= 0 ? 1 : 0
    here += (wanted - here) * (1 - Math.exp(-dt * (wanted ? 9 : 3)))
    if (wanted) flown += dt
    else if (here < 0.03) flown = 0
    const round = (TO - FROM) / TURN
    const a = FROM + (reducedMotion ? 2.6 : (flown % (round + REST)) * TURN)
    const flying = here > 0.03 && a < TO && view.focus < 0.98
    flight.visible = trail.visible = flying
    if (!flying) return
    showTrail.value = here * (1 - view.focus)
    const time_ = time.value
    along(a, sleigh.root.position)
    sleigh.root.lookAt(along(a + 0.06, p1))
    sleigh.root.rotateZ(Math.sin(time_ * 2.1) * 0.05)
    sleigh.wave.rotation.set(0.15, 0, -0.5 + Math.sin(time_ * 7) * 0.32)
    for (const d of team) {
      const b = ahead(a, d.at)
      along(b, d.root.position)
      d.root.lookAt(along(b + 0.06, p1))
      d.root.translateX(d.side * 0.17)
      const gallop = time_ * 9 + d.beat
      d.root.position.y += Math.sin(gallop) * 0.035 + 0.02
      d.root.rotateX(Math.cos(gallop) * 0.09)
      d.legs[0].rotation.x = -0.35 + Math.sin(gallop) * 0.75
      d.legs[1].rotation.x = 0.35 - Math.sin(gallop) * 0.75
    }
    for (const line of reins) {
      const side = line.userData.side
      const pos = line.geometry.attributes.position
      const pair = team.filter((d) => d.side === side)
      pos.setXYZ(0, ...sleigh.root.localToWorld(p0.set(side * 0.13, 0.45, 0.24)))
      pair.forEach((d, i) => pos.setXYZ(i + 1, ...d.root.localToWorld(p0.set(side * 0.05, 0.31, 0.14))))
      pos.setXYZ(3, ...team[4].root.localToWorld(p0.set(side * 0.05, 0.31, 0.14)))
      pos.needsUpdate = true
    }
    const pos = trail.geometry.attributes.position
    const seed = trail.geometry.attributes.aSeed
    for (let i = 0; i < TRAIL; i++) {
      const k = i / TRAIL
      along(a - 0.12 - k * 1.25, p0)
      const spread = 0.05 + k * 0.3
      pos.setXYZ(i, p0.x + (seed.getX(i) - 0.5) * spread, p0.y + 0.15 - k * k * 0.5 + (seed.getY(i) - 0.5) * spread, p0.z + (seed.getZ(i) - 0.5) * spread)
    }
    pos.needsUpdate = true
  }

  const snow = points(reducedMotion ? 90 : 260, S.snowVert, S.dotFrag, {}, { blending: THREE.NormalBlending })
  scene.add(snow)
  const burstAge = { value: 99 }
  const burstSize = { value: 1 }
  const burst = points(170, S.burstVert, S.sparkFrag, { uAge: burstAge, uSize: burstSize })
  scene.add(burst)

  function sparkle(at, size = 1) {
    if (reducedMotion) return
    burst.position.copy(at)
    burstAge.value = 0
    burstSize.value = size
  }

  // Timeline: one clock that runs forward to open and backward to close
  let t = 0
  let direction = 0
  function pose() {
    const angle = (Math.PI - 0.012) * (1 - inOut(span(t, 0, 1.35)))
    back.rotation.x = angle
    back.position.y = angle > 0.01 ? 0.012 : 0
    backInside.material.uniforms.uShade.value = lerp(1, 0.72, Math.sin(angle))
    cover.material.uniforms.uShade.value = lerp(1, 0.8, Math.sin(angle))

    for (const tree of trees) {
      const k = span(t, tree.start, tree.length)
      const up = outBack(k)
      tree.root.visible = k > 0
      tree.lift.rotation.x = -(1 - up) * 1.5
      tree.lift.scale.setScalar(lerp(0.55, 1, outCubic(k)))
      tree.shadow.scale.set(outCubic(k), outCubic(k) * 0.62, 1)
    }
    baubles.forEach((b, i) => b.scale.setScalar(Math.max(0.001, outBack(span(t, 1.85 + i * 0.08, 0.5)))))
    for (const g of gifts) {
      const k = span(t, g.start, 0.8)
      const hop = g.hop < 0.6 ? Math.sin((g.hop / 0.6) * Math.PI) : 0
      g.mesh.visible = g.shadow.visible = k > 0
      const s = g.size * outCubic(clamp(k * 3))
      const squash = 1 - 0.14 * Math.sin(clamp((k - 0.42) / 0.3) * Math.PI) + hop * 0.08
      g.mesh.scale.set(s * (2 - squash), Math.max(0.001, s * squash), s * (2 - squash))
      g.mesh.position.y = 0.01 + (1 - outBounce(k)) * 1.5 + hop * 0.42
      g.mesh.rotation.y = g.hop < 0.6 ? inOut(g.hop / 0.6) * Math.PI * 0.5 : 0
      g.shadow.scale.setScalar(Math.max(0.001, g.size * 2.1 * k * (1 - hop * 0.25)))
    }
    draw.value = inOut(span(t, 1.75, 1.6))
    spiralGroup.visible = draw.value > 0
    lit.value = outCubic(span(t, 2.9, 0.9))
    reveal.value = inOut(span(t, 2.5, 1.7))

    const pop = Math.max(0.001, outBack(span(t, 2.85, 0.7)))
    const breathe = reducedMotion ? 0 : Math.sin(time.value * 1.7)
    starSprite.scale.setScalar(0.66 * pop * (1 + 0.05 * breathe))
    starSprite.material.rotation = (1 - pop) * 2 + 0.08 * Math.sin(time.value * 0.8)
    halo.scale.set(5.2 * pop, 3.7 * pop, 1)
    halo.material.opacity = lit.value * lerp(1, 0.75, day.value) * (0.8 + 0.08 * breathe)
    core.scale.setScalar(1.9 * pop)
    core.material.opacity = lit.value * 0.4
    footGlow.scale.set(1.7, 0.75, 1)
    footGlow.material.opacity = lit.value * 0.42

    const away = outCubic(span(t, 0, 0.5))
    prompt.visible = away < 1
    prompt.material.opacity = 1 - away
    const yaw = view.baseYaw
    prompt.position.set(-0.25 * yaw, 0.35 + 0.09 * Math.sin(time.value * 1.8) + away * 1.1, -0.85)
  }

  // Camera: poses for closed, open and reading the message
  const view = { baseYaw: 0.7, free: { x: 0, y: 0, w: 1, h: 1 }, focus: 0, focusGoal: 0, px: 0, py: 0, goalX: 0, goalY: 0, w: 1, h: 1 }
  const target = new THREE.Vector3()
  function place(dt) {
    const ease = 1 - Math.exp(-dt * 3.2)
    view.px += (view.goalX - view.px) * ease
    view.py += (view.goalY - view.py) * ease
    view.focus += (view.focusGoal - view.focus) * (1 - Math.exp(-dt * 4))
    for (const key of ['x', 'y', 'w', 'h']) view.now[key] += (view.free[key] - view.now[key]) * (1 - Math.exp(-dt * 6))

    const freeAspect = (view.w * view.now.w) / (view.h * view.now.h)
    const wide = clamp((freeAspect - 0.6) / 0.7)
    view.baseYaw = lerp(0.27, Math.PI / 4, wide)
    const open = inOut(span(t, 0, 2))
    const f = view.focus
    const sway = reducedMotion ? 0 : Math.sin(time.value * 0.35) * 0.025
    const yaw = lerp(view.baseYaw + sway - view.px * 0.13, -view.px * 0.05, f)
    const pitch = lerp(lerp(0.85, 0.7, wide) + view.py * 0.07, 1.36, f)
    // Pull back while the cover swings past, so it stays in frame
    const swing = Math.sin(back.rotation.x) * (1 - f)
    target.set(0, lerp(lerp(0, 0.45, open), 0, f) + swing * 0.55, lerp(lerp(1.35, 0, open), 1.85, f))
    const needW = lerp(lerp(lerp(5.2, 6.6, wide), lerp(6.1, 8.2, wide), open), 4.3, f)
    const needH = lerp(lerp(5.2, lerp(6.4, 6.5, wide), open), 3.1, f) + swing * 1.5
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    const dist = Math.max(needH / view.now.h, needW / view.now.w / (view.w / view.h)) / 2 / tan
    camera.position.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(target)
    camera.lookAt(target)
    // Centre the card in the space the editor leaves free
    camera.setViewOffset(view.w, view.h, (0.5 - view.now.x - view.now.w / 2) * view.w, (0.5 - view.now.y - view.now.h / 2) * view.h, view.w, view.h)
    // Keep the halo behind every tree so it only tints the sky
    halo.position.copy(starAt).sub(camera.position).multiplyScalar(1.25).add(camera.position)
    px.value = (view.h * renderer.getPixelRatio()) / (2 * tan * dist)
    for (const tree of trees) tree.root.rotation.y = -view.baseYaw * 0.92
    skyUniforms.uShift.value.set(-view.px * 0.012, view.py * 0.012)
  }
  view.now = { ...view.free }

  let ratio = Math.min(devicePixelRatio || 1, 2)
  function resize() {
    view.w = innerWidth
    view.h = innerHeight
    camera.aspect = view.w / view.h
    renderer.setSize(view.w, view.h, false)
    skyUniforms.uRes.value.set(view.w, view.h)
    pole.draw(view.w, view.h, Math.min(ratio, 1.5, 2400 / Math.max(view.w, view.h)))
  }
  renderer.setPixelRatio(ratio)
  resize()
  addEventListener('resize', resize)

  let slow = 0
  function step(dt) {
    time.value += dt * (reducedMotion ? 0.35 : 1)
    burstAge.value += dt
    for (const g of [...gifts, ...dwarfs]) g.hop += dt
    if (direction) {
      const before = t
      t = clamp((t + dt * direction * (reducedMotion ? 4 : direction > 0 ? 1 : 2.1)) / END) * END
      if (before < 2.95 && t >= 2.95) sparkle(starAt, 1)
      if (t === 0 || t === END) direction = 0
    }
    day.value += (day.goal - day.value) * (1 - Math.exp(-dt * 2.2))
    const k = 1 - Math.exp(-dt * 2.6)
    palette.sky.forEach((c, i) => c.lerp(goal.sky[i], k))
    palette.card.forEach((c, i) => c.lerp(goal.card[i], k))
    palette.paper.lerp(goal.paper, k)
    place(dt)
    pose()
    poseDwarfs()
    poseSanta(dt)
  }
  const render = () => renderer.render(scene, camera)

  let last = 0
  function frame(now) {
    const real = (now - last) / 1000
    last = now
    step(Math.min(real, 0.05))
    render()
    // Drop resolution on devices that can't keep up
    slow = real > 0.026 && real < 0.5 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 45 && ratio > 1) {
      ratio = Math.max(1, ratio - 0.35)
      renderer.setPixelRatio(ratio)
      resize()
      slow = 0
    }
  }

  // Pointer
  const ray = new THREE.Raycaster()
  let button = null
  function hit(x, y) {
    if (t < 2.64) return 'closed'
    ray.setFromCamera(new THREE.Vector2((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera)
    const first = ray.intersectObjects([...gifts.map((g) => g.mesh), ...dwarfs.map((d) => d.body), ...(flight.visible ? [sleigh.root] : []), main.lift, front], true)[0]
    if (!first) return null
    const gift = gifts.find((g) => g.mesh === first.object)
    if (gift) return gift
    const dwarf = dwarfs.find((d) => d.body === first.object)
    if (dwarf) return dwarf
    if (first.object.parent === sleigh.root) return 'santa'
    if (first.object !== front) return 'tree'
    const { x: u, y: w } = first.uv
    return button && u > button.x0 && u < button.x1 && w > button.y0 && w < button.y1 ? 'button' : 'message'
  }

  const api = {
    setCard(card, isDay) {
      const theme = THEMES[card.theme]
      day.goal = isDay ? 1 : 0
      goal.sky.forEach((c, i) => c.set(theme.sky[i]).lerp(new THREE.Color(DAY.sky[i]), day.goal * DAY.amount))
      goal.card.forEach((c, i) => c.set(theme.card[i]))
      goal.paper.set(theme.paper)
      button = art.drawMessage(messageTex, card)
      art.drawCover(coverTex, card)
    },
    snapColours() {
      day.value = day.goal
      palette.sky.forEach((c, i) => c.copy(goal.sky[i]))
      palette.card.forEach((c, i) => c.copy(goal.card[i]))
      palette.paper.copy(goal.paper)
    },
    setOpen(open) {
      direction = open ? 1 : -1
      if (!open) view.focusGoal = 0
    },
    setFree(rect) {
      view.free = rect
    },
    look(x, y) {
      view.goalX = (x / view.w) * 2 - 1
      view.goalY = (y / view.h) * 2 - 1
    },
    unfocus: () => (view.focusGoal = 0),
    isReading: () => view.focusGoal === 1,
    hot: (x, y) => hit(x, y) !== null,
    // Returns true when the tap should open the card
    tap(x, y) {
      const what = hit(x, y)
      if (what === 'closed') return true
      if (what === 'button') sparkle(new THREE.Vector3(0, 0.5, 1.9), 1.3)
      else if (what === 'tree') sparkle(starAt, 1)
      else if (what === 'santa') sparkle(sleigh.root.position, 0.9)
      else if (what?.root) {
        what.hop = 0
        sparkle(what.root.position.clone().setY(0.6), 0.5)
      } else if (what?.mesh) {
        what.hop = 0
        sparkle(what.mesh.position.clone().setY(0.5), 0.55)
      } else view.focusGoal = what === 'message' && view.focusGoal === 0 ? 1 : 0
      return false
    },
    start: () => renderer.setAnimationLoop(frame),
    step,
    render,
    stop: () => renderer.setAnimationLoop(null),
  }
  return api
}
