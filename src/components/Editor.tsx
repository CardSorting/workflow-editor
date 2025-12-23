/**
 * Main workflow editor component with React Flow
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Sparkles, Zap, LayoutTemplate } from 'lucide-react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  BackgroundVariant,
  type Connection,
  type NodeTypes,
  type EdgeTypes,
  type Node,
  type NodeChange,
  type Edge as ReactFlowEdge,
  type ReactFlowInstance,
  type OnInit,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { simpleWorkflow } from '../data/simpleWorkflow';
import { useToastStore } from '../stores/toastStore';

import { useFlowStore } from '../stores/flowStore';
import { ComfyNode } from './nodes/ComfyNode';
import { ColoredEdge } from './edges/ColoredEdge';
import { Toolbar } from './panels/Toolbar';
import { KeyboardShortcutsHelp } from './ui/KeyboardShortcutsHelp';
import { CheckpointSelectorModal } from './ui/CheckpointSelectorModal';
import { CheckpointModalProvider, useCheckpointModal } from '../contexts/CheckpointModalContext';
import { apiClient } from '../services/api';
import { ensureVisualWorkflow } from '../utils/workflowUtils';
import { FormView } from './FormView';
import { PropertiesPanel } from './panels/PropertiesPanel';
import type { ComfyNodeData } from '../types/comfyui';
import type { VisualWorkflow } from '../types/comfyui';
import { ROUTES } from '../routes/config';

type ComfyNodeType = Node<ComfyNodeData>;

const nodeTypes: NodeTypes = {
  comfyNode: ComfyNode,
};

const edgeTypes: EdgeTypes = {
  smoothstep: ColoredEdge,
};

const EditorContent: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToastStore();
  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    setEdges,
    setNodeTypes,
    setSelectedNode,
    clearWorkflow,
    loadWorkflow,
    viewMode,
    setViewMode,
  } = useFlowStore();

  const [showShortcutsHelp, setShowShortcutsHelp] = React.useState(false);
  const { isOpen, onSelect, currentValue, closeModal } = useCheckpointModal();
  const reactFlowInstance = useRef<ReactFlowInstance<ComfyNodeType, ReactFlowEdge> | null>(null);
  const previousNodeCount = useRef<number>(0);
  const lastPresetIdRef = useRef<string | null>(null);

  // Handle view mode from URL
  useEffect(() => {
    const mode = searchParams.get('mode');
    if (mode === 'form') {
      setViewMode('form');
    } else if (mode === 'editor') {
      setViewMode('editor');
    }
  }, [searchParams, setViewMode]);

  // Fit view when workflow is loaded (e.g., after loading a preset)
  // This triggers when nodes are added in bulk (preset load), not on individual node additions
  useEffect(() => {
    const currentCount = nodes.length;
    const previousCount = previousNodeCount.current;

    // Only fit view if:
    // 1. We have nodes
    // 2. The instance is ready
    // 3. Either going from 0 to many nodes (new workflow) or a significant change (preset load)
    if (currentCount > 0 && reactFlowInstance.current) {
      const isNewWorkflow = previousCount === 0 && currentCount > 0;
      const isSignificantChange = Math.abs(currentCount - previousCount) >= 3; // Preset load usually adds multiple nodes

      if (isNewWorkflow || isSignificantChange) {
        // Small delay to ensure DOM is updated and layout is complete
        const timeoutId = setTimeout(() => {
          reactFlowInstance.current?.fitView({
            padding: 0.2, // 20% padding around nodes for better visual breathing room
            maxZoom: 1.5, // Prevent zooming in too much
            minZoom: 0.3, // Allow zooming out to see large workflows
            duration: 400, // Smooth animation
          });
        }, 150);
        previousNodeCount.current = currentCount;
        return () => clearTimeout(timeoutId);
      }
    }

    previousNodeCount.current = currentCount;
  }, [nodes.length]);

  // Load node types from API on mount
  useEffect(() => {
    const loadNodeTypes = async () => {
      try {
        const types = await apiClient.getNodeTypes();
        setNodeTypes(types);
      } catch (error) {
        console.error('Failed to load node types:', error);
        alert('Failed to load node types. Please check your connection to the backend.');
      }
    };

    loadNodeTypes();
  }, [setNodeTypes]);

  // Load preset workflow from URL query parameter
  useEffect(() => {
    const presetId = searchParams.get('preset');
    const checkpointParam = searchParams.get('checkpoint');
    const checkpoint = checkpointParam || sessionStorage.getItem('selectedCheckpoint');

    // Load preset if we have a preset ID or use default if none provided
    const DEFAULT_PRESET_ID = '7ecb7e43-c0d7-5add-9b40-6457b4dd2b6a';
    const effectivePresetId = presetId || DEFAULT_PRESET_ID;

    if (effectivePresetId && effectivePresetId !== lastPresetIdRef.current) {
      lastPresetIdRef.current = effectivePresetId;

      const loadPreset = async () => {
        try {
          // Clear existing nodes before loading new preset
          clearWorkflow();

          let workflow: VisualWorkflow;

          if (effectivePresetId === 'simple') {
            workflow = simpleWorkflow;
          } else {
            const preset = await apiClient.getPreset(effectivePresetId);
            // Validate preset data
            if (!preset) {
              throw new Error('Preset data is missing');
            }
            // Handle both database presets (workflow_json) and legacy presets (direct workflow)
            const rawWorkflow = preset.workflow_json || preset;
            workflow = ensureVisualWorkflow(rawWorkflow);
          }

          if (!workflow || !workflow.nodes) {
            throw new Error('Preset workflow data is missing or invalid format');
          }

          // If checkpoint is provided, update CheckpointLoaderSimple nodes
          if (checkpoint && workflow.nodes) {
            // Deep clone to avoid mutating the original reference (especially important for local simpleWorkflow)
            workflow = {
              ...workflow,
              nodes: workflow.nodes.map((node) => {
                if (node.data?.classType === 'CheckpointLoaderSimple' || node.type === 'CheckpointLoaderSimple') {
                  return {
                    ...node,
                    data: {
                      ...node.data,
                      inputs: {
                        ...node.data?.inputs,
                        ckpt_name: checkpoint,
                      },
                    },
                  };
                }
                return node;
              }),
            };
          }

          loadWorkflow(workflow);
        } catch (error) {
          console.error('Failed to load preset:', error);
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          // Only alert if we really failed (don't alert on 404 for default preset if we want to fallback, but here we expect it to work)
          // If the default preset fails, we might want to fallback to simple
          if (effectivePresetId === DEFAULT_PRESET_ID) {
            console.warn("Default preset failed to load, falling back to simple workflow");
            // Fallback logic could go here, but for now just log it to avoid popup spam loop if default is broken
          } else {
            toast.error(`Failed to load preset: ${errorMessage}`);
          }
          // Reset the ref so user can try again
          lastPresetIdRef.current = null;
        }
      };

      loadPreset();
    } else if (!presetId) {
      // Reset ref when no preset is in URL
      lastPresetIdRef.current = null;
    }
  }, [searchParams, loadWorkflow, clearWorkflow]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Check if user is typing in an input field
      const activeElement = document.activeElement;
      const isInputFocused = activeElement && (
        activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.tagName === 'SELECT' ||
        (activeElement instanceof HTMLElement && activeElement.isContentEditable)
      );

      // Delete selected nodes (Delete or Backspace)
      // Only process if not typing in an input field
      if ((event.key === 'Delete' || event.key === 'Backspace') && !event.metaKey && !event.ctrlKey && !isInputFocused) {
        const selectedNodes = nodes.filter(node => node.selected);
        if (selectedNodes.length > 0) {
          event.preventDefault();
          // Remove selected nodes and their edges
          const selectedNodeIds = new Set(selectedNodes.map(n => n.id));
          const newEdges = edges.filter((e: ReactFlowEdge) =>
            e.source && e.target && !selectedNodeIds.has(e.source) && !selectedNodeIds.has(e.target)
          );
          const changes: NodeChange[] = selectedNodes.map((n) => ({ type: 'remove', id: n.id }));
          onNodesChange(changes);
          setEdges(newEdges);
          setSelectedNode(null);
        }
      }

      // Select all (Cmd/Ctrl + A)
      if ((event.metaKey || event.ctrlKey) && event.key === 'a') {
        event.preventDefault();
        const changes: NodeChange[] = nodes.map((n) => ({ type: 'select', id: n.id, selected: true }));
        onNodesChange(changes);
      }

      // Deselect all (Escape)
      if (event.key === 'Escape') {
        event.preventDefault();
        const changes: NodeChange[] = nodes.map((n) => ({ type: 'select', id: n.id, selected: false }));
        onNodesChange(changes);
        setSelectedNode(null);
      }

      // Clear workflow (Cmd/Ctrl + Shift + Delete)
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key === 'Delete') {
        event.preventDefault();
        if (confirm('Are you sure you want to clear the entire workflow?')) {
          clearWorkflow();
        }
      }

      // Show keyboard shortcuts help (?)
      if (event.key === '?' && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
        event.preventDefault();
        setShowShortcutsHelp(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nodes, edges, onNodesChange, setEdges, setSelectedNode, clearWorkflow]);

  const onConnect = useCallback(
    (connection: Connection) => {
      const newEdge = addEdge(
        {
          ...connection,
          type: 'smoothstep', // Use smoothstep routing to avoid node content
        },
        edges
      );
      setEdges(newEdge);
    },
    [edges, setEdges]
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      // Cast to ComfyNode since we only have one node type
      setSelectedNode(node as ComfyNodeType);
    },
    [setSelectedNode]
  );

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, [setSelectedNode]);

  const onInit = useCallback<OnInit<ComfyNodeType, ReactFlowEdge>>((instance) => {
    reactFlowInstance.current = instance;
  }, []);

  return (
    <div className="flex flex-col h-screen bg-background">
      <Toolbar onShowShortcuts={() => setShowShortcutsHelp(true)} />

      <div className="flex-1 flex overflow-hidden">
        {viewMode === 'form' ? (
          <FormView />
        ) : (
          <>
            {/* Center - React Flow Canvas */}
            <div className="flex-1 relative">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeClick={onNodeClick}
                onPaneClick={onPaneClick}
                onInit={onInit}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                fitView
                fitViewOptions={{
                  padding: 0.2,
                  maxZoom: 1.5,
                  minZoom: 0.3,
                }}
                snapToGrid
                snapGrid={[15, 15]}
                defaultEdgeOptions={{
                  type: 'smoothstep', // Use smoothstep routing to avoid node content
                  animated: false,
                  style: {
                    strokeWidth: 2,
                    zIndex: 1, // Ensure edges render behind nodes
                    strokeLinecap: 'round',
                    strokeLinejoin: 'round',
                  },
                  markerEnd: {
                    type: 'arrowclosed' as const,
                  },
                }}
                connectionLineStyle={{
                  stroke: 'hsl(var(--primary))',
                  strokeWidth: 2,
                  zIndex: 1,
                }}
              >
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={15}
                  size={1}
                  color="hsl(var(--muted-foreground))"
                />
                <Controls />
                <MiniMap
                  nodeColor={(node) => {
                    const data = node.data as ComfyNodeData;
                    const classType = data.classType;
                    if (classType.includes('Loader')) return '#3b82f6';
                    if (classType.includes('Sampler')) return '#a855f7';
                    if (classType.includes('CLIP')) return '#22c55e';
                    if (classType.includes('VAE')) return '#f97316';
                    return '#6b7280';
                  }}
                  maskColor="rgba(0, 0, 0, 0.1)"
                />
              </ReactFlow>

              {/* Empty State Overlay */}
              {nodes.length === 0 && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/50 backdrop-blur-sm animate-in fade-in duration-500">
                  <div className="flex flex-col items-center justify-center p-8 max-w-lg w-full">
                    <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-primary/10 to-purple-500/10 flex items-center justify-center mb-6 shadow-inner border border-white/5">
                      <Sparkles className="w-10 h-10 text-primary/60" />
                    </div>
                    <h2 className="text-2xl font-black tracking-tight mb-2 bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70">
                      Empty Canvas
                    </h2>
                    <p className="text-muted-foreground text-center mb-8">
                      Start building your workflow or choose an option below.
                    </p>

                    <div className="flex gap-4 w-full">
                      <button
                        onClick={() => navigate(`${ROUTES.EDITOR}?preset=simple`)}
                        className="flex-1 group relative overflow-hidden rounded-xl bg-primary shadow-lg hover:shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                      >
                        <div className="relative h-full p-4 flex flex-col items-center text-center gap-2">
                          <Zap className="w-6 h-6 text-primary-foreground mb-1" />
                          <h3 className="font-bold text-primary-foreground text-sm">Quick Start</h3>
                          <p className="text-[10px] text-primary-foreground/70">Load default workflow</p>
                        </div>
                      </button>

                      <button
                        onClick={() => navigate(ROUTES.TEMPLATES)}
                        className="flex-1 group relative overflow-hidden rounded-xl bg-card border border-border/50 shadow-sm hover:shadow-md transition-all hover:scale-[1.02] active:scale-[0.98]"
                      >
                        <div className="relative h-full p-4 flex flex-col items-center text-center gap-2">
                          <LayoutTemplate className="w-6 h-6 text-foreground mb-1" />
                          <h3 className="font-bold text-foreground text-sm">Templates</h3>
                          <p className="text-[10px] text-muted-foreground">Browse community presets</p>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <PropertiesPanel />
          </>
        )}
      </div>

      {/* Keyboard Shortcuts Help */}
      <KeyboardShortcutsHelp
        isOpen={showShortcutsHelp}
        onClose={() => setShowShortcutsHelp(false)}
      />

      {/* Checkpoint Selector Modal */}
      <CheckpointSelectorModal
        isOpen={isOpen}
        onClose={closeModal}
        onSelect={onSelect || (() => { })}
        currentValue={currentValue}
      />
    </div>
  );
};

export const Editor: React.FC = () => {
  return (
    <CheckpointModalProvider>
      <EditorContent />
    </CheckpointModalProvider>
  );
};

