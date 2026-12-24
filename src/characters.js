// Santa, his reindeer and the dwarfs, built from simple solids and merged so each figure is a few draw calls.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const vertexShader = `attribute vec3 color; varying vec3 vC, vN; void main(){ vC = color; vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`
const fragmentShader = `varying vec3 vC, vN; uniform float uDay; void main(){
  vec3 n = normalize(vN);
  float l = dot(n, normalize(vec3(-.45,.75,.55)));
  vec3 c = vC*mix(mix(vec3(.5,.5,.74), vec3(.68,.68,.84), uDay), vec3(1.05), smoothstep(-.55, .75, l));
  c += vec3(.75,.85,1.)*.2*pow(1.-max(n.z, 0.), 3.);
  gl_FragColor = vec4(c, 1.); }`

const RED = '#d3203a'
const WHITE = '#fbf7f2'
const SKIN = '#f3c0a0'
const GOLD = '#f2b53c'
const DARK = '#2b2540'

const ball = (r) => new THREE.SphereGeometry(r, 18, 12)
const cone = (r, h) => new THREE.ConeGeometry(r, h, 18)
const rod = (r0, r1, h) => new THREE.CylinderGeometry(r0, r1, h, 10)
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z)

// part = [geometry, colour, position, rotation, scale]
function merge(parts) {
  return mergeGeometries(
    parts.map(([geo, hex, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]]) => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone()
      g.applyMatrix4(
        new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)),
      )
      const c = new THREE.Color(hex)
      const n = g.attributes.position.count
      g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => c.toArray()[i % 3]), 3))
      return g
    }),
  )
}

const present = (size, paper, ribbon, at = [0, 0, 0], turn = [0, 0, 0]) => [
  [box(size, size, size), paper, at, turn],
  [box(size * 1.03, size * 1.03, size * 0.26), ribbon, at, turn],
  [box(size * 0.26, size * 1.03, size * 1.03), ribbon, at, turn],
]

