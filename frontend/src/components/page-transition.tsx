import type { PropsWithChildren } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

export function PageTransition({ children }: PropsWithChildren) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.16 }}
    >
      {children}
    </motion.div>
  )
}
