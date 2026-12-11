import { useCallback, useEffect, useRef } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import 'lenis/dist/lenis.css'

gsap.registerPlugin(ScrollTrigger)

export function useJourney(stages, reducedMotion) {
  const journey = useRef(0)
  const lenis = useRef(null)

  useEffect(() => {
    if (reducedMotion) return
    const scroll = new Lenis({ duration: 1.05 })
    lenis.current = scroll
    const frame = time => scroll.raf(time * 1000)
    scroll.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(frame)
    return () => {
      gsap.ticker.remove(frame)
      scroll.destroy()
      lenis.current = null
    }
  }, [reducedMotion])

  useEffect(() => {
    const scenes = [...document.querySelectorAll('[data-scene]')]
    const last = scenes.length - 1

    function update() {
      const y = window.scrollY
      const next = scenes.findIndex(scene => scene.offsetTop > y)
      if (next < 1) {
        journey.current = next === 0 ? 0 : last
        return
      }
      const start = scenes[next - 1].offsetTop
      journey.current = next - 1 + (y - start) / (scenes[next].offsetTop - start)
    }

    const trigger = ScrollTrigger.create({
      trigger: scenes[0],
      start: 'top top',
      end: () => Math.max(1, scenes[last].offsetTop),
      onUpdate: update,
      onRefresh: update,
    })
    const context = gsap.context(() => {
      if (reducedMotion) return
      scenes.slice(1).forEach(scene => {
        gsap.from(scene.querySelector('.scene-copy'), {
          opacity: .35, y: 35,
          scrollTrigger: { trigger: scene, start: 'top bottom', end: 'top 45%', scrub: .35 },
        })
      })
    })
    lenis.current?.resize()
    ScrollTrigger.refresh()
    update()
    return () => {
      context.revert()
      trigger.kill()
    }
  }, [stages, reducedMotion])

  const scrollToScene = useCallback((id, onComplete) => {
    const scene = document.getElementById(id)
    if (!scene) return
    if (lenis.current) {
      lenis.current.scrollTo(scene, { duration: .95, lock: Boolean(onComplete), onComplete })
    } else {
      scene.scrollIntoView({ behavior: 'instant' })
      onComplete?.()
    }
  }, [])

  return { journey, scrollToScene }
}
