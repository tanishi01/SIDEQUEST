import { MathUtils } from 'three'

export function moveCamera(camera, { stage, mobile, pointer, dt, reducedMotion, loading }) {
  const travel = Math.sin(stage * Math.PI)
  const offset = reducedMotion ? 0 : travel
  const x = offset * .48 + pointer.x * .23
  const y = offset * .30 + pointer.y * .18
  const z = (mobile ? 9.8 : 8.5) - Math.abs(offset) * .95 - (loading && !reducedMotion ? .58 : 0)
  camera.position.x = MathUtils.damp(camera.position.x, x, 4.5, dt)
  camera.position.y = MathUtils.damp(camera.position.y, y, 4.5, dt)
  camera.position.z = MathUtils.damp(camera.position.z, z, 4.5, dt)
  camera.lookAt(0, 0, 0)
}
