import { useEffect } from 'react'

/** Calls `fn` every frame while it's on screen: what moves is written straight to the page. */
export default function useEachFrame(fn) {
  useEffect(() => {
    let id = requestAnimationFrame(function tick() {
      fn()
      id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [fn])
}
