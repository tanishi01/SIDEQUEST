import { useMemo } from 'react'
import { Stars } from '@react-three/drei'

export function Atmosphere({ mobile, reducedMotion }) {
  const rocks = useMemo(() => Array.from({ length: 21 }, (_, i) => ({
    position: [Math.sin(i * 2.39) * (3.4 + i % 4), Math.cos(i * 2.39) * (2 + i % 5), -3 - i % 7],
    scale: .09 + (i % 5) * .054,
    rotation: [i, i * .4, i * .7],
  })), [])
  return <>
    <Stars radius={55} depth={36} count={mobile ? 900 : 2000} factor={3.5} saturation={.65} fade speed={reducedMotion ? 0 : .4} />
    <group position={[-5.2, -1.65, -5]} rotation={[.42, -.15, -.35]}>
      <mesh>
        <sphereGeometry args={[1.75, 48, 36]} />
        <shaderMaterial uniforms={{}} vertexShader={`
          varying vec3 vPoint;
          varying vec3 vNormal;
          void main() {
            vPoint = position;
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `} fragmentShader={`
          varying vec3 vPoint;
          varying vec3 vNormal;
          void main() {
            float bend = sin(vPoint.x * 2. + vPoint.z * 1.5) * .24 + sin(vPoint.z * 5.) * .06;
            float stripe = .5 + .5 * sin((vPoint.y + bend) * 19.);
            vec3 base = mix(vec3(.30,.075,.59),vec3(.81,.23,.57),smoothstep(.04,.97,stripe));
            float daylight = max(0.,dot(normalize(vNormal),normalize(vec3(.6, .85,.8))));
            float rim = pow(1.-max(0.,vNormal.z),3.);
            gl_FragColor = vec4(base*(.18 + daylight*.87)+vec3(.42,.24,.90)*rim*.7,1.);
          }
        `} />
      </mesh>
      {[2.02, 2.19, 2.35].map((radius, i) => <mesh key={radius} rotation={[1.13, 0, 0]}>
        <torusGeometry args={[radius, .022 + i * .01, 8, 96]} />
        <meshBasicMaterial color={i % 2 ? '#a478f8' : '#e5a2d9'} transparent opacity={.48 - i * .08} />
      </mesh>)}
    </group>
    <mesh position={[5.7, 3.1, -9]}>
      <sphereGeometry args={[.68, 28, 24]} /><meshStandardMaterial color="#ee8263" emissive="#a13477" emissiveIntensity={.15} />
    </mesh>
    {rocks.map((rock, i) => <mesh key={i} {...rock}>
      <dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color={i % 2 ? '#7b5ec2' : '#9a427a'} roughness={.86} flatShading />
    </mesh>)}
  </>
}
