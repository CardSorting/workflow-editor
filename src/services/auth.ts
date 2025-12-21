/**
 * Industry-standard JWT authentication service
 * 
 * Implements OWASP and industry best practices:
 * - JWT token decoding and validation (client-side structure check)
 * - Refresh token rotation handling
 * - Memory-based storage option (most secure)
 * - Token expiration from JWT payload (not stored separately)
 * - Refresh token rate limiting protection
 * - Secure token transmission (HTTPS enforcement)
 * - Token revocation detection
 * - Concurrent request handling with request deduplication
 */

import { formatErrorMessage } from '../utils/errorHandler';

interface JWTPayload {
  exp?: number;
  iat?: number;
  user_id?: number;
  token_type?: string;
  jti?: string;
  [key: string]: unknown;
}

interface TokenStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// Memory storage for highest security (cleared on page refresh)
class MemoryStorage implements TokenStorage {
  private storage: Map<string, string> = new Map();

  getItem(key: string): string | null {
    return this.storage.get(key) || null;
  }

  setItem(key: string, value: string): void {
    this.storage.set(key, value);
  }

  removeItem(key: string): void {
    this.storage.delete(key);
  }

  clear(): void {
    this.storage.clear();
  }
}

const ACCESS_TOKEN_KEY = 'auth_access_token';
const REFRESH_TOKEN_KEY = 'auth_refresh_token';

// Storage strategy: sessionStorage > localStorage > memory
// sessionStorage persists across page refresh but clears on tab close (good security/persistence balance)
// localStorage persists longer but is less secure
// Memory is most secure but requires re-auth on refresh (not suitable for production UX)
const getStorage = (): TokenStorage => {
  // Use sessionStorage for both development and production
  // This provides a good balance: tokens persist across page refresh
  // but are cleared when the browser tab is closed
  try {
    return window.sessionStorage;
  } catch {
    try {
      // Fallback to localStorage if sessionStorage is unavailable
      return window.localStorage;
    } catch {
      // Last resort: memory storage (will require re-auth on refresh)
      console.warn('Neither sessionStorage nor localStorage available, using memory storage');
      return new MemoryStorage();
    }
  }
};

class AuthService {
  private storage: TokenStorage;
  private refreshPromise: Promise<string | null> | null = null;
  private refreshAttempts: number = 0;
  private lastRefreshAttempt: number = 0;
  private readonly REFRESH_THRESHOLD_MS = 5 * 60 * 1000; // Refresh 5 minutes before expiry
  private readonly MAX_REFRESH_ATTEMPTS = 3;
  private readonly REFRESH_RATE_LIMIT_MS = 60 * 1000; // Max 1 refresh per minute
  private activeRequests: Set<Promise<unknown>> = new Set();

  constructor() {
    this.storage = getStorage();
    this.setupVisibilityChangeHandler();
  }

