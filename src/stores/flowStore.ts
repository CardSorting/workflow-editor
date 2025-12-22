/**
 * Zustand store for managing workflow editor state
 */

import { create } from 'zustand';
import type { Node, Edge, OnNodesChange, OnEdgesChange } from '@xyflow/react';
import { applyNodeChanges, applyEdgeChanges } from '@xyflow/react';
import type { NodeTypeDefinitions, VisualWorkflow, ComfyNodeData } from '../types/comfyui';

type ComfyNode = Node<ComfyNodeData>;

interface FlowState {
  nodes: ComfyNode[];
  edges: Edge[];
  nodeTypes: NodeTypeDefinitions;
  selectedNode: ComfyNode | null;
  isExecuting: boolean;
  viewMode: 'editor' | 'form';

  // Actions
  setNodes: (nodes: ComfyNode[]) => void;
  setEdges: (edges: Edge[]) => void;
  setNodeTypes: (nodeTypes: NodeTypeDefinitions) => void;
  setSelectedNode: (node: ComfyNode | null) => void;
  setIsExecuting: (isExecuting: boolean) => void;

  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;

  addNode: (type: string, position: { x: number; y: number }) => void;
  updateNodeData: (nodeId: string, data: Partial<ComfyNodeData>) => void;
  clearWorkflow: () => void;
  loadWorkflow: (workflow: VisualWorkflow) => void;
  setViewMode: (mode: 'editor' | 'form') => void;
}

