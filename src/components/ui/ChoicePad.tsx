import { motion } from 'framer-motion'

interface Props {
  layoutId: string
}

export function ChoicePad(props: Props) {
  return (
    <motion.span
      aria-hidden
      layoutId={props.layoutId}
      className="absolute inset-0 -z-10 rounded-[inherit] bg-card-face shadow-low"
      transition={{ type: 'spring', bounce: 0.18, duration: 0.38 }}
    />
  )
}
