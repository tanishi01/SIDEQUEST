import { Line } from '@react-three/drei'

export const nodes = Array.from({ length: 8 }, (_, index) => {
  const angle = index * Math.PI / 4
  return [1.22 * Math.cos(angle), 1.22 * Math.sin(angle), Math.sin(angle * 3) * .45]
})

const links = [[0, 2], [2, 4], [4, 6], [6, 0], [1, 3], [3, 5], [5, 7], [7, 1], [0, 1], [4, 5]]

export function Portal({ energy = false }) {
  return <>
    {[1.33, 1.56, 1.92].map((radius, index) => <mesh key={radius} rotation={[.2 + index * .28, index * .29, -.25]}>
      <torusGeometry args={[radius, .023 + (index === 0 ? .033 : 0), 12, 100]} />
      <meshStandardMaterial color={['#ad6bff', '#ff9ad3', '#5be4ff'][index]} emissive={['#8542ff', '#ff4ebf', '#2ac3ff'][index]} emissiveIntensity={energy ? 2.1 : .65} />
    </mesh>)}
    <mesh rotation={[.4, .65, .4]}>
      <icosahedronGeometry args={[energy ? .73 : .41, 1]} />
      <meshStandardMaterial color="#84fff8" emissive="#3b7dff" emissiveIntensity={.7} wireframe />
    </mesh>
  </>
}

export function LockVault() {
  return <>
    <mesh position={[0, .57, 0]}>
      <torusGeometry args={[.52, .126, 16, 64, Math.PI]} />
      <meshStandardMaterial color="#e4c4ff" metalness={.36} roughness={.27} />
    </mesh>
    <mesh position={[0, -.12, .02]}>
      <boxGeometry args={[1.56, 1.29, .73]} />
      <meshStandardMaterial color="#aa63f6" metalness={.26} roughness={.32} />
    </mesh>
    <mesh position={[0, -.08, .397]}>
      <cylinderGeometry args={[.17, .11, .06, 8]} /><meshStandardMaterial color="#f7bf75" emissive="#ff8b3d" />
    </mesh>
    {[-1, 1].map(side => <group key={side} rotation={[0, 0, side * .62]}>
      {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[side * (1 + i * .19), .15, -.42]} rotation={[i * Math.PI / 2, 0, 0]} scale={[1.55, 1, 1]}>
        <torusGeometry args={[.14, .025, 9, 24]} /><meshStandardMaterial color="#c69cff" emissive="#6923e6" emissiveIntensity={.65} />
      </mesh>)}
    </group>)}
  </>
}

export function Circuit() {
  return <>
    {links.map(([from, to]) => <Line key={from + ':' + to} points={[nodes[from], nodes[to]]} color="#44ebee" lineWidth={1.4} transparent opacity={.7} />)}
    {nodes.map((node, i) => <mesh key={i} position={node}>
      <icosahedronGeometry args={[.18, 1]} /><meshStandardMaterial color={i % 2 ? '#ff83da' : '#82ffff'} emissive={i % 2 ? '#cf2479' : '#26dadd'} emissiveIntensity={1} />
    </mesh>)}
  </>
}

export function Trophy() {
  const profile = [[0, .08], [.28, .08], [.48, .27], [.6, .58], [.62, .69], [.58, .69], [.54, .5], [.39, .28], [.22, .17], [0, .14]]
  return <group rotation={[.08, -.15, -.08]}>
    <mesh scale={1.45}><latheGeometry args={[profile.map(([x, y]) => ({ x, y })), 56]} /><meshStandardMaterial color="#ffca72" metalness={.55} roughness={.22} emissive="#f87e18" emissiveIntensity={.16} /></mesh>
    {[-1, 1].map(side => <mesh key={side} position={[side * .85, .63, 0]} scale={[.78, 1, 1]}>
      <torusGeometry args={[.33, .074, 14, 48]} /><meshStandardMaterial color="#ffb34d" metalness={.48} roughness={.22} />
    </mesh>)}
    <mesh position={[0, -.1, 0]}><cylinderGeometry args={[.14, .26, .6, 36]} /><meshStandardMaterial color="#ffce78" metalness={.46} /></mesh>
    <mesh position={[0, -.44, 0]}><cylinderGeometry args={[.5, .59, .2, 6]} /><meshStandardMaterial color="#8957df" metalness={.38} /></mesh>
    <mesh position={[0, .51, .82]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[.25, .25, .11]} /><meshStandardMaterial color="#dafff8" emissive="#64ffac" emissiveIntensity={.8} /></mesh>
  </group>
}
