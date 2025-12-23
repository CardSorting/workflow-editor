import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { PageTransition } from '../ui/PageTransition';
import { RouteLoader } from '../ui/RouteLoader';
import { ToastContainer } from '../ui/Toast';
import { useToastStore } from '../../stores/toastStore';
import type { ToastProps } from '../ui/Toast';

export const RootLayout: React.FC = () => {
    const location = useLocation();
    const toasts = useToastStore((state: { toasts: ToastProps[] }) => state.toasts);

    return (
        <div className="min-h-screen bg-background text-foreground">
            <RouteLoader />

            <AnimatePresence mode="wait" initial={false}>
                <PageTransition key={location.pathname}>
                    <React.Suspense fallback={null}>
                        <Outlet />
                    </React.Suspense>
                </PageTransition>
            </AnimatePresence>

            <ToastContainer toasts={toasts} />
        </div>
    );
};
