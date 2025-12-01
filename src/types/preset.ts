/**
 * Type definitions for workflow presets
 */

import type { VisualWorkflow } from './comfyui';

export interface PresetCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  preset_count: number;
}

export interface PresetListItem {
  id: string;
  name: string;
  description: string;
  category_name: string;
  tags: string[];
  difficulty: string;
  node_count: number;
  version: string;
  author_username: string | null;
  is_featured: boolean;
  average_rating: number;
  rating_count: number;
  usage_count: number;
  created_at: string;
  updated_at?: string;
}

export interface PresetDetail {
  id: string;
  name: string;
  description: string;
  category_name: string;
  tags: string[];
  workflow_json: VisualWorkflow;
  variables: Record<string, unknown>;
  difficulty: string;
  node_count: number;
  version: string;
  author_username: string | null;
  is_system: boolean;
  is_public: boolean;
  is_featured: boolean;
  usage_count: number;
  average_rating: number;
  rating_count: number;
  user_rating: {
    rating: number;
    review: string;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface PresetCreateData {
  name: string;
  description: string;
  category?: number;
  tags?: string[];
  workflow_json: VisualWorkflow;
  variables?: Record<string, unknown>;
  difficulty?: string;
  is_public?: boolean;
}

export interface PresetUpdateData {
  name?: string;
  description?: string;
  category?: number;
  tags?: string[];
  workflow_json?: VisualWorkflow;
  variables?: Record<string, unknown>;
  difficulty?: string;
  is_public?: boolean;
  change_notes?: string;
}

export interface PresetRating {
  id: number;
  user_username: string;
  rating: number;
  review: string;
  created_at: string;
  updated_at?: string;
}

export interface PresetVersion {
  id: number;
  version: string;
  workflow_json: VisualWorkflow;
  variables: Record<string, unknown>;
  change_notes: string;
  author_username: string | null;
  created_at: string;
}

export interface PresetListParams {
  category?: string;
  difficulty?: string;
  search?: string;
  featured?: boolean;
  author?: string;
  sort?: 'rating' | 'usage' | 'recent';
}

