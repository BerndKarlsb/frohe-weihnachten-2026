import { Canvas } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { useGame } from '../store'
import { MAX_BOXES } from '../config'
import { Diorama } from './Diorama'
import { Background, Bokeh, Snow } from './Atmosphere'
import { Effects } from './Effects'
import { FeaturedGift } from './FeaturedGift'
import { Controller } from './Controller'

export default function Scene() {
  const boxCount = useGame((s) => (s.config ? s.config.memories.length + 1 : MAX_BOXES))

  return (
    <Canvas
      dpr={[1, 2]}
      shadows="percentage"
      camera={{ fov: 40, near: 1, far: 220, position: [0, 20, 22] }}
      gl={{ antialias: false, toneMapping: THREE.NoToneMapping, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }}
    >
      <Background />
      <hemisphereLight args={['#97aedc', '#482f24', 0.66]} />
      <directionalLight
        position={[-5, 15, 10]}
        intensity={1.68}
        color="#e0e7ff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={2}
        shadow-camera-far={40}
        shadow-bias={-0.00055}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[-8, 6, -8]} intensity={0.46} color="#7c9de5" />
      <directionalLight position={[9, 4, 8]} intensity={0.44} color="#ffc08a" />
      <Environment resolution={64} environmentIntensity={0.34}>
        <Lightformer form="rect" intensity={2.6} color="#ffd3a0" position={[6, 5, 6]} scale={[10, 5, 1]} />
        <Lightformer form="rect" intensity={1.3} color="#86a8ff" position={[-7, 4, -5]} scale={[10, 5, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#dce8ff" position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
      </Environment>

      <Diorama boxCount={boxCount} />
      <FeaturedGift />
      <Effects />
      <Snow />
      <Bokeh />
      <Controller />

      <EffectComposer multisampling={2}>
        <Bloom mipmapBlur intensity={0.52} luminanceThreshold={0.97} luminanceSmoothing={0.3} radius={0.74} />
        <Vignette offset={0.3} darkness={0.36} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  )
}
