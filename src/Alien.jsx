import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'

export function Alien({ pointer, loading, won, reducedMotion, boss = false }) {
  const head = useRef()
  const eyes = useRef()
  const body = useRef()
  const skin = boss ? '#fa634a' : '#b8ff67'
  const suit = boss ? '#3a1465' : '#6940db'

  useFrame(({ clock }, dt) => {
    const t = reducedMotion ? 0 : clock.elapsedTime
    const enthusiasm = loading || won ? 2.2 : 1
    body.current.position.y = Math.sin(t * enthusiasm * 2) * 0.10
    body.current.scale.y = 1 + Math.sin(t * 2) * 0.025
    head.current.rotation.x = MathUtils.damp(head.current.rotation.x, -pointer.current.y * .23, 7, dt)
    head.current.rotation.y = MathUtils.damp(head.current.rotation.y, pointer.current.x * .43, 7, dt)
    const blink = t % 4.7
    eyes.current.scale.y = blink > 4.44 ? Math.max(.08, Math.abs(blink - 4.57) * 8) : 1
    eyes.current.position.x = pointer.current.x * .045
    eyes.current.position.y = pointer.current.y * .04
  })

  return <group ref={body}>
    <mesh position={[0, -.49, 0]} scale={[.66, .66, .5]}>
      <sphereGeometry args={[1, 32, 24]} /><meshStandardMaterial color={suit} roughness={.38} metalness={.24} />
    </mesh>
    <mesh position={[0, -.52, .46]} rotation={[0, 0, Math.PI / 4]}>
      <boxGeometry args={[.23, .23, .09]} /><meshStandardMaterial color="#ffca69" emissive="#ff6a21" emissiveIntensity={.6} />
    </mesh>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * .65, -.52, .02]} rotation={[0, 0, side * .75]} scale={[.22, .45, .22]}>
        <sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color={suit} />
      </mesh>
      <mesh position={[side * .34, -1.04, .17]} scale={[.27, .27, .39]}>
        <sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#30206a" />
      </mesh>
    </group>)}
    <group ref={head} position={[0, .34, .05]}>
      <mesh scale={[.94, .67, .66]}>
        <sphereGeometry args={[1, 48, 32]} /><meshStandardMaterial color={skin} roughness={.34} />
      </mesh>
      <mesh position={[0, -.53, -.02]} rotation={[Math.PI / 2, 0, 0]} scale={[1, .72, 1]}>
        <torusGeometry args={[.65, .045, 12, 72]} /><meshStandardMaterial color="#ffd6ff" emissive="#c64dff" emissiveIntensity={.85} />
      </mesh>
      <group ref={eyes}>
        {[-1, 1].map(side => <group key={side} position={[side * .37, .05, .54]} rotation={[0, side * .32, side * -.13]}>
          <mesh scale={[.215, .30, .105]}><sphereGeometry args={[1, 28, 20]} /><meshStandardMaterial color="#170c32" roughness={.19} /></mesh>
          <mesh position={[-.049, .089, .097]} scale={[.063, .084, .023]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[.057, -.087, .09]} scale={[.033, .04, .018]}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color="#7ad9ff" /></mesh>
        </group>)}
      </group>
      <mesh position={[.04, -.245, .598]} scale={[.109, .035, .022]} rotation={[0, 0, .17]}>
        <sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#3a1353" />
      </mesh>
      {[-1, 1].map(side => <group key={side} position={[side * .57, .53, 0]} rotation={[0, 0, side * -.37]}>
        <mesh position={[0, .16, 0]}><cylinderGeometry args={[.055, .074, .35, 12]} /><meshStandardMaterial color={suit} /></mesh>
        <mesh position={[0, .35, 0]}><sphereGeometry args={[.13, 20, 16]} /><meshStandardMaterial color="#ff7dc5" emissive="#ff259d" emissiveIntensity={.45} /></mesh>
      </group>)}
    </group>
  </group>
}

