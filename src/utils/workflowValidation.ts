/**
 * Workflow validation utilities
 * Provides client-side validation for workflows before submission
 */

import type { VisualWorkflow } from '../types/comfyui';

export interface ValidationIssue {
  type: 'error' | 'warning';
  message: string;
  nodeId?: string;
  edgeId?: string;
  field?: string;
}

export interface WorkflowValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

/**
 * Validate a visual workflow structure
 */
export function validateWorkflow(
  workflow: VisualWorkflow,
  options: {
    requireNodes?: boolean;
    requireEdges?: boolean;
    minNodes?: number;
    maxNodes?: number;
    checkConnections?: boolean;
  } = {}
): WorkflowValidationResult {
  const {
    requireNodes = true,
    requireEdges = false,
    minNodes = 1,
    maxNodes = 1000,
    checkConnections = true,
  } = options;

  const issues: ValidationIssue[] = [];

  // Check workflow structure
  if (!workflow) {
    issues.push({
      type: 'error',
      message: 'Workflow is missing or invalid',
    });
    return createResult(issues);
  }

  if (!Array.isArray(workflow.nodes)) {
    issues.push({
      type: 'error',
      message: 'Workflow nodes must be an array',
    });
    return createResult(issues);
  }

  if (!Array.isArray(workflow.edges)) {
    issues.push({
      type: 'error',
      message: 'Workflow edges must be an array',
    });
    return createResult(issues);
  }

  const nodes = workflow.nodes;
  const edges = workflow.edges;

  // Check node requirements
  if (requireNodes && nodes.length === 0) {
    issues.push({
      type: 'error',
      message: 'Workflow must contain at least one node',
    });
  }

  if (nodes.length < minNodes) {
    issues.push({
      type: 'error',
      message: `Workflow must contain at least ${minNodes} node(s)`,
    });
  }

  if (maxNodes && nodes.length > maxNodes) {
    issues.push({
      type: 'warning',
      message: `Workflow contains ${nodes.length} nodes (maximum recommended: ${maxNodes})`,
    });
  }

  // Validate individual nodes
  const nodeIds = new Set<string>();
  nodes.forEach((node, index) => {
    if (!node.id) {
      issues.push({
        type: 'error',
        message: `Node at index ${index} is missing an ID`,
      });
      return;
    }

    if (nodeIds.has(node.id)) {
      issues.push({
        type: 'error',
        message: `Duplicate node ID: ${node.id}`,
        nodeId: node.id,
      });
    }
    nodeIds.add(node.id);

    if (!node.data || !node.data.classType) {
      issues.push({
        type: 'error',
        message: `Node ${node.id} is missing classType`,
        nodeId: node.id,
      });
    }

    if (!node.position || typeof node.position.x !== 'number' || typeof node.position.y !== 'number') {
      issues.push({
        type: 'warning',
        message: `Node ${node.id} has invalid position`,
        nodeId: node.id,
      });
    }
  });

  // Validate edges
  if (requireEdges && edges.length === 0) {
    issues.push({
      type: 'error',
      message: 'Workflow must contain at least one edge',
    });
  }

  const edgeIds = new Set<string>();
  edges.forEach((edge, index) => {
    if (!edge.id) {
      issues.push({
        type: 'error',
        message: `Edge at index ${index} is missing an ID`,
      });
      return;
    }

    if (edgeIds.has(edge.id)) {
      issues.push({
        type: 'error',
        message: `Duplicate edge ID: ${edge.id}`,
        edgeId: edge.id,
      });
    }
    edgeIds.add(edge.id);

    if (!edge.source || !edge.target) {
      issues.push({
        type: 'error',
        message: `Edge ${edge.id} is missing source or target`,
        edgeId: edge.id,
      });
      return;
    }

    if (!nodeIds.has(edge.source)) {
      issues.push({
        type: 'error',
        message: `Edge ${edge.id} references non-existent source node: ${edge.source}`,
        edgeId: edge.id,
      });
    }

    if (!nodeIds.has(edge.target)) {
      issues.push({
        type: 'error',
        message: `Edge ${edge.id} references non-existent target node: ${edge.target}`,
        edgeId: edge.id,
      });
    }

    if (!edge.targetHandle) {
      issues.push({
        type: 'error',
        message: `Edge ${edge.id} is missing targetHandle`,
        edgeId: edge.id,
      });
    }

    // Check for self-loops (nodes connecting to themselves)
    if (edge.source === edge.target) {
      issues.push({
        type: 'warning',
        message: `Edge ${edge.id} connects node ${edge.source} to itself`,
        edgeId: edge.id,
      });
    }
  });

  // Check for disconnected nodes
  if (checkConnections && nodes.length > 0) {
    const connectedNodes = new Set<string>();
    edges.forEach((edge) => {
      connectedNodes.add(edge.source);
      connectedNodes.add(edge.target);
    });

    nodes.forEach((node) => {
      if (!connectedNodes.has(node.id) && nodes.length > 1) {
        issues.push({
          type: 'warning',
          message: `Node ${node.id} (${node.data?.classType || 'unknown'}) is not connected to any other nodes`,
          nodeId: node.id,
        });
      }
    });
  }

  return createResult(issues);
}

