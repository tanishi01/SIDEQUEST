import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'

export function Inspectable({ children, reducedMotion, pointer, ...props }) {
  const ref = useRef()
  const drag = useRef(null)
  const turn = useRef({ x: 0, y: 0 })
  const hover = useRef(false)

  useFrame(({ clock }, dt) => {
    const model = ref.current
    const cursor = reducedMotion ? { x: 0, y: 0 } : pointer.current
    model.rotation.y = MathUtils.damp(model.rotation.y, turn.current.x + cursor.x * .16, 9, dt)
    model.rotation.x = MathUtils.damp(model.rotation.x, turn.current.y - cursor.y * .10, 9, dt)
    model.position.y = reducedMotion ? 0 : Math.sin(clock.elapsedTime * 1.45) * .12
    model.scale.setScalar(MathUtils.damp(model.scale.x, hover.current && !reducedMotion ? 1.07 : 1, 8, dt))
  })

  function release(event) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    if (event.target.hasPointerCapture(event.pointerId)) event.target.releasePointerCapture(event.pointerId)
  }

  return <group {...props}>
    <group ref={ref} onPointerOver={event => { event.stopPropagation(); hover.current = true }}
      onPointerOut={() => { hover.current = false }}
      onPointerDown={event => {
        event.stopPropagation()
        drag.current = { id: event.pointerId, x: event.nativeEvent.clientX, y: event.nativeEvent.clientY }
        event.target.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        const last = drag.current
        if (last?.id !== event.pointerId) return
        const { clientX, clientY } = event.nativeEvent
        turn.current.x += (clientX - last.x) * .012
        turn.current.y = MathUtils.clamp(turn.current.y + (clientY - last.y) * .008, -.75, .75)
        drag.current = { id: last.id, x: clientX, y: clientY }
      }}
      onPointerUp={release} onPointerCancel={release}>
      {children}
    </group>
  </group>
}
