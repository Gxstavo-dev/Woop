import { useEffect } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";

interface CountUpProps {
  value: number;
  className?: string;
  duration?: number;
}

/** Número que cuenta hacia arriba con una curva exponencial. */
export default function CountUp({ value, className, duration = 0.9 }: CountUpProps) {
  const raw = useMotionValue(0);
  const text = useTransform(raw, (v) => Math.round(v).toLocaleString());

  useEffect(() => {
    const controls = animate(raw, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
    });
    return () => controls.stop();
  }, [raw, value, duration]);

  return <motion.span className={className}>{text}</motion.span>;
}
