import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, MathUtils } from 'three'
import { nodes } from './Models'

const colors = ['#9568ff', '#5ef6ff', '#ed7bff', '#b778ff', '#4affde', '#ff785f', '#ffd361'].map(color => new Color(color))
const smooth = (n) => n * n * (3 - 2 * n)

function positionFor(scene, angle, latitude, scatter, index) {
  const disk = Math.sqrt(1 - latitude * latitude)
  const ring = 1.7 + scatter * .35
  const ringX = Math.cos(angle) * ring
  const ringY = Math.sin(angle) * ring
  switch (scene) {
    case 0: return [ringX * 1.26, ringY * .84, latitude * 1.12]
    case 1: return [ringX, ringY, latitude * .48]
    case 2: return [disk * Math.cos(angle) * 1.74, latitude * 1.74, disk * Math.sin(angle) * 1.74]
    case 3: return [Math.sign(ringX) * (1.28 + scatter) + latitude * .16, ringY * .77, ringX * .47]
    case 4: {
      const node = nodes[index % nodes.length]
      return [node[0] + scatter * Math.cos(angle), node[1] + scatter * Math.sin(angle), node[2] + latitude * scatter]
    }
    case 5: return [ringX * 1.1, ringY * 1.15, latitude + scatter]
    default: {
      const y = latitude * .91
      const radius = y > .05 ? .31 + y * .53 : .17 + Math.max(0, -y - .45) * .92
      return [Math.cos(angle) * (radius + scatter * .6), y, Math.sin(angle) * (radius + scatter * .6)]
    }
  }
}

export function Particles({ stage, stages, count, loading, won, reducedMotion }) {
  const points = useRef()
  const uniforms = useMemo(() => ({ tint: { value: colors[0].clone() }, size: { value: 18 } }), [])
  const { positions, targets } = useMemo(() => {
    const targets = Array.from({ length: 7 }, () => new Float32Array(count * 3))
    let seed = 72
    const random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2
      const latitude = random() * 2 - 1
      const scatter = random() ** 2 * .9
      targets.forEach((target, scene) => target.set(positionFor(scene, angle, latitude, scatter, i), i * 3))
    }
    return { positions: targets[0].slice(), targets }
  }, [count])

  useFrame(({ clock }) => {
    // While waiting, particles begin morphing from the terminal toward the briefing portal.
    const themes = loading ? [0, 1, 2] : stages
    const progress = loading && !reducedMotion ? Math.min(2, stage.current + .85) : stage.current
    const index = Math.min(themes.length - 1, Math.floor(progress))
    const from = themes[index]
    const to = themes[Math.min(themes.length - 1, index + 1)]
    const mix = smooth(progress - index)
    const time = reducedMotion ? 0 : clock.elapsedTime
    const spread = won && stage.current > stages.length - 1.5 && !reducedMotion ? 1 + (1 + Math.sin(time * 1.8)) * .45 : 1
    const expansion = 1 + Math.sin(mix * Math.PI) * .4
    const attribute = points.current.geometry.attributes.position
    for (let i = 0; i < positions.length; i++) {
      positions[i] = MathUtils.lerp(targets[from][i], targets[to][i], mix) * expansion * spread
        + Math.sin(i * .71 + time * 1.15) * .034
    }
    attribute.needsUpdate = true
    uniforms.tint.value.copy(colors[from]).lerp(colors[to], mix)
    uniforms.size.value = loading ? 26 : 19
    points.current.rotation.z = Math.sin(time * .28) * .17
    points.current.rotation.y = time * .1
  })

  return <points ref={points} frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
    <shaderMaterial uniforms={uniforms} transparent depthWrite={false} blending={2}
      vertexShader={`
        uniform float size;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(size / -mv.z, 1.1, 5.5);
        }
      `}
      fragmentShader={`
        uniform vec3 tint;
        void main() {
          float falloff = 1. - smoothstep(.02, .5, length(gl_PointCoord - .5));
          gl_FragColor = vec4(tint, falloff * .8);
        }
      `} />
  </points>
}
