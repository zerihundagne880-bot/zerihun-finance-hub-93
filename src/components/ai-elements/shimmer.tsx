"use client";

import { motion } from "motion/react";
import { memo } from "react";

import { cn } from "@/lib/utils";

export interface TextShimmerProps {
  children: string;
  className?: string;
  duration?: number;
  spread?: number;
}

/** Muted text with a highlight that sweeps across it, shown while an answer is on its way. */
function ShimmerComponent({ children, className, duration = 2, spread = 2 }: TextShimmerProps) {
  const width = children.length * spread;
  return (
    <motion.p
      animate={{ backgroundPosition: "0% center" }}
      className={cn(
        "relative inline-block bg-[length:250%_100%,auto] bg-clip-text text-transparent [background-repeat:no-repeat,padding-box]",
        className,
      )}
      initial={{ backgroundPosition: "100% center" }}
      style={{
        backgroundImage: `linear-gradient(90deg, #0000 calc(50% - ${width}px), var(--color-background), #0000 calc(50% + ${width}px)), linear-gradient(var(--color-muted-foreground), var(--color-muted-foreground))`,
      }}
      transition={{ duration, ease: "linear", repeat: Number.POSITIVE_INFINITY }}
    >
      {children}
    </motion.p>
  );
}

export const Shimmer = memo(ShimmerComponent);
