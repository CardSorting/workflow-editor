import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Editor } from './components/Editor';
import { Gallery } from './components/Gallery';
import { WorkflowSelector } from './components/WorkflowSelector';
import { ModelSelector } from './components/ModelSelector';
import { Login } from './components/Login';
import { Register } from './components/Register';
import { ProtectedRoute } from './components/ProtectedRoute';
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
            {/* Public route */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Protected routes */}
            <Route
              path="/models"
              element={
                <ProtectedRoute>
                  <ModelSelector />
                </ProtectedRoute>
              }
            />
            <Route
              path="/templates"
              element={
                <ProtectedRoute>
                  <WorkflowSelector />
                </ProtectedRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Navigate to="/models" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/editor"
              element={
                <ProtectedRoute>
                  <Editor />
                </ProtectedRoute>
              }
            />
            <Route
              path="/gallery"
              element={
                <ProtectedRoute>
                  <Gallery />
                </ProtectedRoute>
              }
            />

            {/* Catch all - redirect to login if not authenticated */}
            <Route path="*" element={<Navigate to="/login" replace />} />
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