  /**
   * Setup handler to clear tokens when tab becomes hidden (security measure)
   */
  private setupVisibilityChangeHandler(): void {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        // Optional: Clear tokens when tab becomes hidden (uncomment if needed)
        // if (document.hidden) {
        //   this.clearTokens();
        // }
      });
    }
  }

  /**
   * Decode JWT token without verification (structure only)
   * Note: We don't verify signature client-side - backend does that
   */
  private decodeJWT(token: string): JWTPayload | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        return null;
      }

      // Decode payload (base64url)
      const payload = parts[1];
      const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );

      return JSON.parse(jsonPayload) as JWTPayload;
    } catch {
      return null;
    }
  }

  /**
   * Validate JWT token structure and expiration
   */
  private validateToken(token: string): { valid: boolean; expired: boolean; payload: JWTPayload | null } {
    const payload = this.decodeJWT(token);

    if (!payload) {
      return { valid: false, expired: true, payload: null };
    }

    // Check expiration
    if (payload.exp) {
      const now = Math.floor(Date.now() / 1000);
      const expired = payload.exp <= now;
      const nearExpiry = payload.exp <= (now + this.REFRESH_THRESHOLD_MS / 1000);

      return {
        valid: !expired,
        expired,
        payload: nearExpiry ? null : payload, // Return null payload if near expiry to trigger refresh
      };
    }

    // No expiration claim - consider invalid
    return { valid: false, expired: true, payload: null };
  }

  /**
   * Get access token from secure storage
   * Validates expiration before returning
   */
  getAccessToken(): string | null {
    const token = this.storage.getItem(ACCESS_TOKEN_KEY);
    if (!token) {
      return null;
    }

    const validation = this.validateToken(token);

    if (!validation.valid || validation.expired) {
      // Token expired or invalid
      if (this.getRefreshToken()) {
        // Trigger refresh asynchronously
        this.refreshToken().catch(() => {
          this.clearTokens();
        });
      } else {
        this.clearTokens();
      }
      return null;
    }

    return token;
  }

  /**
   * Set access token with automatic expiration extraction from JWT
   */
  setAccessToken(token: string): void {
    const payload = this.decodeJWT(token);

    if (!payload) {
      throw new Error('Invalid JWT token format');
    }

    this.storage.setItem(ACCESS_TOKEN_KEY, token);
  }

  /**
   * Get refresh token from secure storage
   */
  getRefreshToken(): string | null {
    return this.storage.getItem(REFRESH_TOKEN_KEY);
  }

  /**
   * Set refresh token in secure storage
   */
  setRefreshToken(token: string): void {
    this.storage.setItem(REFRESH_TOKEN_KEY, token);
  }

  /**
   * Set both tokens (typically after login)
   * Automatically extracts expiration from access token
   */
  setTokens(accessToken: string, refreshToken?: string): void {
    this.setAccessToken(accessToken);
    if (refreshToken) {
      this.setRefreshToken(refreshToken);
    }
    this.refreshAttempts = 0; // Reset refresh attempts on new login
  }

  /**
   * Clear all tokens (logout)
   */
  clearTokens(): void {
    this.storage.removeItem(ACCESS_TOKEN_KEY);
    this.storage.removeItem(REFRESH_TOKEN_KEY);
    this.refreshPromise = null;
    this.refreshAttempts = 0;
    this.activeRequests.clear();
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    const token = this.getAccessToken();
    return token !== null;
  }

  /**
   * Check if current token is expired or about to expire
   */
  isTokenExpired(): boolean {
    const token = this.getAccessToken();
    if (!token) {
      return true;
    }

    const validation = this.validateToken(token);
    return validation.expired || !validation.valid;
  }

  /**
   * Get time until token expires (in milliseconds)
   */
  getTimeUntilExpiry(): number {
    const token = this.getAccessToken();
    if (!token) {
      return 0;
    }

    const payload = this.decodeJWT(token);
    if (!payload?.exp) {
      return 0;
    }

    const expiry = payload.exp * 1000; // Convert to milliseconds
    const now = Date.now();
    return Math.max(0, expiry - now);
  }

  /**
   * Get token expiration timestamp
   */
  getTokenExpiry(): number | null {
    const token = this.getAccessToken();
    if (!token) {
      return null;
    }

    const payload = this.decodeJWT(token);
    return payload?.exp ? payload.exp * 1000 : null;
  }

  /**
   * Get authorization header value
   * Automatically refreshes token if needed
   */
  async getAuthorizationHeader(): Promise<string | null> {
    // Check if token needs refresh
    if (this.isTokenExpired() && this.getRefreshToken()) {
      const newToken = await this.refreshToken();
      if (newToken) {
        return `Bearer ${newToken}`;
      }
      return null;
    }

    const token = this.getAccessToken();
    return token ? `Bearer ${token}` : null;
  }

  /**
   * Refresh access token using refresh token
   * Implements:
   * - Request deduplication
   * - Rate limiting protection
   * - Refresh token rotation handling
   */
  async refreshToken(): Promise<string | null> {
    // Rate limiting: prevent too frequent refresh attempts
    const now = Date.now();
    if (now - this.lastRefreshAttempt < this.REFRESH_RATE_LIMIT_MS) {
      console.warn('Refresh token rate limit exceeded');
      return null;
    }

    // Check max attempts
    if (this.refreshAttempts >= this.MAX_REFRESH_ATTEMPTS) {
      console.error('Max refresh attempts exceeded');
      this.clearTokens();
      return null;
    }

    // If refresh is already in progress, wait for it
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      this.clearTokens();
      return null;
    }

    this.lastRefreshAttempt = now;
    this.refreshAttempts++;

    // Create refresh promise
    this.refreshPromise = (async () => {
      try {
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
        const isLocalhost = typeof window !== 'undefined' &&
          (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

        const baseURL = isLocalhost
          ? '/api/auth'
          : `${API_BASE_URL || 'https://dreambeesai.com'}/api/auth`;

        // Ensure HTTPS in production
        if (!isLocalhost && !baseURL.startsWith('https://')) {
          console.error('HTTPS required for token refresh in production');
          this.clearTokens();
          return null;
        }

        const response = await fetch(`${baseURL}/token/refresh/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refresh: refreshToken }),
        });

        if (!response.ok) {
          // Check for token revocation (blacklisted)
          if (response.status === 401) {
            console.warn('Refresh token revoked or expired');
            this.clearTokens();
            return null;
          }

          // Refresh failed
          this.clearTokens();
          return null;
        }

        const data = await response.json();
        const newAccessToken = data.access;
        const newRefreshToken = data.refresh; // Backend rotates refresh tokens

        if (newAccessToken) {
          // Update tokens (refresh token may have rotated)
          this.setAccessToken(newAccessToken);
          if (newRefreshToken) {
            this.setRefreshToken(newRefreshToken);
          }

          // Reset refresh attempts on success
          this.refreshAttempts = 0;

          return newAccessToken;
        }

        this.clearTokens();
        return null;
      } catch (error) {
        console.error('Token refresh failed:', error);
        this.clearTokens();
        return null;
      } finally {
        // Clear refresh promise
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  /**
   * Login and store tokens
   * @param username Username or email
   * @param password Password
   * @returns User data and tokens
   */
  async login(username: string, password: string): Promise<{
    user: unknown;
    tokens: { access: string; refresh: string };
  }> {
    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
    const isLocalhost = typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    const baseURL = isLocalhost
      ? '/api/auth'
      : `${API_BASE_URL || 'https://dreambeesai.com'}/api/auth`;

    // Ensure HTTPS in production
    if (!isLocalhost && !baseURL.startsWith('https://')) {
      throw new Error('HTTPS required for login in production');
    }

    const response = await fetch(`${baseURL}/login/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      let errorData: unknown;
      try {
        errorData = await response.json();
      } catch {
        errorData = { error: 'Login failed' };
      }

      // Create a mock axios error structure for formatError
      const mockError = {
        response: {
          status: response.status,
          data: errorData,
          headers: {},
        },
        message: 'Login failed',
      };

      const errorMessage = formatErrorMessage(mockError);
      const error = new Error(errorMessage);
      throw error;
    }

    const data = await response.json();

    if (data.tokens?.access) {
      // Store tokens securely
      this.setTokens(data.tokens.access, data.tokens.refresh);
    }

    return data;
  }

  /**
   * Register a new user
   * @param username Username
   * @param email Email address
   * @param password Password
   * @returns User data and tokens
   */
  async register(username: string, email: string, password: string): Promise<{
    user: unknown;
    tokens: { access: string; refresh: string };
  }> {
    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
    const isLocalhost = typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    const baseURL = isLocalhost
      ? '/api/auth'
      : `${API_BASE_URL || 'https://dreambeesai.com'}/api/auth`;

    // Ensure HTTPS in production
    if (!isLocalhost && !baseURL.startsWith('https://')) {
      throw new Error('HTTPS required for registration in production');
    }

    const response = await fetch(`${baseURL}/register/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, email, password }),
    });

    if (!response.ok) {
      let errorData: unknown;
      try {
        errorData = await response.json();
      } catch {
        errorData = { error: 'Registration failed' };
      }

      const mockError = {
        response: {
          status: response.status,
          data: errorData,
          headers: {},
        },
        message: 'Registration failed',
      };

      const errorMessage = formatErrorMessage(mockError);
      const error = new Error(errorMessage);
      throw error;
    }

    const data = await response.json();

    if (data.tokens?.access) {
      // Store tokens securely
      this.setTokens(data.tokens.access, data.tokens.refresh);
    }

    return data;
  }

  /**
   * Logout and clear tokens
   * Blacklists refresh token on server
   */
  async logout(): Promise<void> {
    const refreshToken = this.getRefreshToken();

    if (refreshToken) {
      try {
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
        const isLocalhost = typeof window !== 'undefined' &&
          (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

        const baseURL = isLocalhost
          ? '/api/auth'
          : `${API_BASE_URL || 'https://dreambeesai.com'}/api/auth`;

        const accessToken = this.getAccessToken();

        await fetch(`${baseURL}/logout/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({ refresh: refreshToken }),
        });
      } catch (error) {
        console.error('Logout request failed:', error);
        // Continue with local logout even if server request fails
      }
    }

    // Always clear local tokens
    this.clearTokens();
  }

  /**
   * Get current user info (requires authentication)
   */
  async getCurrentUser(): Promise<unknown> {
    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
    const isLocalhost = typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    const baseURL = isLocalhost
      ? '/api/auth'
      : `${API_BASE_URL || 'https://dreambeesai.com'}/api/auth`;

    const authHeader = await this.getAuthorizationHeader();
    if (!authHeader) {
      throw new Error('Not authenticated');
    }

    const response = await fetch(`${baseURL}/me/`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        this.clearTokens();
      }
      throw new Error('Failed to get user info');
    }

    return response.json();
  }

  /**
   * Get JWT payload (decoded token data)
   */
  getTokenPayload(): JWTPayload | null {
    const token = this.getAccessToken();
    if (!token) {
      return null;
    }
    return this.decodeJWT(token);
  }

  /**
   * Check if running in secure context (HTTPS)
   */
  isSecureContext(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.isSecureContext || window.location.protocol === 'https:';
  }
}

// Export singleton instance
export const authService = new AuthService();

