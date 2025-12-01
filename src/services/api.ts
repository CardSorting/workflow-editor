/**
 * API client for communicating with Django backend
 */

import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import type {
  NodeTypeDefinitions,
  ComfyUIWorkflow,
  ValidationResult,
  ExecutionResult,
  VisualWorkflow,
} from '../types/comfyui';
import type {
  PresetCategory,
  PresetListItem,
  PresetDetail,
  PresetCreateData,
  PresetUpdateData,
  PresetRating,
  PresetVersion,
  PresetListParams,
} from '../types/preset';
import { authService } from './auth';
import { formatError } from '../utils/errorHandler';

// Configure base URL based on environment
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const isLocalhost = typeof window !== 'undefined' && 
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

// Use proxy for localhost, otherwise use provided URL or default to production
const baseURL = isLocalhost 
  ? '/api/workflows'  // Use Vite proxy for local development
  : `${API_BASE_URL || 'https://aidreambees-backend.fly.dev'}/api/workflows`;

// Log API configuration for debugging (only in development or if API_BASE_URL is missing)
if (!isLocalhost && (!API_BASE_URL || API_BASE_URL === 'undefined')) {
  console.warn('VITE_API_BASE_URL not set, using fallback:', baseURL);
} else if (!isLocalhost) {
  console.log('API Base URL:', baseURL);
}

class APIClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL,
      headers: {
        'Content-Type': 'application/json',
      },
      // Only use credentials for localhost (session-based auth)
      // Production uses JWT which doesn't need credentials
      withCredentials: isLocalhost,
    });

    // Add request interceptor for authentication and CSRF token
    this.client.interceptors.request.use(async (config) => {
      // Add JWT token to all requests if available (with automatic refresh)
      const authHeader = await authService.getAuthorizationHeader();
      if (authHeader) {
        config.headers['Authorization'] = authHeader;
      }

      // Add CSRF token for localhost (session-based auth fallback)
      if (isLocalhost) {
        const csrfToken = this.getCSRFToken();
        if (csrfToken) {
          config.headers['X-CSRFToken'] = csrfToken;
        }
      }
      return config;
    });

    // Add response interceptor for error handling and token refresh
    this.client.interceptors.response.use(
      (response) => response,
      async (error: unknown) => {
        if (axios.isAxiosError(error)) {
          const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

          // Handle authentication errors with automatic token refresh
          if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
            originalRequest._retry = true;

            // Try to refresh token
            const newToken = await authService.refreshToken();
            
            if (newToken && originalRequest.headers) {
              // Retry original request with new token
              originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
              return this.client(originalRequest);
            } else {
              // Refresh failed, clear tokens
              authService.clearTokens();
              const formattedError = formatError(error);
              const authError = new Error(formattedError.message || 'Authentication failed. Please log in again.');
              (authError as Error & { formattedError: typeof formattedError }).formattedError = formattedError;
              throw authError;
            }
          }

          // Format error with comprehensive message extraction
          const formattedError = formatError(error);
          
          // Create enhanced error with formatted message and metadata
          const enhancedError = new Error(formattedError.message);
          (enhancedError as Error & {
            formattedError: typeof formattedError;
            status?: number;
            response?: unknown;
          }).formattedError = formattedError;
          
          if (error.response) {
            (enhancedError as Error & { status?: number }).status = error.response.status;
            (enhancedError as Error & { response?: unknown }).response = error.response;
          }

          // Log detailed error for debugging
          console.error('API Error:', {
            message: formattedError.message,
            status: formattedError.status,
            fieldErrors: formattedError.fieldErrors,
            retryable: formattedError.retryable,
            rateLimitInfo: formattedError.rateLimitInfo,
            originalError: error.response?.data || error.message,
          });

          throw enhancedError;
        } else {
          // Non-axios error
          const formattedError = formatError(error);
          const enhancedError = new Error(formattedError.message);
          (enhancedError as Error & { formattedError: typeof formattedError }).formattedError = formattedError;
          console.error('API Error:', formattedError);
          throw enhancedError;
        }
      }
    );
  }

  /**
   * Get CSRF token from cookies
   */
  private getCSRFToken(): string | null {
    const match = document.cookie.match(/csrftoken=([^;]+)/);
    return match ? match[1] : null;
  }

  /**
   * Fetch available node types from ComfyUI
   */
  async getNodeTypes(): Promise<NodeTypeDefinitions> {
    const response = await this.client.get<NodeTypeDefinitions>('/node-types/');
    return response.data;
  }

  /**
   * Validate a ComfyUI workflow
   */
  async validateWorkflow(workflow: ComfyUIWorkflow): Promise<ValidationResult> {
    const response = await this.client.post<ValidationResult>('/validate/', {
      workflow,
    });
    return response.data;
  }

  /**
   * Convert visual format to ComfyUI format
   */
  async convertVisualToComfy(
    visualWorkflow: VisualWorkflow
  ): Promise<{ workflow: ComfyUIWorkflow }> {
    const response = await this.client.post<{ workflow: ComfyUIWorkflow }>(
      '/convert/visual-to-comfy/',
      {
        workflow: visualWorkflow,
      }
    );
    return response.data;
  }

  /**
   * Execute a workflow
   * Returns either the execution result (if waitForCompletion=true) or a task_id (if waitForCompletion=false)
   */
  async executeWorkflow(
    visualWorkflow: VisualWorkflow,
    waitForCompletion = true,
    uploadToB2 = true
  ): Promise<ExecutionResult | { task_id: string; status: string; message: string }> {
    const response = await this.client.post<ExecutionResult | { task_id: string; status: string; message: string }>(
      '/execute-visual/',
      {
        workflow: visualWorkflow,
        wait_for_completion: waitForCompletion,
        upload_to_b2: uploadToB2,
      }
    );
    return response.data;
  }

  /**
   * Get the status of a workflow execution task
   */
  async getTaskStatus(taskId: string): Promise<{
    status: 'queued' | 'processing' | 'completed' | 'failed';
    task_id: string;
    result?: ExecutionResult;
    images?: Array<{
      url: string;
      size?: number;
      filename?: string;
      b2_key?: string;
      node_id?: string;
    }>;
    error?: string;
    message?: string;
  }> {
    const response = await this.client.get(`/task-status/${taskId}/`);
    return response.data;
  }

  /**
   * Poll for task status until completion or failure
   * @param taskId The task ID to poll
   * @param interval Polling interval in milliseconds (default: 2000)
   * @param maxAttempts Maximum number of polling attempts (default: 300 = 10 minutes)
   * @param onProgress Optional callback for progress updates
   */
  async pollTaskStatus(
    taskId: string,
    interval = 2000,
    maxAttempts = 300,
    onProgress?: (status: { status: string; message?: string; error?: string }) => void
  ): Promise<ExecutionResult> {
    let attempts = 0;
    let lastError: unknown = null;

    while (attempts < maxAttempts) {
      try {
        const status = await this.getTaskStatus(taskId);

        if (onProgress) {
          onProgress(status);
        }

        if (status.status === 'completed') {
          if (status.result) {
            return status.result;
          }
          // If result is not in status, construct it from available data
          return {
            prompt_id: taskId,
            execution: {
              status: 'completed',
              outputs: {},
              execution_time: 0,
            },
          };
        }

        if (status.status === 'failed') {
          // Create a structured error with the status error message
          const errorMessage = status.error || status.message || 'Workflow execution failed';
          const error = new Error(errorMessage);
          (error as Error & { 
            status: string;
            taskId: string;
            formattedError?: ReturnType<typeof formatError>;
          }).status = status.status;
          (error as Error & { taskId: string }).taskId = taskId;
          
          // Format error for better message
          const formattedError = formatError(error);
          (error as Error & { formattedError: typeof formattedError }).formattedError = formattedError;
          
          throw error;
        }

        // Wait before next poll
        await new Promise((resolve) => setTimeout(resolve, interval));
        attempts++;
      } catch (error) {
        // If it's a failure status error, re-throw it
        if (error instanceof Error && 'status' in error && (error as { status: string }).status === 'failed') {
          throw error;
        }
        
        // For other errors (network, etc.), log and retry
        lastError = error;
        console.warn(`Poll attempt ${attempts + 1}/${maxAttempts} failed:`, error);
        
        // If we're near the max attempts, throw the error
        if (attempts >= maxAttempts - 1) {
          const formattedError = formatError(error);
          const timeoutError = new Error(
            formattedError.message || 'Task polling timeout - workflow execution took too long'
          );
          (timeoutError as Error & { 
            taskId: string;
            lastError: unknown;
            formattedError: typeof formattedError;
          }).taskId = taskId;
          (timeoutError as Error & { lastError: unknown }).lastError = lastError;
          (timeoutError as Error & { formattedError: typeof formattedError }).formattedError = formattedError;
          throw timeoutError;
        }
        
        // Wait before retrying
        await new Promise((resolve) => setTimeout(resolve, interval));
        attempts++;
      }
    }

    // Final timeout error
    const formattedError = lastError ? formatError(lastError) : formatError(new Error('Polling timeout'));
    const timeoutError = new Error(
      formattedError.message || 'Task polling timeout - workflow execution took too long'
    );
    (timeoutError as Error & { 
      taskId: string;
      lastError: unknown;
      formattedError: typeof formattedError;
    }).taskId = taskId;
    (timeoutError as Error & { lastError: unknown }).lastError = lastError;
    (timeoutError as Error & { formattedError: typeof formattedError }).formattedError = formattedError;
    throw timeoutError;
  }

  /**
   * List preset categories
   */
  async listPresetCategories(): Promise<PresetCategory[]> {
    const response = await this.client.get<PresetCategory[]>('/preset-categories/');
    return response.data;
  }

  /**
   * List available preset workflows with filtering
   */
  async listPresets(params?: PresetListParams): Promise<PresetListItem[]> {
    const response = await this.client.get<{ presets: PresetListItem[] }>('/presets/', { params });
    return response.data.presets;
  }

  /**
   * Get a specific preset workflow
   */
  async getPreset(presetId: string): Promise<PresetDetail> {
    const response = await this.client.get<PresetDetail>(`/presets/${presetId}/`);
    return response.data;
  }

  /**
   * Create a new preset workflow
   */
  async createPreset(data: PresetCreateData): Promise<PresetDetail> {
    const response = await this.client.post<PresetDetail>('/presets/create/', data);
    return response.data;
  }

  /**
   * Update an existing preset
   */
  async updatePreset(presetId: string, data: PresetUpdateData): Promise<PresetDetail> {
    const response = await this.client.patch<PresetDetail>(`/presets/${presetId}/update/`, data);
    return response.data;
  }

  /**
   * Delete a preset
   */
  async deletePreset(presetId: string): Promise<void> {
    await this.client.delete(`/presets/${presetId}/delete/`);
  }

  /**
   * Rate a preset
   */
  async ratePreset(presetId: string, rating: number, review?: string): Promise<PresetRating> {
    const response = await this.client.post<PresetRating>(`/presets/${presetId}/rate/`, {
      rating,
      review: review || '',
    });
    return response.data;
  }

  /**
   * Get ratings for a preset
   */
  async getPresetRatings(presetId: string): Promise<PresetRating[]> {
    const response = await this.client.get<{ ratings: PresetRating[] }>(`/presets/${presetId}/ratings/`);
    return response.data.ratings;
  }

  /**
   * Get version history for a preset
   */
  async getPresetVersions(presetId: string): Promise<PresetVersion[]> {
    const response = await this.client.get<{ versions: PresetVersion[] }>(`/presets/${presetId}/versions/`);
    return response.data.versions;
  }

  /**
   * Get list of available checkpoint files
   */
  async getCheckpoints(): Promise<string[]> {
    const response = await this.client.get<{ checkpoints: string[] }>('/checkpoints/');
    return response.data.checkpoints;
  }

  /**
   * Generate a preview thumbnail for a checkpoint
   */
  async generateCheckpointPreview(checkpointName: string): Promise<{ success: boolean; thumbnail_url?: string; error?: string; cached?: boolean }> {
    const response = await this.client.post<{ success: boolean; thumbnail_url?: string; error?: string; cached?: boolean }>(
      '/checkpoints/preview/',
      { checkpoint_name: checkpointName }
    );
    return response.data;
  }

  /**
   * Get thumbnail URLs for multiple checkpoints
   */
  async getCheckpointThumbnails(checkpointNames: string[]): Promise<Record<string, string>> {
    const checkpointsParam = checkpointNames.join(',');
    const response = await this.client.get<{ thumbnails: Record<string, string> }>(
      '/checkpoints/thumbnails/',
      { params: { checkpoints: checkpointsParam } }
    );
    return response.data.thumbnails;
  }

  /**
   * Save gallery image to backend as Generation
   * Creates a Generation record for an already-completed image
   */
  async saveGalleryImage(data: {
    image_url: string;
    image_filename?: string;
    file_size?: number;
    positive_prompt?: string;
    negative_prompt?: string;
    steps?: number;
    cfg_scale?: number;
    seed?: number;
    width?: number;
    height?: number;
    sampler?: string;
    scheduler?: string;
    model?: string;
    prompt_id?: string;
    generation_time?: number;
    workflow_name?: string;
    node_id?: string;
    node_label?: string;
  }): Promise<{ id: string; image_url: string }> {
    // Use generations API endpoint (different base path)
    const generationsBaseURL = isLocalhost 
      ? '/api/generations'  // Use Vite proxy for local development
      : `${API_BASE_URL || 'https://aidreambees-backend.fly.dev'}/api/generations`;
    
    // Create a separate axios instance for generations API
    const authHeader = await authService.getAuthorizationHeader();
    const generationsClient = axios.create({
      baseURL: generationsBaseURL,
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader ? { 'Authorization': authHeader } : {}),
      },
      withCredentials: isLocalhost,
    });

    // Use the dedicated gallery save endpoint for completed images
    const response = await generationsClient.post<{ id: string; image_url: string }>(
      '/gallery/save/',
      {
        positive_prompt: data.positive_prompt || '',
        negative_prompt: data.negative_prompt || '',
        steps: data.steps || 28,
        cfg_scale: data.cfg_scale || 6.0,
        seed: data.seed,
        width: data.width || 1024,
        height: data.height || 1024,
        sampler: data.sampler || 'euler_ancestral',
        scheduler: data.scheduler || 'normal',
        image_url: data.image_url, // Include image_url to indicate pre-completed
        image_filename: data.image_filename,
        file_size: data.file_size,
        prompt_id: data.prompt_id || `gallery-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
        generation_time: data.generation_time,
      }
    );
    return response.data;
  }

  /**
   * Save multiple gallery images in batch
   */
  async saveGalleryImagesBatch(images: Array<{
    image_url: string;
    image_filename?: string;
    file_size?: number;
    positive_prompt?: string;
    negative_prompt?: string;
    steps?: number;
    cfg_scale?: number;
    seed?: number;
    width?: number;
    height?: number;
    sampler?: string;
    scheduler?: string;
    model?: string;
    prompt_id?: string;
    generation_time?: number;
    workflow_name?: string;
    node_id?: string;
    node_label?: string;
  }>): Promise<Array<{ id: string; image_url: string; success: boolean; error?: string }>> {
    const generationsBaseURL = isLocalhost 
      ? '/api/generations'  // Use Vite proxy for local development
      : `${API_BASE_URL || 'https://aidreambees-backend.fly.dev'}/api/generations`;
    
    const authHeader = await authService.getAuthorizationHeader();
    const generationsClient = axios.create({
      baseURL: generationsBaseURL,
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader ? { 'Authorization': authHeader } : {}),
      },
      withCredentials: isLocalhost,
    });

    const response = await generationsClient.post<Array<{ id: string; image_url: string; success: boolean; error?: string }>>(
      '/gallery/save/batch/',
      { images }
    );
    return response.data;
  }

  /**
   * Get user's gallery images from backend
   */
  async getGalleryImages(): Promise<Array<{
    id: string;
    image_url: string;
    image_filename?: string;
    file_size?: number;
    positive_prompt?: string;
    negative_prompt?: string;
    steps?: number;
    cfg_scale?: number;
    seed?: number;
    width?: number;
    height?: number;
    sampler?: string;
    scheduler?: string;
    model?: string;
    generation_time?: number;
    created_at: string;
  }>> {
    const generationsBaseURL = isLocalhost 
      ? '/api/generations'  // Use Vite proxy for local development
      : `${API_BASE_URL || 'https://aidreambees-backend.fly.dev'}/api/generations`;
    
    const authHeader = await authService.getAuthorizationHeader();
    const generationsClient = axios.create({
      baseURL: generationsBaseURL,
      headers: {
        ...(authHeader ? { 'Authorization': authHeader } : {}),
      },
      withCredentials: isLocalhost,
    });

    const response = await generationsClient.get<Array<{
      id: string;
      image_url: string;
      image_filename?: string;
      file_size?: number;
      positive_prompt?: string;
      negative_prompt?: string;
      steps?: number;
      cfg_scale?: number;
      seed?: number;
      width?: number;
      height?: number;
      sampler?: string;
      scheduler?: string;
      model?: string;
      generation_time?: number;
      created_at: string;
    }>>('/gallery/');
    return response.data;
  }
}

// Export singleton instance
export const apiClient = new APIClient();

