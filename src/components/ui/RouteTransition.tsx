/**
 * RouteTransition - Handles route transitions with AnimatePresence
 * Provides smooth exit animations and loading states
 */

import React, { Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { PageTransition } from './PageTransition';
import { Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

interface RouteTransitionProps {
  children: React.ReactNode;
}

// Loading spinner component
const LoadingSpinner: React.FC = () => {
  return (
    <div className="flex items-center justify-center h-screen w-screen bg-background">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.8 }}
        transition={{ duration: 0.2 }}
        className="flex flex-col items-center gap-3"
      >
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-sm text-muted-foreground">Loading...</p>
      </motion.div>
    </div>
  );
};

export const RouteTransition: React.FC<RouteTransitionProps> = ({ children }) => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <Suspense fallback={<LoadingSpinner />}>
        <PageTransition key={location.pathname}>
          {children}
        </PageTransition>
      </Suspense>
    </AnimatePresence>
  );
};