/**
 * Validate preset form data
 */
export interface PresetFormData {
  name: string;
  description: string;
  tags?: string;
  difficulty?: string;
}

export interface PresetValidationResult {
  valid: boolean;
  errors: Record<string, string[]>;
  warnings: string[];
}

export function validatePresetForm(
  data: PresetFormData,
  workflow?: VisualWorkflow
): PresetValidationResult {
  const errors: Record<string, string[]> = {};
  const warnings: string[] = [];

  // Validate name
  if (!data.name || !data.name.trim()) {
    errors.name = ['Preset name is required'];
  } else {
    const trimmedName = data.name.trim();
    if (trimmedName.length < 3) {
      errors.name = ['Preset name must be at least 3 characters long'];
    } else if (trimmedName.length > 200) {
      errors.name = ['Preset name must be less than 200 characters'];
    } else if (!/^[a-zA-Z0-9\s\-_]+$/.test(trimmedName)) {
      errors.name = ['Preset name can only contain letters, numbers, spaces, hyphens, and underscores'];
    }
  }

  // Validate description
  if (!data.description || !data.description.trim()) {
    errors.description = ['Description is required'];
  } else {
    const trimmedDesc = data.description.trim();
    if (trimmedDesc.length < 10) {
      errors.description = ['Description must be at least 10 characters long'];
    } else if (trimmedDesc.length > 2000) {
      errors.description = ['Description must be less than 2000 characters'];
    }
  }

  // Validate tags
  if (data.tags) {
    const tagArray = data.tags
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    if (tagArray.length > 20) {
      errors.tags = ['Maximum 20 tags allowed'];
    }

    tagArray.forEach((tag, index) => {
      if (tag.length > 50) {
        errors.tags = errors.tags || [];
        errors.tags.push(`Tag ${index + 1} is too long (maximum 50 characters)`);
      }
      if (!/^[a-zA-Z0-9\s\-_]+$/.test(tag)) {
        errors.tags = errors.tags || [];
        errors.tags.push(`Tag "${tag}" contains invalid characters`);
      }
    });
  }

  // Validate workflow if provided
  if (workflow) {
    const workflowValidation = validateWorkflow(workflow, {
      requireNodes: true,
      minNodes: 1,
      maxNodes: 1000,
      checkConnections: true,
    });

    if (!workflowValidation.valid) {
      const workflowErrors = workflowValidation.errors.map((e) => e.message);
      if (workflowErrors.length > 0) {
        errors.workflow = workflowErrors;
      }
    }

    workflowValidation.warnings.forEach((w) => {
      warnings.push(w.message);
    });
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}

/**
 * Helper to create validation result
 */
function createResult(issues: ValidationIssue[]): WorkflowValidationResult {
  const errors = issues.filter((i) => i.type === 'error');
  const warnings = issues.filter((i) => i.type === 'warning');

  return {
    valid: errors.length === 0,
    issues,
    errors,
    warnings,
  };
}

