import { useEffect } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { POND, bridgeDeckHeight } from './Terrain'

type V3 = [number, number, number]

type ArtSpec = { key: string; id: string; width: number; height: number; dx: number; dz: number }

/**
 * Reference-driven character standees.
 *
 * Each sprite uses the individually cropped reference artwork itself. Sprites are
 * camera-facing, so the drawings stay faithful to the reference from any orbit
 * position instead of degrading into an approximated sculpture from the side.
 * Sizes come directly from the reference silhouette bounding boxes.
 */
export const CHARACTER_ART: ArtSpec[] = [
  { key: 'darkgirl', id: 'dark-haired-girl-amber-coat', width: 322, height: 638, dx: -1.088, dz: -0.36 },
  { key: 'blueboy', id: 'blue-hoodie-boy', width: 290, height: 554, dx: -0.66, dz: -0.36 },
  { key: 'greenboy', id: 'green-hoodie-boy', width: 274, height: 518, dx: -0.252, dz: -0.36 },
  { key: 'baby', id: 'pink-baby', width: 216, height: 384, dx: 0.123, dz: -0.36 },
  { key: 'orangeboy', id: 'orange-hoodie-boy', width: 264, height: 490, dx: 0.493, dz: -0.36 },
  { key: 'blondegirl', id: 'blonde-girl-gold-coat', width: 320, height: 636, dx: 0.909, dz: -0.36 },
  { key: 'grayboy', id: 'gray-hoodie-boy', width: 246, height: 446, dx: 1.318, dz: -0.36 },
  { key: 'mother', id: 'blonde-mother', width: 298, height: 594, dx: -0.453, dz: 0.0 },
  { key: 'father', id: 'father-mustard-beanie', width: 324, height: 656, dx: 0.123, dz: 0.0 },
  { key: 'greenbeanie', id: 'green-beanie-young-man', width: 278, height: 676, dx: 0.688, dz: 0.0 },
  { key: 'graybeard', id: 'grandfather-slate-beard', width: 322, height: 606, dx: -0.92, dz: 0.36 },
  { key: 'grandma', id: 'grandmother-cream-scarf', width: 304, height: 518, dx: -0.3, dz: 0.36 },
  { key: 'bluescarf', id: 'grandfather-blue-scarf', width: 320, height: 610, dx: 1.02, dz: 0.36 },
  { key: 'dog', id: 'antler-dog', width: 544, height: 518, dx: -1.52, dz: 0.26 },
]

const ART_BY_ID = new Map(CHARACTER_ART.map((a) => [a.id, a]))
export const CHARACTER_IDS = CHARACTER_ART.map((a) => a.id)

const artUrl = (key: string) => `${import.meta.env.BASE_URL}characters/art/${key}.png`

function useCharacterTexture(key: string) {
  const tex = useTexture(artUrl(key))
  useEffect(() => {
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    tex.needsUpdate = true
  }, [tex])
  return tex
}

function ArtSprite({ spec, height, position }: { spec: ArtSpec; height: number; position?: V3 }) {
  const tex = useCharacterTexture(spec.key)
  return (
    <sprite position={position ?? [0, 0, 0]} scale={[(height * spec.width) / spec.height, height, 1]} center={[0.5, 0]}>
      <spriteMaterial
        map={tex}
        transparent
        alphaTest={0.06}
        depthWrite={false}
        toneMapped={false}
        polygonOffset
        polygonOffsetFactor={-2}
      />
    </sprite>
  )
}

/** One clean, camera-facing character cutout at model scale. Used by the white lab. */
export function ReferenceFigure({ id, height = 0.8 }: { id: string; height?: number }) {
  const spec = ART_BY_ID.get(id)
  if (!spec) return null
  return <ArtSprite spec={spec} height={height} />
}

/** Grounding shadows keep the standees from looking like they float. */
function GroundShadow({ x, y, z, width }: { x: number; y: number; z: number; width: number }) {
  return (
    <mesh position={[x, y + 0.006, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[width * 0.33, width * 0.14, 1]} renderOrder={1}>
      <circleGeometry args={[1, 24]} />
      <meshBasicMaterial color="#24313a" transparent opacity={0.22} depthWrite={false} />
    </mesh>
  )
}

/**
 * All 14 reference-faithful characters arranged in three rows on the bridge.
 * Kept separate from Diorama until the characters are approved.
 */
export function ReferenceVillageCharacters() {
  const bridgeZ = POND.z + 0.02
  return (
    <group name="reference-village-characters">
      {CHARACTER_ART.map((spec) => {
        const x = POND.x + spec.dx
        const z = bridgeZ + spec.dz
        const y = bridgeDeckHeight(x) + 0.004
        const height = (spec.height / 676) * 0.6
        return (
          <group key={spec.id}>
            <ArtSprite spec={spec} height={height} position={[x, y, z]} />
            <GroundShadow x={x} y={y} z={z} width={(height * spec.width) / spec.height} />
          </group>
        )
      })}
    </group>
  )
}
