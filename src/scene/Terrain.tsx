import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { M, poolTex } from './materials'
import { SnowMound } from './Props'
import { GY, SNOW_R, mulberry, snowHeight } from './world'

export const POND = { x: -2.4, z: -1.55, rx: 1.65, rz: 1.2 }

function SnowDisc() {
  const geo = useMemo(() => {
    const g = new THREE.RingGeometry(0.001, SNOW_R, 112, 34)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, snowHeight(p.getX(i), p.getZ(i)))
    g.computeVertexNormals()
    return g
  }, [])
  return <mesh geometry={geo} material={M.snowGround} receiveShadow />
}

function Cobbles() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const data = useMemo(() => {
    const rnd = mulberry(42)
    const paths: [number, number][][] = [
      [[0.34, 1.4], [0.24, 2.2], [0.5, 3.15], [0.78, 4.25]],
      [[1.05, 0.52], [1.85, 0.92], [2.25, 1.45]],
      [[0.98, -0.78], [1.55, -1.45], [1.95, -1.9]],
      [[-0.95, 0.6], [-1.6, 1.05], [-2.1, 1.5]],
      [[-0.6, -0.9], [-0.54, -1.25], [-0.5, -1.53]],
      [[1.12, 0.02], [2.05, -0.26], [2.8, -0.38]],
    ]
    const out: { p: THREE.Vector3; s: number; sy: number; r: number; c: THREE.Color }[] = []
    const addStone = (x: number, z: number) => {
      if (Math.hypot(x, z) > SNOW_R - 0.36) return
      // leave the pond and its rock border clear
      if (Math.hypot((x - POND.x) / (POND.rx + 0.1), (z - POND.z) / (POND.rz + 0.1)) < 1) return
      const y = snowHeight(x, z) + 0.025
      out.push({
        p: new THREE.Vector3(x, y, z),
        s: 0.86 + rnd() * 0.26,
        sy: 0.72 + rnd() * 0.38,
        r: rnd() * 6,
        c: new THREE.Color().setHSL(0.595 + (rnd() - 0.5) * 0.035, 0.075 + rnd() * 0.035, 0.39 + rnd() * 0.16),
      })
    }
    // A broad cobbled plaza circles the fir tree.
    for (let ring = 0; ring < 4; ring++) {
      const r = 1.45 + ring * 0.275
      const n = Math.round((Math.PI * 2 * r) / 0.245)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.09
        addStone(Math.cos(a) * (r + (rnd() - 0.5) * 0.08), Math.sin(a) * (r + (rnd() - 0.5) * 0.08))
      }
    }
    for (const path of paths) {
      const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z)))
      const length = curve.getLength()
      const steps = Math.floor(length / 0.235)
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const pt = curve.getPoint(t)
        const tan = curve.getTangent(t)
        const width = Math.abs(tan.x) > Math.abs(tan.z) ? 1 : 0
        for (let w = -1; w <= 1; w++) {
          const off = (w + width * 0.48) * 0.255 + (rnd() - 0.5) * 0.07
          const x = pt.x - tan.z * off + (rnd() - 0.5) * 0.055
          const z = pt.z + tan.x * off + (rnd() - 0.5) * 0.055
          addStone(x, z)
        }
      }
    }
    return out
  }, [])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    data.forEach((d, i) => {
      e.set(0, d.r, 0)
      q.setFromEuler(e)
      m.compose(d.p, q, new THREE.Vector3(d.s, d.sy, d.s))
      ref.current!.setMatrixAt(i, m)
      ref.current!.setColorAt(i, d.c)
    })
    ref.current!.instanceMatrix.needsUpdate = true
    ref.current!.instanceColor!.needsUpdate = true
  }, [data])

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, data.length]} receiveShadow>
      <cylinderGeometry args={[0.142, 0.158, 0.055, 7]} />
      <meshStandardMaterial flatShading roughness={0.84} metalness={0.02} />
    </instancedMesh>
  )
}

