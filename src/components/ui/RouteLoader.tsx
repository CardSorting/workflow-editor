/**
 * RouteLoader - Provides a loading indicator during route navigation
 * Shows a subtle progress indicator for better perceived performance
 * Responsive and accessible with reduced motion support
 */

import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

// Helper to check for reduced motion preference
const getReducedMotion = (): boolean => {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

export const RouteLoader: React.FC = () => {
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const prefersReducedMotion = getReducedMotion();

  useEffect(() => {
    setIsLoading(true);
    setProgress(0);

    // Animate progress bar smoothly
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90; // Hold at 90% until route loads
        }
        return prev + 10;
      });
    }, 30);

    // Complete the progress when route change is done
    const timer = setTimeout(() => {
      setProgress(100);
      setTimeout(() => {
        setIsLoading(false);
        setProgress(0);
      }, prefersReducedMotion ? 10 : 200);
    }, prefersReducedMotion ? 10 : 150); // Minimum transition time

    return () => {
      clearTimeout(timer);
      clearInterval(progressInterval);
    };
  }, [location.pathname, prefersReducedMotion]);

  if (prefersReducedMotion) {
    return null; // Don't show loader for reduced motion users
  }

  return (
    <AnimatePresence>
      {isLoading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed top-0 left-0 right-0 z-50 pointer-events-none"
          style={{
            height: '2px',
            overflow: 'hidden',
          }}
          aria-hidden="true"
        >
          <motion.div
            className="h-full bg-primary"
            initial={{ scaleX: 0, transformOrigin: 'left' }}
            animate={{ scaleX: progress / 100 }}
            exit={{ 
              scaleX: 1, 
              transformOrigin: 'right',
              transition: { duration: 0.2 }
            }}
            transition={{
              duration: 0.3,
              ease: [0.25, 0.1, 0.25, 1],
            }}
            style={{
              width: '100%',
              boxShadow: '0 0 10px hsl(var(--primary) / 0.5)',
              willChange: 'transform',
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

