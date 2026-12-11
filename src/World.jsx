import { useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { Color, MathUtils } from 'three'
import { Alien } from './Alien'
import { Atmosphere } from './Atmosphere'
import { Inspectable } from './Inspectable'
import { Circuit, LockVault, Portal, Trophy } from './Models'
import { Particles } from './Particles'
import { moveCamera } from './camera'

const backgrounds = ['#170b33', '#130c35', '#1c0a31', '#240c40', '#071e37', '#35102d', '#2b1436'].map(color => new Color(color))

function Universe({ journey, stages, pointer, loading, arriving, won, reducedMotion }) {
  const group = useRef()
  const models = useRef([])
  const stage = useRef(0)
  const background = useRef()
  const companion = useRef()
  const mobile = useThree(state => state.size.width <= 760)

  useFrame(({ camera, viewport }, dt) => {
    stage.current = reducedMotion ? Math.round(journey.current) : MathUtils.damp(stage.current, journey.current, 6, dt)
    const last = stages.length - 1
    stage.current = MathUtils.clamp(stage.current, 0, last)
    const progress = stage.current
    const from = Math.floor(progress)
    const next = Math.min(from + 1, last)
    const t = progress - from
    const shift = Math.min(1, progress * 1.2)
    group.current.position.x = mobile ? 0 : Math.min(3.4, viewport.width * .24) * shift
    group.current.position.y = mobile ? .84 + shift * .73 : -.28 + shift * .4
    group.current.scale.setScalar(mobile ? .72 : 1.06)
    background.current.copy(backgrounds[stages[from]]).lerp(backgrounds[stages[next]], t)
    models.current.forEach((model, i) => {
      if (!model) return
      const weight = Math.max(0, 1 - Math.abs(progress - i) * 1.43)
      model.visible = weight > .02
      model.scale.setScalar(weight * weight * .99 + .01)
      model.position.z = (i - progress) * -.95
    })
    companion.current.visible = progress > 1.35
    companion.current.position.set(mobile ? 1.5 : -1.65, mobile ? -.76 : -.82, .3)
    companion.current.scale.setScalar(.29 * Math.min(1, Math.max(0, (progress - 1.35) * 1.8)))
    moveCamera(camera, { stage: progress, mobile, pointer: pointer.current, dt, reducedMotion, loading })
  })

  const alienProps = { pointer, reducedMotion, won, loading: loading || arriving }
  const modelsByTheme = [
    <Alien {...alienProps} />,
    <><Portal energy={loading || arriving} /><group scale={.83}><Alien {...alienProps} /></group></>,
    <Portal energy />,
    <LockVault />,
    <Circuit />,
    <><Alien {...alienProps} boss /><group scale={1.1}><Portal /></group></>,
    <Trophy />,
  ]
  return <>
    <color ref={background} attach="background" args={['#170b33']} />
    <fog attach="fog" args={['#170b33', 13, 49]} />
    <ambientLight color="#c4a6ff" intensity={1.32} />
    <hemisphereLight args={['#e2c9ff', '#9444c7', 1.4]} />
    <directionalLight position={[-3, 5, 5]} color="#fff4d1" intensity={2.35} />
    <pointLight position={[5, .9, -2]} color="#fa46ba" intensity={44} />
    <pointLight position={[-4, 2, -3]} color="#59c5ff" intensity={36} />
    <Atmosphere mobile={mobile} reducedMotion={reducedMotion} />
    <group ref={group}>
      <Particles stage={stage} stages={stages} count={mobile ? 480 : 950} loading={loading} won={won} reducedMotion={reducedMotion} />
      {stages.map((theme, i) => <group key={theme + ':' + i} ref={element => { models.current[i] = element }}>
        <Inspectable pointer={pointer} reducedMotion={reducedMotion}>{modelsByTheme[theme]}</Inspectable>
      </group>)}
      <group ref={companion}><Inspectable pointer={pointer} reducedMotion={reducedMotion}><Alien {...alienProps} /></Inspectable></group>
    </group>
    {!mobile && <EffectComposer multisampling={0}><Bloom mipmapBlur luminanceThreshold={.86} intensity={.67} /></EffectComposer>}
  </>
}

export function World({ journey, stages, loading, arriving, won, reducedMotion }) {
  const pointer = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const onMove = event => {
      if (reducedMotion || event.pointerType === 'touch') return
      pointer.current = { x: event.clientX / innerWidth * 2 - 1, y: 1 - event.clientY / innerHeight * 2 }
    }
    const reset = () => { pointer.current = { x: 0, y: 0 } }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('blur', reset)
      reset()
    }
  }, [reducedMotion])

  return <div className="universe" aria-hidden="true">
    <Canvas fallback={null} camera={{ position: [0, 0, 8.5], fov: 42 }} dpr={[1, 1.65]} gl={{ antialias: true }}>
      <Universe journey={journey} stages={stages} pointer={pointer} loading={loading} arriving={arriving} won={won} reducedMotion={reducedMotion} />
    </Canvas>
  </div>
}