function Pond() {
  const rocks = useMemo(() => {
    const rnd = mulberry(9)
    const out: { x: number; z: number; s: number; y: number; sx: number; sz: number }[] = []
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2
      if (Math.abs(Math.sin(a)) < 0.86) continue // the wider bridge meets the banks here
      const n = 1 + (rnd() - 0.5) * 0.055
      const x = POND.x + Math.cos(a) * (POND.rx + 0.01) * n
      const z = POND.z + Math.sin(a) * (POND.rz + 0.01) * n
      out.push({ x, z, s: 0.1 + rnd() * 0.09, y: snowHeight(x, z), sx: 0.9 + rnd() * 0.55, sz: 0.8 + rnd() * 0.45 })
    }
    return out
  }, [])
  const y = GY + 0.052
  return (
    <group>
      {/* polished blue ice with a painted frost / crack texture and clear-coat sheen */}
      <mesh position={[POND.x, y, POND.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[POND.rx, POND.rz, 1]} material={M.ice} receiveShadow>
        <circleGeometry args={[1, 52]} />
      </mesh>
      {/* thin darker inner rim helps the ice read as a frozen pond */}
      <mesh position={[POND.x, y - 0.006, POND.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[POND.rx + 0.055, POND.rz + 0.055, 1]}>
        <ringGeometry args={[0.94, 1, 52]} />
        <meshBasicMaterial color="#6ab3cc" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      {/* warm lantern reflections stretched across the ice */}
      {[
        { x: 0.46, z: 0.58, sx: 0.95, sz: 0.22, o: 0.5 },
        { x: -0.6, z: 0.54, sx: 0.58, sz: 0.15, o: 0.34 },
        { x: 0.12, z: -0.62, sx: 0.75, sz: 0.18, o: 0.28 },
      ].map((g, i) => (
        <mesh key={i} position={[POND.x + g.x, y + 0.008, POND.z + g.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[g.sx, g.sz, 1]} renderOrder={2}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={poolTex} transparent opacity={g.o} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
      {/* small bright glints on the frozen surface */}
      {[
        [0.46, 0.7, 0.17, 0.035],
        [-0.77, 0.36, 0.15, 0.026],
        [0.96, -0.46, 0.13, 0.025],
        [-0.25, -0.78, 0.2, 0.03],
        [0.28, 0.86, 0.09, 0.023],
        [-1.02, -0.28, 0.08, 0.022],
      ].map(([x, z, w, h], i) => (
        <mesh key={i} position={[POND.x + x, y + 0.013, POND.z + z]} rotation={[0, 0.2 * (i - 2), 0]} material={M.iceGlint}>
          <boxGeometry args={[w, 0.006, h]} />
        </mesh>
      ))}
      {rocks.map((r, i) => (
        <group key={i} position={[r.x, r.y + 0.015, r.z]}>
          <mesh material={i % 3 ? M.stone : M.stoneLight} scale={[r.sx, 0.62, r.sz]} castShadow>
            <dodecahedronGeometry args={[r.s, 0]} />
          </mesh>
          <SnowMound position={[0, r.s * 0.36, 0]} scale={[r.s * r.sx * 1.5, r.s * 0.78, r.s * r.sz * 1.5]} seed={i + 2} />
        </group>
      ))}
    </group>
  )
}

const SPAN = 1.74
const RISE = 0.43
const DECK = 0.18
const BRIDGE_DEPTH = 1.36
const HALF_DEPTH = BRIDGE_DEPTH / 2
const PARAPET_Z = HALF_DEPTH - 0.045
const bridgeY = (x: number) => DECK + RISE * Math.max(0, 1 - (x / SPAN) ** 2)
const bridgeSlope = (x: number) => (-2 * RISE * x) / (SPAN * SPAN)

/** World height of the cobbled bridge deck at a given x, for props and characters standing on it. */
export const bridgeDeckHeight = (x: number) => GY + bridgeY(x - POND.x) + 0.083

/** A true hump-backed masonry bridge: cut stone arch, ring stones, cobbled deck, parapets and snow. */
function Bridge() {
  const { body, ring } = useMemo(() => {
    const shape = new THREE.Shape()
    const endX = SPAN + 0.07
    shape.moveTo(-endX, -0.04)
    shape.lineTo(-endX, DECK)
    for (let i = 0; i <= 28; i++) {
      const x = -SPAN + (i / 28) * SPAN * 2
      shape.lineTo(x, bridgeY(x))
    }
    shape.lineTo(endX, DECK)
    shape.lineTo(endX, -0.04)
    shape.closePath()
    const hole = new THREE.Path()
    hole.moveTo(-0.88, -0.02)
    hole.lineTo(-0.88, 0.11)
    hole.quadraticCurveTo(-0.72, 0.32, 0, 0.405)
    hole.quadraticCurveTo(0.72, 0.32, 0.88, 0.11)
    hole.lineTo(0.88, -0.02)
    hole.closePath()
    shape.holes.push(hole)
    const g = new THREE.ExtrudeGeometry(shape, { depth: BRIDGE_DEPTH, bevelEnabled: false, curveSegments: 12 })
    g.translate(0, 0, -HALF_DEPTH)
    g.computeVertexNormals()

    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 18; i++) {
      const x = -0.875 + (i / 18) * 1.75
      pts.push(new THREE.Vector3(x, 0.405 * (1 - (x / 0.88) ** 2) + 0.039, 0))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const ringGeo = new THREE.TubeGeometry(curve, 28, 0.062, 6, false)
    return { body: g, ring: ringGeo }
  }, [])

  const rows = useMemo(() => {
    const out: { x: number; y: number; ang: number; len: number }[] = []
    for (let i = 0; i < 16; i++) {
      const x = -1.6 + ((i + 0.5) / 16) * 3.2
      out.push({ x, y: bridgeY(x), ang: Math.atan(bridgeSlope(x)), len: 3.2 / 16 + 0.012 })
    }
    return out
  }, [])

  return (
    <group position={[POND.x, GY, POND.z + 0.02]}>
      {/* cut-stone arch body */}
      <mesh geometry={body} material={M.stone} castShadow receiveShadow />
      {/* raised arch ring stones on both faces */}
      {[-HALF_DEPTH - 0.013, HALF_DEPTH + 0.013].map((z) => (
        <mesh key={z} geometry={ring} position={[0, 0, z]} material={M.stoneLight} castShadow />
      ))}
      {[-HALF_DEPTH - 0.018, HALF_DEPTH + 0.018].map((z) => (
        <mesh key={`key${z}`} position={[0, 0.443, z]} material={M.stoneWarm} castShadow>
          <boxGeometry args={[0.135, 0.175, 0.075]} />
        </mesh>
      ))}
      {/* individual cobbles laid over the cut-stone hump */}
      {rows.map((r, i) => (
        <group key={i} position={[r.x, r.y + 0.055, 0]} rotation={[0, 0, r.ang]}>
          {[-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45].map((z, j) => (
            <mesh key={j} position={[0, 0, z]} material={(i + j) % 3 === 0 ? M.stoneLight : (i + j) % 3 === 1 ? M.stone : M.stoneWarm} castShadow receiveShadow>
              <boxGeometry args={[r.len * 0.9, 0.056, 0.14]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* low curved parapet walls, capped with thick snowy rolls */}
      {rows.map((r, i) => (
        <group key={`p${i}`} position={[r.x, r.y + 0.13, 0]} rotation={[0, 0, r.ang]}>
          {[-PARAPET_Z, PARAPET_Z].map((z) => (
            <group key={z} position={[0, 0, z]}>
              <mesh material={i % 2 ? M.stoneLight : M.stone} castShadow receiveShadow>
                <boxGeometry args={[r.len + 0.004, 0.2, 0.1]} />
              </mesh>
              <mesh position={[0, 0.1, 0]} material={M.stoneWarm}>
                <boxGeometry args={[r.len + 0.012, 0.025, 0.115]} />
              </mesh>
              <SnowMound position={[0, 0.14, 0]} scale={[r.len * 0.53, 0.055, 0.072]} seed={i * 2 + (z > 0 ? 1 : 0)} />
            </group>
          ))}
        </group>
      ))}
      {/* end piers with snow bonnets */}
      {[-1.7, 1.7].map((x) =>
        [-PARAPET_Z, PARAPET_Z].map((z) => (
          <group key={`${x}${z}`} position={[x, 0.195, z]}>
            <mesh material={M.stone} castShadow receiveShadow>
              <boxGeometry args={[0.19, 0.4, 0.19]} />
            </mesh>
            <mesh position={[0, 0.2, 0]} material={M.stoneLight} castShadow>
              <boxGeometry args={[0.23, 0.055, 0.23]} />
            </mesh>
            <SnowMound position={[0, 0.245, 0]} scale={[0.14, 0.066, 0.14]} seed={7} />
          </group>
        )),
      )}
      {/* low abutments that sink into the snowy banks */}
      {[-1.88, 1.88].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.05, 0]} material={M.stoneDark} castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.25, BRIDGE_DEPTH + 0.28]} />
          </mesh>
          <SnowMound position={[x + (x > 0 ? 0.15 : -0.15), 0.13, 0.52]} scale={[0.33, 0.075, 0.3]} seed={x > 0 ? 2 : 5} />
          <SnowMound position={[x + (x > 0 ? 0.12 : -0.12), 0.12, -0.52]} scale={[0.3, 0.07, 0.28]} seed={x > 0 ? 9 : 11} />
        </group>
      ))}
    </group>
  )
}

export function Terrain() {
  return (
    <group>
      {/* layered turned-wood platter */}
      <mesh position={[0, 0.295, 0]} material={M.platter} castShadow receiveShadow>
        <cylinderGeometry args={[5.67, 5.78, 0.65, 96]} />
      </mesh>
      <mesh position={[0, -0.015, 0]} material={M.platterRim} castShadow>
        <cylinderGeometry args={[5.5, 5.36, 0.13, 72]} />
      </mesh>
      <mesh position={[0, 0.635, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.platterRim}>
        <torusGeometry args={[5.61, 0.09, 8, 96]} />
      </mesh>
      <mesh position={[0, 0.23, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.platterRim}>
        <torusGeometry args={[5.735, 0.042, 6, 96]} />
      </mesh>
      <mesh position={[0, 0.625, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.platter}>
        <ringGeometry args={[4.86, 5.63, 96, 1]} />
      </mesh>
      {/* rounded snow bank at the rim of the island */}
      <mesh position={[0, GY - 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.snowGround} scale={[1, 1, 1.42]}>
        <torusGeometry args={[SNOW_R - 0.045, 0.13, 8, 96]} />
      </mesh>
      <SnowDisc />
      <Cobbles />
      <Pond />
      <Bridge />
    </group>
  )
}
