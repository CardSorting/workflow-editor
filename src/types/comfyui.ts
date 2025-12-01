/**
 * TypeScript types for ComfyUI workflow system
 */

// Input type can be a string, array of options, or config object
export type InputType = string | string[] | [string[]] | { default?: number | string; min?: number; max?: number; step?: number };

export interface NodeTypeInfo {
  input: {
    required?: Record<string, InputType>;
    optional?: Record<string, InputType>;
  };
  output?: string[];
  output_name?: string[];
  category?: string;
  display_name?: string;
  description?: string;
}

export interface ComfyNodeData extends Record<string, unknown> {
  classType: string;
  label: string;
  inputs: Record<string, string | number>;
  nodeInfo: NodeTypeInfo;
  imageUrl?: string;
  imageUrls?: string[];
}

export type NodeTypeDefinitions = Record<string, NodeTypeInfo>;

export interface ComfyUIWorkflow {
  [nodeId: string]: {
    class_type: string;
    inputs: Record<string, string | number | string[] | number[] | boolean>;
    _meta?: {
      title?: string;
    };
  };
}

export interface ValidationResult {
  valid: boolean;
  errors?: string[];
  warnings?: string[];
}

export interface ExecutionResult {
  prompt_id?: string;
  task_id?: string;
  status?: 'queued' | 'processing' | 'completed' | 'failed';
  execution?: {
    status: 'completed' | 'failed' | 'pending';
    outputs?: Record<string, unknown>;
    execution_time?: number;
    b2_uploads?: Record<string, {
      type: string;
      uploads: Array<{
        url: string;
        size?: number;
        filename?: string;
        b2_key?: string;
      }>;
    }>;
  };
  images?: Array<{
    url: string;
    size?: number;
    filename?: string;
    b2_key?: string;
    node_id?: string;
  }>;
  result?: ExecutionResult;
  error?: string;
  message?: string;
}

export interface VisualNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: {
    classType: string;
    inputs: Record<string, string | number>;
    label?: string;
  };
}

export interface VisualEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle: string;
  targetHandle: string;
}

export interface VisualWorkflow {
  nodes: VisualNode[];
  edges: VisualEdge[];
}

