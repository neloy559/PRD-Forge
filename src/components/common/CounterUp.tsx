'use client'

import { useRef, useEffect } from 'react'
import { useInView, useMotionValue, useTransform, animate } from 'framer-motion'

interface CounterUpProps {
  target: number
  suffix?: string
  decimals?: number
}

export function CounterUp({ target, suffix = '', decimals = 0 }: CounterUpProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const isInView = useInView(ref, { once: true, margin: '-40px' })
  const motionVal = useMotionValue(0)
  const display = useTransform(motionVal, (v) => v.toFixed(decimals) + suffix)

  useEffect(() => {
    if (isInView) {
      const controls = animate(motionVal, target, { duration: 2, ease: 'easeOut' })
      return controls.stop
    }
  }, [isInView, motionVal, target])

  return <motion.span ref={ref}>{display}</motion.span>
}