import type { VisualWorkflow, VisualNode, VisualEdge } from '../types/comfyui';

/**
 * Check if a workflow is in the visual format (has nodes/edges arrays)
 */
export function isVisualWorkflow(workflow: any): workflow is VisualWorkflow {
    return (
        workflow &&
        typeof workflow === 'object' &&
        Array.isArray(workflow.nodes) &&
        Array.isArray(workflow.edges)
    );
}

/**
 * Convert a ComfyUI API format workflow (object keyed by node ID) to a visual workflow
 */
export function convertComfyToVisual(comfyWorkflow: any): VisualWorkflow {
    if (!comfyWorkflow || typeof comfyWorkflow !== 'object') {
        return { nodes: [], edges: [] };
    }

    // If it's already a visual workflow, return it
    if (isVisualWorkflow(comfyWorkflow)) {
        return comfyWorkflow;
    }

    const nodes: VisualNode[] = [];
    const edges: VisualEdge[] = [];

    // In ComfyUI API format, the nodes are keyed by ID
    Object.entries(comfyWorkflow).forEach(([id, nodeData]: [string, any]) => {
        if (!nodeData || typeof nodeData !== 'object' || !nodeData.class_type) {
            return;
        }

        // Create a visual node
        nodes.push({
            id: id,
            type: 'comfyNode',
            position: { x: 0, y: 0 }, // Position will be handled by auto-layout in flowStore
            data: {
                classType: nodeData.class_type,
                inputs: nodeData.inputs || {},
                label: nodeData._meta?.title || nodeData.class_type,
            },
        });

        // Create edges from inputs
        if (nodeData.inputs) {
            Object.entries(nodeData.inputs).forEach(([inputName, inputVal]: [string, any]) => {
                // ComfyUI inputs that are links are arrays: [node_id, output_index]
                if (Array.isArray(inputVal) && inputVal.length === 2 && typeof inputVal[0] === 'string') {
                    const sourceNodeId = inputVal[0];
                    const sourceOutputIndex = inputVal[1];

                    edges.push({
                        id: `edge-${sourceNodeId}-${id}-${inputName}`,
                        source: sourceNodeId,
                        target: id,
                        sourceHandle: `output_${sourceOutputIndex}`,
                        targetHandle: inputName,
                    });
                }
            });
        }
    });

    return { nodes, edges };
}

/**
 * Ensures a workflow is in the visual format, converting if necessary
 */
export function ensureVisualWorkflow(workflow: any): VisualWorkflow {
    if (!workflow) return { nodes: [], edges: [] };

    if (isVisualWorkflow(workflow)) {
        return workflow;
    }

    return convertComfyToVisual(workflow);
}
