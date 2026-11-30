// Magic UI Number Ticker, adapted from https://magicui.design/docs/components/number-ticker.
import { useEffect, useRef } from "react"
import {
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react"

const number = new Intl.NumberFormat("es-VE")

export function NumberTicker({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const reducedMotion = useReducedMotion()
  const target = useMotionValue(0)
  const spring = useSpring(target, { damping: 34, stiffness: 160 })

  useEffect(() => {
    if (!inView || reducedMotion) return
    const unsubscribe = spring.on("change", (latest) => {
      if (ref.current)
        ref.current.textContent = number.format(Math.round(latest))
    })
    target.set(value)
    return unsubscribe
  }, [inView, reducedMotion, spring, target, value])

  if (reducedMotion) return <>{number.format(value)}</>
  return (
    <>
      <span className="sr-only">{number.format(value)}</span>
      <span ref={ref} aria-hidden="true">
        0
      </span>
    </>
  )
}
