/**
 * PageTransition - Smooth page transition wrapper with fade and slide animations
 * Uses world-class UX patterns for seamless route transitions
 * Optimized for performance with GPU acceleration and responsive behavior
 * Respects user's reduced motion preferences
 */

import React, { useMemo } from 'react';
import { motion, type Variants } from 'framer-motion';

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

// Helper to check for reduced motion preference
const getReducedMotion = (): boolean => {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

export const PageTransition: React.FC<PageTransitionProps> = ({ 
  children, 
  className = '' 
}) => {
  const prefersReducedMotion = useMemo(() => getReducedMotion(), []);

  const pageVariants: Variants = useMemo(() => ({
    initial: {
      opacity: prefersReducedMotion ? 1 : 0,
      y: prefersReducedMotion ? 0 : 8,
      scale: prefersReducedMotion ? 1 : 0.98,
    },
    animate: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: prefersReducedMotion ? 0.01 : 0.3,
        ease: [0.25, 0.1, 0.25, 1], // Custom easing for smooth feel (ease-in-out-cubic)
        opacity: { duration: prefersReducedMotion ? 0.01 : 0.25 },
        y: { duration: prefersReducedMotion ? 0.01 : 0.3 },
        scale: { duration: prefersReducedMotion ? 0.01 : 0.3 },
      },
    },
    exit: {
      opacity: prefersReducedMotion ? 1 : 0,
      y: prefersReducedMotion ? 0 : -8,
      scale: prefersReducedMotion ? 1 : 0.98,
      transition: {
        duration: prefersReducedMotion ? 0.01 : 0.2,
        ease: [0.25, 0.1, 0.25, 1],
      },
    },
  }), [prefersReducedMotion]);

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={`${className} h-full`}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        // GPU acceleration for smooth animations
        willChange: 'transform, opacity',
        // Prevent layout shifts (but allow scrolling)
        contain: 'style paint',
        // Optimize rendering
        transform: 'translateZ(0)',
        // Allow scrolling for pages that need it
        overflow: 'visible',
      }}
    >
      {children}
    </motion.div>
  );
};

