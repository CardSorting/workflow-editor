/**
 * Image Parameter Extraction Utility
 * 
 * Industry-standard utility for extracting and documenting generation parameters
 * from ComfyUI workflow nodes. Follows best practices for metadata extraction
 * and parameter normalization.
 */

import type { ComfyNodeData } from '../types/comfyui';

/**
 * Standardized image generation parameters
 * Based on industry-standard formats (A1111, ComfyUI, etc.)
 */
export interface ImageGenerationParameters {
  // Core generation parameters
  prompt?: string;
  negativePrompt?: string;
  steps?: number;
  cfgScale?: number;
  sampler?: string;
  scheduler?: string;
  seed?: number;
  width?: number;
  height?: number;
  
  // Model information
  model?: string;
  vae?: string;
  clip?: string;
  
  // Advanced parameters
  denoise?: number;
  strength?: number;
  guidance?: number;
  eta?: number;
  
  // Node-specific metadata
  nodeType?: string;
  nodeId?: string;
  nodeLabel?: string;
  
  // Workflow metadata
  workflowName?: string;
  
  // Raw node inputs for complete parameter capture
  rawParameters?: Record<string, unknown>;
}

/**
 * Parameter extraction configuration
 * Maps common parameter names across different node types
 */
const PARAMETER_MAPPINGS: Record<string, string[]> = {
  prompt: ['text', 'prompt', 'positive', 'positive_text'],
  negativePrompt: ['negative', 'negative_text', 'negative_prompt'],
  steps: ['steps', 'num_steps'],
  cfgScale: ['cfg', 'cfg_scale', 'guidance_scale'],
  sampler: ['sampler_name', 'sampler', 'sampling_method'],
  scheduler: ['scheduler', 'scheduler_name'],
  seed: ['seed', 'noise_seed'],
  width: ['width', 'w'],
  height: ['height', 'h'],
  model: ['model', 'model_name', 'ckpt_name'],
  vae: ['vae', 'vae_name'],
  clip: ['clip', 'clip_name'],
  denoise: ['denoise', 'denoising_strength'],
  strength: ['strength', 'image_strength'],
  guidance: ['guidance', 'guidance_scale'],
  eta: ['eta'],
};

/**
 * Node types that typically contain generation parameters
 */
const GENERATION_NODE_TYPES = [
  'KSampler',
  'KSamplerAdvanced',
  'KSamplerSimple',
  'KSamplerBasic',
  'KSamplerSelect',
  'SamplerCustomAdvanced',
  'SamplerDPMPP_2M_SDE',
  'SamplerDPMPP_2S_Ancestral',
  'SamplerDPMPP_3M_SDE',
  'SamplerDPMPP_3S_Ancestral',
  'SamplerDPMPP_SDE',
  'SamplerEuler',
  'SamplerEulerAncestral',
  'SamplerHeun',
  'SamplerLMS',
  'SamplerNormal',
  'SamplerUniPC',
  'CLIPTextEncode',
  'CLIPTextEncodeSDXL',
];

/**
 * Extracts generation parameters from a node's inputs
 * 
 * @param node - The node containing generation parameters
 * @param allNodes - All nodes in the workflow (for resolving references)
 * @returns Extracted generation parameters
 */
export function extractImageParameters(
  node: { id: string; data: ComfyNodeData },
  _allNodes: Array<{ id: string; data: ComfyNodeData }> = []
): ImageGenerationParameters {
  const { inputs, classType, label } = node.data;
  const parameters: ImageGenerationParameters = {
    nodeType: classType,
    nodeId: node.id,
    nodeLabel: label || classType,
    rawParameters: { ...inputs },
  };

  // Extract standard parameters using mappings
  Object.entries(PARAMETER_MAPPINGS).forEach(([paramKey, possibleKeys]) => {
    for (const key of possibleKeys) {
      const value = inputs?.[key];
      if (value !== undefined && value !== null && value !== '') {
        // Convert to appropriate type
        if (paramKey === 'steps' || paramKey === 'width' || paramKey === 'height' || paramKey === 'seed') {
          parameters[paramKey as keyof ImageGenerationParameters] = Number(value) as never;
        } else if (paramKey === 'cfgScale' || paramKey === 'denoise' || paramKey === 'strength' || paramKey === 'guidance' || paramKey === 'eta') {
          parameters[paramKey as keyof ImageGenerationParameters] = Number(value) as never;
        } else if (typeof value === 'string') {
          (parameters as Record<string, unknown>)[paramKey] = value;
        }
        break; // Use first match
      }
    }
  });

  // Special handling for CLIPTextEncode nodes (prompt nodes)
  if (classType === 'CLIPTextEncode' || classType === 'CLIPTextEncodeSDXL') {
    const text = inputs?.text as string | undefined;
    if (text) {
      // Try to detect if this is a positive or negative prompt
      // This is a heuristic - in practice, you'd need workflow analysis
      if (!parameters.prompt && text.length > 0) {
        parameters.prompt = text;
      }
    }
  }

  // Extract model information from connected nodes
  // This would require graph traversal in a full implementation
  // For now, we capture what's directly in the node

  return parameters;
}

