import { useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrthographicCamera } from '@react-three/drei'
import * as THREE from 'three'
import type { OrthographicCamera as ThreeOrthographicCamera } from 'three'
import { useRef } from 'react'
import { ReferenceFigure } from './scene/ReferenceCharacters'

function StudioCamera({ zoom }: { zoom: number }) {
  const camera = useRef<ThreeOrthographicCamera>(null)
  useFrame(() => {
    camera.current?.lookAt(0, 0, 0)
  })
  return <OrthographicCamera ref={camera} makeDefault position={[0, 0, 5]} zoom={zoom} near={0.01} far={30} />
}

/**
 * A white-background test stage for one character at a time.
 * /?lab=father-mustard-beanie&angle=45 shows that figure from a chosen direction.
 */
export default function CharacterLab() {
  const q = new URLSearchParams(window.location.search)
  const id = q.get('lab') ?? 'father-mustard-beanie'
  const angle = Number(q.get('angle') ?? 0)
  const zoom = Number(q.get('zoom') ?? 1100)

  useEffect(() => {
    document.body.style.background = '#ffffff'
    document.title = `Charakter-Labor · ${id}`
    return () => undefined
  }, [id])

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

        <group position={[0, -0.4, 0]} rotation={[0, THREE.MathUtils.degToRad(angle), 0]}>
          <ReferenceFigure id={id} height={0.8} />
        </group>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.403, 0]} receiveShadow>
          <circleGeometry args={[3, 80]} />
          <meshStandardMaterial color="#ffffff" roughness={1} />
        </mesh>
      </Canvas>
    </div>
  )
}