export function createCharacters(day) {
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uDay: day } })
  const mesh = (parts) => new THREE.Mesh(merge(parts), material)

  function dwarf({ hat, coat, paper, ribbon }) {
    const root = new THREE.Group()
    const body = mesh([
      [new THREE.CylinderGeometry(0.1, 0.155, 0.24, 18), coat, [0, 0.19, 0]],
      [ball(0.105), coat, [0, 0.3, 0]],
      [new THREE.TorusGeometry(0.143, 0.018, 8, 20), WHITE, [0, 0.085, 0], [Math.PI / 2, 0, 0]],
      [ball(0.09), SKIN, [0, 0.37, 0.02]],
      [cone(0.105, 0.25), WHITE, [0, 0.265, 0.085], [Math.PI - 0.22, 0, 0], [1, 1, 0.6]],
      [ball(0.05), WHITE, [-0.05, 0.355, 0.085], [0, 0, 0.4], [1.2, 0.6, 0.7]],
      [ball(0.05), WHITE, [0.05, 0.355, 0.085], [0, 0, -0.4], [1.2, 0.6, 0.7]],
      [ball(0.032), '#ee9a80', [0, 0.385, 0.115]],
      [new THREE.TorusGeometry(0.092, 0.027, 8, 20), WHITE, [0, 0.425, 0.01], [Math.PI / 2 - 0.1, 0, 0]],
      [cone(0.1, 0.24), hat, [0, 0.54, -0.005], [-0.08, 0, 0]],
      [cone(0.045, 0.16), hat, [0.03, 0.675, -0.025], [-0.2, 0, -0.5]],
      [ball(0.03), WHITE, [0.075, 0.74, -0.035]],
    ])
    const feet = [-1, 1].map((side) => {
      const foot = mesh([[ball(0.055), DARK, [0, 0.03, 0.03], [0, 0, 0], [0.9, 0.65, 1.4]]])
      foot.position.x = side * 0.07
      return foot
    })
    // Arms and present move together
    const load = mesh([
      [rod(0.03, 0.036, 0.17), coat, [-0.12, 0.02, 0.07], [1.25, 0, 0.25]],
      [rod(0.03, 0.036, 0.17), coat, [0.12, 0.02, 0.07], [1.25, 0, -0.25]],
      [ball(0.036), WHITE, [-0.1, 0.045, 0.155]],
      [ball(0.036), WHITE, [0.1, 0.045, 0.155]],
    ])
    load.position.y = 0.24
    const gift = mesh(present(0.185, paper, ribbon))
    root.add(body, ...feet, load, gift)
    root.scale.setScalar(1.12)
    return { root, body, feet, load, gift }
  }

  function reindeer(isLead) {
    const root = new THREE.Group()
    const coat = '#a9714a'
    const dark = '#6d4430'
    const antler = '#e7cfa8'
    const parts = [
      [new THREE.CapsuleGeometry(0.075, 0.17, 6, 14), coat, [0, 0.24, 0], [Math.PI / 2, 0, 0]],
      [ball(0.06), '#e9cfb2', [0, 0.215, 0.04], [0, 0, 0], [0.9, 0.9, 1.7]],
      [rod(0.038, 0.055, 0.17), coat, [0, 0.335, 0.15], [0.5, 0, 0]],
      [new THREE.TorusGeometry(0.05, 0.019, 8, 16), RED, [0, 0.315, 0.142], [Math.PI / 2 + 0.5, 0, 0]],
      [ball(0.056), coat, [0, 0.425, 0.2], [0, 0, 0], [0.9, 0.95, 1.15]],
      [ball(0.036), '#e9cfb2', [0, 0.41, 0.26], [0, 0, 0], [0.95, 0.85, 1.2]],
      [ball(isLead ? 0.028 : 0.017), isLead ? '#ff2b3d' : DARK, [0, 0.42, 0.305]],
      [ball(0.03), '#f4e4d0', [0, 0.27, -0.165]],
    ]
    for (const s of [-1, 1]) {
      parts.push(
        [ball(0.011), DARK, [s * 0.042, 0.445, 0.235]],
        [cone(0.02, 0.06), coat, [s * 0.066, 0.45, 0.175], [0, 0, -s * 1.2]],
        [rod(0.008, 0.011, 0.15), antler, [s * 0.055, 0.535, 0.165], [-0.25, 0, -s * 0.45]],
        [rod(0.006, 0.008, 0.08), antler, [s * 0.075, 0.55, 0.19], [0.9, 0, -s * 0.3]],
        [rod(0.006, 0.008, 0.07), antler, [s * 0.105, 0.6, 0.15], [0, 0, -s * 1.1]],
      )
    }
    const legs = [0.1, -0.1].map((z) => {
      const g = mesh(
        [-1, 1].flatMap((s) => [
          [rod(0.02, 0.014, 0.18), coat, [s * 0.042, -0.09, 0]],
          [rod(0.018, 0.02, 0.035), dark, [s * 0.042, -0.18, 0]],
        ]),
      )
      g.position.set(0, 0.2, z)
      return g
    })
    root.add(mesh(parts), ...legs)
    return { root, legs }
  }

  function sleigh() {
    const root = new THREE.Group()
    const side = new THREE.Shape()
    side.moveTo(-0.34, 0.1)
    side.quadraticCurveTo(-0.44, 0.36, -0.36, 0.46)
    side.quadraticCurveTo(-0.24, 0.42, -0.2, 0.28)
    side.quadraticCurveTo(0, 0.18, 0.14, 0.24)
    side.quadraticCurveTo(0.3, 0.32, 0.36, 0.42)
    side.quadraticCurveTo(0.42, 0.2, 0.24, 0.1)
    side.closePath()
    const hull = new THREE.ExtrudeGeometry(side, { depth: 0.34, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2, curveSegments: 10 })
    hull.translate(0, 0, -0.17)
    hull.rotateY(-Math.PI / 2) // the profile's +x becomes +z, the way it flies
    const runner = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([[-0.42, 0.02], [0, 0], [0.34, 0.01], [0.5, 0.09], [0.47, 0.2], [0.4, 0.17]].map(([z, y]) => new THREE.Vector3(0, y, z))),
      30, 0.014, 7,
    )
    const trim = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([[-0.36, 0.47], [-0.24, 0.41], [-0.19, 0.28], [0, 0.215], [0.14, 0.25], [0.28, 0.32], [0.37, 0.43]].map(([z, y]) => new THREE.Vector3(0, y, z))),
      30, 0.014, 7,
    )
    const parts = [
      [hull, RED],
      [ball(0.17), '#9a6238', [0, 0.42, -0.2], [0, 0, 0], [0.95, 1.05, 0.85]],
      [cone(0.09, 0.1), '#9a6238', [0, 0.61, -0.2], [Math.PI, 0, 0]],
      [new THREE.TorusGeometry(0.05, 0.014, 6, 14), GOLD, [0, 0.575, -0.2], [Math.PI / 2, 0, 0]],
      ...present(0.12, '#1f86dd', '#fff0c8', [0.1, 0.5, -0.3], [0.3, 0.4, 0.2]),
      ...present(0.1, '#2f9d63', GOLD, [-0.11, 0.52, -0.28], [0.1, -0.5, -0.3]),
      // Santa
      [ball(0.145), RED, [0, 0.4, 0.05], [0, 0, 0], [1.05, 1.1, 0.95]],
      [new THREE.TorusGeometry(0.142, 0.018, 8, 22), DARK, [0, 0.37, 0.05], [Math.PI / 2, 0, 0]],
      [box(0.05, 0.045, 0.02), GOLD, [0, 0.37, 0.205]],
      [ball(0.09), SKIN, [0, 0.58, 0.07]],
      [ball(0.09), WHITE, [0, 0.525, 0.12], [0.2, 0, 0], [1.05, 1.15, 0.7]],
      [ball(0.04), WHITE, [-0.035, 0.57, 0.155], [0, 0, 0.4], [1.2, 0.55, 0.6]],
      [ball(0.04), WHITE, [0.035, 0.57, 0.155], [0, 0, -0.4], [1.2, 0.55, 0.6]],
      [ball(0.022), '#ee8a75', [0, 0.592, 0.165]],
      [ball(0.011), DARK, [-0.034, 0.618, 0.148]],
      [ball(0.011), DARK, [0.034, 0.618, 0.148]],
      [new THREE.TorusGeometry(0.083, 0.026, 8, 20), WHITE, [0, 0.645, 0.06], [Math.PI / 2 - 0.15, 0, 0]],
      [cone(0.088, 0.17), RED, [0, 0.73, 0.045], [-0.2, 0, 0]],
      [cone(0.045, 0.13), RED, [0.03, 0.8, -0.005], [-1.1, 0, -0.5]],
      [ball(0.032), WHITE, [0.06, 0.815, -0.065]],
      [rod(0.036, 0.042, 0.17), RED, [-0.13, 0.42, 0.14], [1.2, 0, 0.1]],
      [ball(0.038), WHITE, [-0.13, 0.455, 0.225]],
    ]
    for (const s of [-1, 1]) {
      parts.push([runner, GOLD, [s * 0.15, 0, 0]], [trim, GOLD, [s * 0.187, 0, 0]])
      for (const z of [-0.2, 0.18]) parts.push([rod(0.01, 0.01, 0.12), GOLD, [s * 0.15, 0.06, z]])
    }
    const wave = mesh([
      [rod(0.034, 0.04, 0.18), RED, [0, 0.09, 0]],
      [new THREE.TorusGeometry(0.034, 0.013, 6, 14), WHITE, [0, 0.17, 0], [Math.PI / 2, 0, 0]],
      [ball(0.04), WHITE, [0, 0.21, 0]],
    ])
    wave.position.set(0.12, 0.46, 0.05)
    root.add(mesh(parts), wave)
    return { root, wave }
  }

  return { dwarf, reindeer, sleigh }
}