/**
 * Extracts parameters from multiple nodes in a workflow
 * Traverses the workflow graph to find all relevant generation parameters
 * 
 * @param nodes - All nodes in the workflow
 * @param targetNodeId - The node ID that generated the image
 * @returns Combined generation parameters from relevant nodes
 */
export function extractWorkflowParameters(
  nodes: Array<{ id: string; data: ComfyNodeData }>,
  targetNodeId: string
): ImageGenerationParameters {
  const targetNode = nodes.find(n => n.id === targetNodeId);
  if (!targetNode) {
    return {
      nodeId: targetNodeId,
      rawParameters: {},
    };
  }

  // Start with target node parameters
  let parameters = extractImageParameters(targetNode, nodes);

  // Find KSampler nodes (they contain most generation parameters)
  const samplerNodes = nodes.filter(n => 
    GENERATION_NODE_TYPES.some(_type => n.data.classType.includes('Sampler'))
  );

  // Merge parameters from sampler nodes
  samplerNodes.forEach(node => {
    const nodeParams = extractImageParameters(node, nodes);
    // Merge, prioritizing target node values
    parameters = {
      ...nodeParams,
      ...parameters,
      // Combine prompts if both exist
      prompt: parameters.prompt || nodeParams.prompt,
      negativePrompt: parameters.negativePrompt || nodeParams.negativePrompt,
    };
  });

  // Find CLIPTextEncode nodes for prompts
  const promptNodes = nodes.filter(n => 
    n.data.classType === 'CLIPTextEncode' || n.data.classType === 'CLIPTextEncodeSDXL'
  );

  // Extract prompts from CLIP nodes
  promptNodes.forEach(node => {
    const text = node.data.inputs?.text as string | undefined;
    if (text && text.trim().length > 0) {
      // Heuristic: longer text is usually the main prompt
      if (!parameters.prompt || (text.length > (parameters.prompt.length || 0))) {
        parameters.prompt = text;
      } else if (!parameters.negativePrompt) {
        parameters.negativePrompt = text;
      }
    }
  });

  return parameters;
}

/**
 * Formats parameters for display
 */
export function formatParametersForDisplay(params: ImageGenerationParameters): Record<string, string> {
  const formatted: Record<string, string> = {};

  if (params.prompt) formatted['Prompt'] = params.prompt;
  if (params.negativePrompt) formatted['Negative Prompt'] = params.negativePrompt;
  if (params.steps !== undefined) formatted['Steps'] = params.steps.toString();
  if (params.cfgScale !== undefined) formatted['CFG Scale'] = params.cfgScale.toString();
  if (params.sampler) formatted['Sampler'] = params.sampler;
  if (params.scheduler) formatted['Scheduler'] = params.scheduler;
  if (params.seed !== undefined) formatted['Seed'] = params.seed.toString();
  if (params.width !== undefined && params.height !== undefined) {
    formatted['Dimensions'] = `${params.width} × ${params.height}`;
  }
  if (params.model) formatted['Model'] = params.model;
  if (params.vae) formatted['VAE'] = params.vae;
  if (params.denoise !== undefined) formatted['Denoise'] = params.denoise.toString();
  if (params.strength !== undefined) formatted['Strength'] = params.strength.toString();
  if (params.nodeType) formatted['Node Type'] = params.nodeType;
  if (params.nodeLabel) formatted['Node Label'] = params.nodeLabel;

  return formatted;
}

/**
 * Exports parameters as JSON string
 */
export function exportParametersAsJSON(params: ImageGenerationParameters, pretty = true): string {
  return JSON.stringify(params, null, pretty ? 2 : 0);
}

/**
 * Exports parameters in A1111-style format (for compatibility)
 */
export function exportParametersAsA1111Format(params: ImageGenerationParameters): string {
  const parts: string[] = [];
  
  if (params.prompt) parts.push(params.prompt);
  
  const negativeParts: string[] = [];
  if (params.negativePrompt) negativeParts.push(params.negativePrompt);
  
  const metaParts: string[] = [];
  if (params.steps !== undefined) metaParts.push(`Steps: ${params.steps}`);
  if (params.cfgScale !== undefined) metaParts.push(`CFG scale: ${params.cfgScale}`);
  if (params.sampler) metaParts.push(`Sampler: ${params.sampler}`);
  if (params.scheduler) metaParts.push(`Scheduler: ${params.scheduler}`);
  if (params.seed !== undefined) metaParts.push(`Seed: ${params.seed}`);
  if (params.width !== undefined && params.height !== undefined) {
    metaParts.push(`Size: ${params.width}x${params.height}`);
  }
  if (params.model) metaParts.push(`Model: ${params.model}`);
  
  let result = parts.join(', ');
  if (negativeParts.length > 0) {
    result += `\nNegative prompt: ${negativeParts.join(', ')}`;
  }
  if (metaParts.length > 0) {
    result += `\n${metaParts.join(', ')}`;
  }
  
  return result;
}

