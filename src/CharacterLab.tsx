import { useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrthographicCamera } from '@react-three/drei'
import * as THREE from 'three'
import type { OrthographicCamera as ThreeOrthographicCamera } from 'three'
import { HumanCharacter, type CharacterPresetId } from './scene/HumanKit'
import { ReindeerDog } from './scene/ReindeerDog'

const LAB_PRESETS: Record<string, CharacterPresetId> = {
  'grandfather-slate-beard': 'char01',
  'father-mustard-beanie': 'char02',
  'grandmother-cream-scarf': 'char03',
  'grandfather-blue-scarf': 'char04',
  'blonde-mother': 'char05',
  'green-beanie-young-man': 'char06',
  'blonde-girl-gold-coat': 'char07',
  'dark-haired-girl-amber-coat': 'char08',
  'blue-hoodie-boy': 'char09',
  'green-hoodie-boy': 'char10',
  'orange-hoodie-boy': 'char11',
  'gray-hoodie-boy': 'char12',
  'pink-baby': 'char13',
}

function resolvePreset(id: string): CharacterPresetId {
  if (/^char(0[1-9]|1[0-3])$/.test(id)) return id as CharacterPresetId
  return LAB_PRESETS[id] ?? 'char01'
}

function StudioCamera({ zoom }: { zoom: number }) {
  const camera = useRef<ThreeOrthographicCamera>(null)
  useFrame(() => {
    camera.current?.lookAt(0, 0, 0)
  })
  return <OrthographicCamera ref={camera} makeDefault position={[0, 0, 5]} zoom={zoom} near={0.01} far={30} />
}

/**
 * White-background test stage for one HumanKit character at a time.
 * /?lab=char01&angle=45 shows that preset from a chosen direction.
 * Character IDs from the diorama, e.g. /?lab=father-mustard-beanie, also work.
 */
export default function CharacterLab() {
  const q = new URLSearchParams(window.location.search)
  const id = q.get('lab') ?? 'char01'
  const preset = resolvePreset(id)
  const isDog = id === 'dog' || id === 'antler-dog' || id === 'reindeer-dog'
  const angle = Number(q.get('angle') ?? 0)
  const zoom = Number(q.get('zoom') ?? 1050)

  useEffect(() => {
    document.body.style.background = '#ffffff'
    document.title = `Charakter-Labor · ${isDog ? 'reindeer-dog' : preset}`
    return () => undefined
  }, [isDog, preset])

  return (
    <div className="character-lab" style={{ position: 'fixed', inset: 0, background: '#ffffff' }}>
      <Canvas
        dpr={[1, 2]}
        shadows
        gl={{ antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.NoToneMapping }}
        style={{ position: 'absolute', inset: 0 }}
      >
        <color attach="background" args={['#ffffff']} />
        <StudioCamera zoom={zoom} />

        {/* Neutral studio: bright and readable from every side. */}
        <hemisphereLight args={['#ffffff', '#c8c4bd', 1.9]} />
        <directionalLight castShadow position={[-1.4, 2.4, 2.2]} intensity={2.05} color="#fffaf2" shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
        <directionalLight position={[1.8, 0.9, 1.4]} intensity={0.62} color="#e9f1ff" />
        <directionalLight position={[0.1, 1.3, -2.4]} intensity={0.55} />

        <group position={[0, isDog ? -0.36 : -0.44, 0]} rotation={[0, THREE.MathUtils.degToRad(angle), 0]}>
          {isDog ? <ReindeerDog /> : <HumanCharacter preset={preset} />}
        </group>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.443, 0]} receiveShadow>
          <circleGeometry args={[3, 80]} />
          <meshStandardMaterial color="#ffffff" roughness={1} />
        </mesh>
      </Canvas>
    </div>
  )
}
