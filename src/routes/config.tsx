/**
 * Route constants to prevent magic strings
 */
export const ROUTES = {
    HOME: '/',
    MODELS: '/models',
    TEMPLATES: '/templates',
    EDITOR: '/editor',
    BATCH: '/batch',
    GALLERY: '/gallery',
} as const;

export type AppRoute = typeof ROUTES[keyof typeof ROUTES];