export const useFlowStore = create<FlowState>((set, get) => ({
  nodes: [],
  edges: [],
  nodeTypes: {},
  selectedNode: null,
  isExecuting: false,

  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),
  setNodeTypes: (nodeTypes) => set({ nodeTypes }),
  setSelectedNode: (selectedNode) => set({ selectedNode }),
  setIsExecuting: (isExecuting) => set({ isExecuting }),
  viewMode: 'editor',

  setViewMode: (viewMode) => set({ viewMode }),

  onNodesChange: (changes) => {
    set({
      nodes: applyNodeChanges(changes, get().nodes) as ComfyNode[],
    });
  },

  onEdgesChange: (changes) => {
    set({
      edges: applyEdgeChanges(changes, get().edges),
    });
  },

  addNode: (type, position) => {
    const nodeTypes = get().nodeTypes;
    const nodeInfo = nodeTypes[type];

    if (!nodeInfo) {
      console.error(`Node type ${type} not found`);
      return;
    }

    const newNode: ComfyNode = {
      id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
      type: 'comfyNode',
      position,
      data: {
        classType: type,
        label: type,
        inputs: {},
        nodeInfo,
      },
    };

    set({ nodes: [...get().nodes, newNode] });
  },

  updateNodeData: (nodeId, data) => {
    set({
      nodes: get().nodes.map((node) =>
        node.id === nodeId
          ? { ...node, data: { ...node.data, ...data } }
          : node
      ),
    });
  },

  clearWorkflow: () => {
    set({ nodes: [], edges: [], selectedNode: null });
  },

  loadWorkflow: (workflow) => {
    // Validate workflow structure
    if (!workflow) {
      console.error('loadWorkflow: workflow is undefined or null');
      throw new Error('Workflow data is missing or invalid');
    }

    if (!workflow.nodes || !Array.isArray(workflow.nodes)) {
      console.error('loadWorkflow: workflow.nodes is missing or not an array', workflow);
      throw new Error('Workflow nodes are missing or invalid');
    }

    // Ensure edges is an array
    const workflowEdges = Array.isArray(workflow.edges) ? workflow.edges : [];

    const nodeTypes = get().nodeTypes;

    // Convert visual workflow nodes to React Flow nodes
    let nodes: ComfyNode[] = workflow.nodes.map((vNode) => {
      if (!vNode || !vNode.data || !vNode.data.classType) {
        console.error('loadWorkflow: Invalid node structure', vNode);
        throw new Error('Invalid node structure in workflow');
      }

      const nodeType = nodeTypes[vNode.data.classType];
      return {
        id: vNode.id || `node-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
        type: 'comfyNode' as const,
        position: vNode.position || { x: 0, y: 0 },
        data: {
          classType: vNode.data.classType,
          label: vNode.data.label || vNode.data.classType,
          inputs: vNode.data.inputs || {},
          nodeInfo: nodeType || {
            input: { required: {}, optional: {} },
            output: [],
            output_name: [],
          },
        },
      };
    });

    // Convert visual workflow edges to React Flow edges first (needed for layout)
    const edges: Edge[] = workflowEdges
      .filter((vEdge) => vEdge && vEdge.source && vEdge.target)
      .map((vEdge) => ({
        id: vEdge.id || `edge-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
        source: vEdge.source,
        target: vEdge.target,
        sourceHandle: vEdge.sourceHandle ?? undefined,
        targetHandle: vEdge.targetHandle ?? undefined,
        type: 'smoothstep', // Use smoothstep routing to avoid node content
      }));

    // Auto-layout: Horizontal layout optimized for desktop viewing
    const NODE_WIDTH = 380; // Approximate node width
    const NODE_HEIGHT = 220; // Approximate node height
    const HORIZONTAL_SPACING = 200; // Horizontal spacing between nodes for better readability on desktop
    const START_Y = 300; // Center Y position for horizontal flow
    const CANVAS_WIDTH = 2400; // Wider canvas width for desktop screens
    const LEFT_MARGIN = 120; // Left margin for better visual balance
    const RIGHT_MARGIN = 120; // Right margin for better visual balance
    const AVAILABLE_WIDTH = CANVAS_WIDTH - LEFT_MARGIN - RIGHT_MARGIN; // Available width for nodes

    // Check if nodes are overlapping (all at same position or very close)
    const hasOverlappingNodes = nodes.some((node, i) => {
      return nodes.some((otherNode, j) => {
        if (i === j) return false;
        const dx = Math.abs(node.position.x - otherNode.position.x);
        const dy = Math.abs(node.position.y - otherNode.position.y);
        return dx < NODE_WIDTH && dy < NODE_HEIGHT;
      });
    });

    // If nodes are overlapping or all at origin, apply horizontal auto-layout
    if (hasOverlappingNodes || nodes.every(n => n.position.x === 0 && n.position.y === 0)) {
      // Build dependency graph
      const incomingEdges = new Map<string, string[]>(); // target -> [sources]

      nodes.forEach(node => {
        incomingEdges.set(node.id, []);
      });

      edges.forEach(edge => {
        const sources = incomingEdges.get(edge.target) || [];
        sources.push(edge.source);
        incomingEdges.set(edge.target, sources);
      });

      // Topological sort to order nodes from left to right based on dependencies
      const sortedNodeIds: string[] = [];
      const processed = new Set<string>();
      const processing = new Set<string>(); // For cycle detection

      const visitNode = (nodeId: string) => {
        if (processed.has(nodeId)) return;
        if (processing.has(nodeId)) {
          // Cycle detected, add node anyway (will be positioned after its dependencies)
          return;
        }

        processing.add(nodeId);

        // Visit all dependencies first
        const dependencies = incomingEdges.get(nodeId) || [];
        dependencies.forEach(depId => {
          if (nodes.some(n => n.id === depId)) {
            visitNode(depId);
          }
        });

        processing.delete(nodeId);
        if (!processed.has(nodeId)) {
          sortedNodeIds.push(nodeId);
          processed.add(nodeId);
        }
      };

      // Visit all nodes
      nodes.forEach(node => {
        visitNode(node.id);
      });

      // Add any remaining nodes (shouldn't happen, but safety check)
      nodes.forEach(node => {
        if (!processed.has(node.id)) {
          sortedNodeIds.push(node.id);
        }
      });

      // Position nodes horizontally from left to right
      const nodeCount = sortedNodeIds.length;
      const nodePositions = new Map<string, { x: number; y: number }>();

      if (nodeCount > 0) {
        // Calculate spacing
        const maxSpacing = HORIZONTAL_SPACING * 2; // Allow up to 2x spacing for very sparse layouts
        const minSpacing = HORIZONTAL_SPACING * 0.8; // Minimum spacing to prevent crowding
        const spacing = nodeCount > 1
          ? Math.min(maxSpacing, Math.max(minSpacing, (AVAILABLE_WIDTH - (nodeCount * NODE_WIDTH)) / (nodeCount - 1)))
          : 0;

        // Calculate total width
        const totalWidth = (nodeCount * NODE_WIDTH) + ((nodeCount - 1) * spacing);

        // Center horizontally
        const startX = LEFT_MARGIN + Math.max(0, (AVAILABLE_WIDTH - totalWidth) / 2);

        // Position all nodes in a single horizontal row
        sortedNodeIds.forEach((nodeId, index) => {
          nodePositions.set(nodeId, {
            x: startX + index * (NODE_WIDTH + spacing),
            y: START_Y, // All nodes at the same Y position
          });
        });
      }

      // Apply positions to nodes
      nodes = nodes.map(node => {
        const position = nodePositions.get(node.id) || { x: LEFT_MARGIN, y: START_Y };
        return {
          ...node,
          position,
        };
      });
    }

    set({ nodes, edges, selectedNode: null });
  },
}));

