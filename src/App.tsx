import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { BatchView } from './components/BatchView';
import { Editor } from './components/Editor';
import { Gallery } from './components/Gallery';
import { WorkflowSelector } from './components/WorkflowSelector';
import { ModelSelector } from './components/ModelSelector';
import { PageTransition } from './components/ui/PageTransition';
import { RouteLoader } from './components/ui/RouteLoader';
import { ToastContainer } from './components/ui/Toast';
import { useToastStore } from './stores/toastStore';
import type { ToastProps } from './components/ui/Toast';

function AnimatedRoutes() {
  const location = useLocation();
  const toasts = useToastStore((state: { toasts: ToastProps[] }) => state.toasts);

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <PageTransition key={location.pathname}>
          <Routes location={location} key={location.pathname}>
            {/* Public routes */}
            <Route path="/models" element={<ModelSelector />} />
            <Route path="/templates" element={<WorkflowSelector />} />
            <Route path="/" element={<Navigate to="/models" replace />} />
            <Route path="/editor" element={<Editor />} />
            <Route path="/batch" element={<BatchView />} />
            <Route path="/gallery" element={<Gallery />} />

            {/* Catch all - redirect to models */}
            <Route path="*" element={<Navigate to="/models" replace />} />
          </Routes>
        </PageTransition>
      </AnimatePresence>
      <ToastContainer toasts={toasts} />
    </>
  );
}

function AppRoutes() {
  return (
    <>
      <RouteLoader />
      <AnimatedRoutes />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
