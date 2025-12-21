/**
 * Protected Route Component
 * Redirects to login if user is not authenticated
 */

import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { authService } from '../services/auth';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    // Check authentication status
    const checkAuth = async () => {
      try {
        // Check if we have a valid token (this will trigger refresh if needed)
        const token = authService.getAccessToken();

        if (token) {
          // Token exists, verify it's still valid by checking user
          // This will automatically refresh if token is expired but refresh token is valid
          try {
            await authService.getCurrentUser();
            setIsAuthenticated(true);
          } catch {
            // Token might be invalid or refresh failed
            // Check again if we have a token after potential refresh
            const stillHasToken = authService.isAuthenticated();
            if (stillHasToken) {
              // Token refresh might have succeeded, try one more time
              try {
                await authService.getCurrentUser();
                setIsAuthenticated(true);
              } catch {
                authService.clearTokens();
                setIsAuthenticated(false);
              }
            } else {
              setIsAuthenticated(false);
            }
          }
        } else {
          // No token at all
          setIsAuthenticated(false);
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        // Ensure tokens are cleared on unexpected errors to prevent redirect loops
        authService.clearTokens();
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          <p className="mt-4 text-muted-foreground">Checking authentication...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Redirect to login with return URL
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

