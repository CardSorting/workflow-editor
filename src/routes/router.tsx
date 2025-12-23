import { createBrowserRouter, Navigate } from 'react-router-dom';
import React from 'react';
import { RootLayout } from '../components/layout/RootLayout';
import { ROUTES } from './config';

// Lazy load components for better initial bundle size
const ModelSelector = React.lazy(() => import('../components/ModelSelector').then(m => ({ default: m.ModelSelector })));
const WorkflowSelector = React.lazy(() => import('../components/WorkflowSelector').then(m => ({ default: m.WorkflowSelector })));
const Editor = React.lazy(() => import('../components/Editor').then(m => ({ default: m.Editor })));
const BatchView = React.lazy(() => import('../components/BatchView').then(m => ({ default: m.BatchView })));
const Gallery = React.lazy(() => import('../components/Gallery').then(m => ({ default: m.Gallery })));

export const router = createBrowserRouter([
    {
        path: '/',
        element: <RootLayout />,
        children: [
            {
                index: true,
                element: <Navigate to={ROUTES.MODELS} replace />,
            },
            {
                path: ROUTES.MODELS,
                element: <ModelSelector />,
            },
            {
                path: ROUTES.TEMPLATES,
                element: <WorkflowSelector />,
            },
            {
                path: ROUTES.EDITOR,
                element: <Editor />,
            },
            {
                path: ROUTES.BATCH,
                element: <BatchView />,
            },
            {
                path: ROUTES.GALLERY,
                element: <Gallery />,
            },
            {
                path: '*',
                element: <Navigate to={ROUTES.MODELS} replace />,
            },
        ],
    },
]);
