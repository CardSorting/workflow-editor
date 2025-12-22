/**
 * Top toolbar with actions for the workflow editor
 */

import React, { useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Tooltip } from '../ui/Tooltip';
import { Play, Loader, Image as ImageIcon, HelpCircle, Home, Layout, Settings2, FileText } from 'lucide-react';
import { useFlowStore } from '../../stores/flowStore';
import { useGalleryStore } from '../../stores/galleryStore';
import { apiClient } from '../../services/api';
import { useToastStore } from '../../stores/toastStore';
import { formatErrorMessage } from '../../utils/errorHandler';
import { validateWorkflow } from '../../utils/workflowValidation';
import type { ExecutionResult } from '../../types/comfyui';
import { extractWorkflowParameters } from '../../utils/imageParameters';
import { BatchProcessModal } from '../modals/BatchProcessModal';

interface ToolbarProps {
  onShowShortcuts?: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({ onShowShortcuts }) => {
  const { nodes, edges, isExecuting, setIsExecuting, updateNodeData, viewMode, setViewMode } = useFlowStore();
  const { addExecution, addImagesToExecution } = useGalleryStore();
  const { toast } = useToastStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Create ref for handleExecute to use in keyboard shortcuts
  const handleExecuteRef = useRef<(() => Promise<void>) | undefined>(undefined);

  const [showBatchModal, setShowBatchModal] = React.useState(false);

  // Helper to generate Cartesian product of runs from a grid definition
  const generateCartesianProduct = (gridDef: any): any[] => {
    // 1. Extract all tunable parameters into a flat list of { keys: [paramPath], values: [possibleValues] }
    // Example: { "3": { "seed": [1, 2] } } -> [ { keys: ["3", "seed"], values: [1, 2] } ]
    const params: { path: string[]; values: any[] }[] = [];

    const recurse = (obj: any, currentPath: string[]) => {
      Object.entries(obj).forEach(([key, value]) => {
        if (Array.isArray(value)) {
          params.push({ path: [...currentPath, key], values: value });
        } else if (typeof value === 'object' && value !== null) {
          recurse(value, [...currentPath, key]);
        }
      });
    };
    recurse(gridDef, []);

    // 2. Generate combinations
    // const results: any[] = []; // Array of individual run configs (each is a deep merge of base)

    // Helper to deeply set value in object using path
    const setDeep = (obj: any, path: string[], value: any) => {
      let current = obj;
      for (let i = 0; i < path.length - 1; i++) {
        const key = path[i];
        if (!current[key]) current[key] = {};
        current = current[key];
      }
      current[path[path.length - 1]] = value;
    };

    // Helper to generate combinations recursively
    const combinations: any[] = [];
    const generate = (index: number, currentConfig: any) => {
      if (index === params.length) {
        combinations.push(currentConfig);
        return;
      }

      const param = params[index];
      param.values.forEach(val => {
        // Clone current config
        const newConfig = JSON.parse(JSON.stringify(currentConfig));
        setDeep(newConfig, param.path, val);
        generate(index + 1, newConfig);
      });
    };

    // Base object (contains non-array static values from the grid definition)
    // We strip out the arrays first to get the 'static' base, but easier is just build from scratch 
    // and assume users put arrays where they want variation. 
    // For simplicity, we assume gridDef structure mirrors the target structure.
    generate(0, {});

    return combinations;
  };

  const handleRunBatch = async (batchInput: any) => {
    try {
      let batchData: any[] = [];

      if (Array.isArray(batchInput)) {
        batchData = batchInput;
      } else if (typeof batchInput === 'object' && batchInput !== null) {
        // Grid Mode: Generate permutations
        batchData = generateCartesianProduct(batchInput);
      } else {
        throw new Error('Invalid batch data format.');
      }

      toast.info(`Starting batch execution of ${batchData.length} items...`);
      setIsExecuting(true);

      for (let i = 0; i < batchData.length; i++) {
        const batchItem = batchData[i];

        // Clone nodes to apply overrides
        const currentNodes = JSON.parse(JSON.stringify(nodes));

        // Apply overrides
        // Expecting batchItem to be: { "node_title_or_id": { "input_name": value } }
        Object.entries(batchItem).forEach(([key, inputs]) => {
          // Find node by ID or Class Type (Title)
          let node = currentNodes.find((n: any) => n.id === key);
          if (!node) {
            // Try finding by Title/Label if set, or classType
            node = currentNodes.find((n: any) => n.data.label === key || n.data.classType === key);
          }

          if (!node) {
            console.warn(`Batch processing: Node '${key}' not found.`);
            // We continue, maybe the user knows what they are doing (unused param)
            return;
          }

          if (node && typeof inputs === 'object') {
            // Deep merge inputs 
            node.data.inputs = { ...node.data.inputs, ...(inputs as any) };
          }
        });

        // Prepare visual workflow
        const visualWorkflow = {
          nodes: currentNodes.map((node: any) => ({
            id: node.id,
            type: node.type || node.data.classType,
            position: node.position,
            data: {
              classType: node.data.classType,
              inputs: node.data.inputs || {},
            },
          })),
          edges: edges
            .filter((edge) => edge.source && edge.target && edge.targetHandle)
            .map((edge) => ({
              id: edge.id,
              source: edge.source as string,
              target: edge.target as string,
              sourceHandle: edge.sourceHandle || '',
              targetHandle: edge.targetHandle || '',
            })),
        };

        // Execute
        try {
          toast.info(`Executing batch item ${i + 1}/${batchData.length}...`);
          // We reuse the basic execution flow but we can't easily poll for all in this loop without blocking 
          // simple wait_for_completion logic
          await apiClient.executeWorkflow(visualWorkflow, true, true);
        } catch (err) {
          console.error(`Batch item ${i + 1} failed:`, err);
          toast.error(`Batch item ${i + 1} failed.`);
        }
      }

      toast.success('Batch execution completed!');
    } catch (error) {
      console.error('Batch import failed:', error);
      toast.error('Failed to process batch: ' + (error instanceof Error ? error.message : String(error)));
    } finally {
      setIsExecuting(false);
    }
  };

  const handleExecute = useCallback(async () => {
    try {
      setIsExecuting(true);

      // Convert to visual workflow format matching backend expectations
      const visualWorkflow = {
        nodes: nodes.map((node) => {
          const nodeData = node.data;
          return {
            id: node.id,
            type: node.type || nodeData.classType,
            position: node.position,
            data: {
              classType: nodeData.classType,
              inputs: nodeData.inputs || {},
            },
          };
        }),
        edges: edges
          .filter((edge) => edge.source && edge.target && edge.targetHandle)
          .map((edge) => ({
            id: edge.id,
            source: edge.source as string,
            target: edge.target as string,
            // Backend can handle missing sourceHandle (defaults to output index 0)
            // but TypeScript requires string, so use empty string which backend treats as None
            sourceHandle: edge.sourceHandle || '',
            targetHandle: edge.targetHandle || '',
          })),
      };

      // Validate workflow before execution
      const validation = validateWorkflow(visualWorkflow, {
        requireNodes: true,
        minNodes: 1,
        checkConnections: true,
      });

      if (!validation.valid) {
        const errorMessages = validation.errors.map((e) => e.message).join('. ');
        toast.error(`Workflow validation failed: ${errorMessages}`, 8000);

        // Show warnings if any
        if (validation.warnings.length > 0) {
          const warningMessages = validation.warnings.map((w) => w.message).join('. ');
          toast.info(`Warnings: ${warningMessages}`, 6000);
        }

        setIsExecuting(false);
        return;
      }

      // Show warnings if any (but allow execution)
      if (validation.warnings.length > 0) {
        const warningMessages = validation.warnings.map((w) => w.message).join('. ');
        toast.info(`Note: ${warningMessages}`, 5000);
      }

      // Execute workflow with waitForCompletion=true to get immediate results
      const result = await apiClient.executeWorkflow(visualWorkflow, true, true);

      // Handle nested result structure from Celery task (when wait_for_completion=true)
      // Backend returns: { status, task_id, result: { execution: { b2_uploads } }, images }
      // Or direct ExecutionResult: { execution: { b2_uploads }, prompt_id }
      type CeleryTaskResult = {
        status?: string;
        task_id?: string;
        result?: ExecutionResult;
        images?: Array<{ url: string; node_id?: string }>;
      };

      const taskResult = result as ExecutionResult | CeleryTaskResult;
      const executionData =
        ('result' in taskResult && taskResult.result?.execution)
        || ('execution' in taskResult ? taskResult.execution : undefined);
      const b2Uploads = executionData?.b2_uploads;
      const executionStatus = executionData?.status || ('status' in taskResult ? taskResult.status : undefined);
      const promptId: string | undefined =
        ('prompt_id' in taskResult && taskResult.prompt_id)
        || ('result' in taskResult && taskResult.result?.prompt_id)
        || undefined;
      const executionTime = executionData?.execution_time;

      // Check if we got a task_id and need to poll for completion
      if ('task_id' in taskResult && taskResult.task_id && executionStatus !== 'completed') {
        // Poll for task completion
        try {
          const polledResult = await apiClient.pollTaskStatus(
            taskResult.task_id,
            2000, // 2 second interval
            300, // Max 10 minutes
            (status) => {
              // Update progress
              if (status.message) {
                toast.info(status.message, 3000);
              }
            }
          );

          // Process polled result
          const polledExecutionData = polledResult.execution;
          const polledB2Uploads = polledExecutionData?.b2_uploads;
          const polledPromptId = polledResult.prompt_id;
          const polledExecutionTime = polledExecutionData?.execution_time;

          // Process images from polled result
          const polledImages = polledResult.images || ('result' in polledResult && (polledResult as any).result?.images);

          if (polledB2Uploads) {
            await processExecutionImages(
              polledB2Uploads,
              polledPromptId,
              polledExecutionTime
            );
          } else if (polledImages && Array.isArray(polledImages)) {
            // Convert flat images array to b2_uploads structure for reuse
            const convertedUploads: Record<string, any> = {};
            polledImages.forEach((img: any) => {
              const node_id = img.node_id || '9'; // Default to ID 9 if missing (Save Image node in turbo workflow)
              if (!convertedUploads[node_id]) {
                convertedUploads[node_id] = { type: 'images', uploads: [] };
              }
              convertedUploads[node_id].uploads.push(img);
            });
            await processExecutionImages(
              convertedUploads,
              polledPromptId,
              polledExecutionTime
            );
          } else {
            toast.success('Workflow executed successfully!', 4000);
          }
        } catch (pollError) {
          // Polling failed - format and throw error
          const errorMessage = formatErrorMessage(pollError);
          const pollErrorObj = new Error(`Workflow execution failed: ${errorMessage}`);
          throw pollErrorObj;
        }
      } else {
        // Process immediate result
        if (executionStatus === 'completed' && b2Uploads) {
          await processExecutionImages(b2Uploads, promptId, executionTime);
        } else if (executionStatus === 'completed') {
          toast.success('Workflow executed successfully!', 4000);
        } else if (promptId) {
          toast.info(`Workflow submitted. Prompt ID: ${promptId}`, 5000);
        } else if ('task_id' in taskResult && taskResult.task_id) {
          toast.info(`Workflow execution queued. Task ID: ${taskResult.task_id}`, 5000);
        } else {
          toast.info('Workflow execution started', 3000);
        }
      }
    } catch (error) {
      console.error('Execution error:', error);
      const errorMessage = formatErrorMessage(error);

      // Provide more context based on error type
      let displayMessage = errorMessage;
      if (error instanceof Error && 'taskId' in error) {
        displayMessage = `Workflow execution failed (Task ID: ${(error as { taskId: string }).taskId}): ${errorMessage}`;
      } else if (errorMessage.includes('timeout')) {
        displayMessage = `Workflow execution timed out. The workflow may still be processing. Please check the task status or try again.`;
      } else if (errorMessage.includes('Rate limit')) {
        displayMessage = `Rate limit exceeded. Please wait a moment before trying again.`;
      }

      toast.error(`Execution failed: ${displayMessage}`, 10000);
    } finally {
      setIsExecuting(false);
    }

    // Helper function to process execution images
    async function processExecutionImages(
      uploads: Record<string, {
        type: string;
        uploads: Array<{
          url: string;
          size?: number;
          filename?: string;
          b2_key?: string;
        }>;
      }>,
      promptId?: string,
      executionTime?: number
    ) {
      let imageCount = 0;
      const galleryImages: Array<{
        url: string;
        filename?: string;
        size?: number;
        nodeId: string;
        nodeLabel?: string;
        parameters?: import('../../utils/imageParameters').ImageGenerationParameters;
      }> = [];

      // Update nodes with image URLs and collect images for gallery
      console.log('Processing b2_uploads:', uploads);
      console.log('Available node IDs:', nodes.map(n => ({ id: n.id, classType: n.data.classType })));

      Object.entries(uploads).forEach(([nodeId, uploadData]) => {
        const typedUploadData = uploadData as {
          type: string;
          uploads: Array<{
            url: string;
            size?: number;
            filename?: string;
            b2_key?: string;
          }>;
        };

        if (typedUploadData.type === 'images' && typedUploadData.uploads.length > 0) {
          // Get the first image URL (or all if needed)
          const imageUrl = typedUploadData.uploads[0]?.url;
          if (imageUrl) {
            // Check if node exists in current workflow (try both string and numeric ID matching)
            let node = nodes.find(n => n.id === nodeId);

            // If not found, try matching as string (in case backend returns numeric as string)
            if (!node && !isNaN(Number(nodeId))) {
              node = nodes.find(n => String(n.id) === String(nodeId));
            }

            // If still not found, try to find SaveImage nodes (most likely to have outputs)
            // This handles the case where ComfyUI reassigns node IDs
            if (!node) {
              const saveImageNodes = nodes.filter(n =>
                n.data.classType === 'SaveImage' ||
                n.data.classType === 'PreviewImage' ||
                n.data.classType === 'ImageOutput'
              );
              // Use the last SaveImage node (most likely the output node)
              if (saveImageNodes.length > 0) {
                node = saveImageNodes[saveImageNodes.length - 1];
                console.log(`Matched ComfyUI node ${nodeId} to frontend node ${node.id} (${node.data.classType})`);
              }
            }

            if (node) {
              const currentNode = node; // Capture for closure
              // Store image URL in node data using the actual node ID
              updateNodeData(currentNode.id, {
                ...currentNode.data,
                imageUrl,
                imageUrls: typedUploadData.uploads.map((upload: { url: string }) => upload.url), // Store all images
              });
              imageCount += typedUploadData.uploads.length;
              console.log(`Updated node ${currentNode.id} with ${typedUploadData.uploads.length} image(s)`);

              // Extract generation parameters from workflow
              const parameters = extractWorkflowParameters(nodes, currentNode.id);

              // Collect images for gallery with parameters
              typedUploadData.uploads.forEach((upload: { url: string; filename?: string; size?: number }) => {
                galleryImages.push({
                  url: upload.url,
                  filename: upload.filename,
                  size: upload.size,
                  nodeId: currentNode.id,
                  nodeLabel: currentNode.data.label || currentNode.data.classType,
                  parameters: parameters,
                });
              });
            } else {
              console.warn(`Node ${nodeId} not found in workflow. Available node IDs:`, nodes.map(n => n.id));

              // Still add to gallery even if node not found
              // Try to extract parameters anyway
              const fallbackNode = nodes.find(n => n.id === nodeId);
              const parameters = fallbackNode
                ? extractWorkflowParameters(nodes, nodeId)
                : undefined;

              typedUploadData.uploads.forEach((upload: { url: string; filename?: string; size?: number }) => {
                galleryImages.push({
                  url: upload.url,
                  filename: upload.filename,
                  size: upload.size,
                  nodeId,
                  nodeLabel: nodeId,
                  parameters: parameters,
                });
              });
            }
          }
        }
      });

      // Save to gallery store
      if (galleryImages.length > 0) {
        const executionId = addExecution({
          workflowName: undefined, // Could be enhanced to save workflow name
          images: [],
          promptId: promptId,
          status: 'completed',
          executionTime: executionTime,
        });

        addImagesToExecution(executionId, galleryImages);
      }

      if (imageCount > 0) {
        toast.success(
          `Workflow executed successfully! ${imageCount} image${imageCount > 1 ? 's' : ''} ${imageCount > 1 ? 'are' : 'is'} now displayed in the nodes. Check the Gallery to view all outputs.`,
          6000
        );
      } else {
        toast.success('Workflow executed successfully!', 4000);
      }
    }
  }, [nodes, edges, setIsExecuting, updateNodeData, addExecution, addImagesToExecution, toast]);

  // Update ref when handleExecute changes
  useEffect(() => {
    handleExecuteRef.current = handleExecute;
  }, [handleExecute]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ctrl/Cmd + Enter to execute
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        if (nodes.length > 0 && !isExecuting && handleExecuteRef.current) {
          handleExecuteRef.current();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nodes.length, isExecuting]);

  return (
    <div className="h-16 bg-card/95 backdrop-blur-sm border-b border-border/50 shadow-sm px-4 md:px-6 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
      {/* Left side - branding & help */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-sm">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground select-none hidden md:block">
            DreamFlow
          </h1>
        </div>

        {/* Keyboard Shortcuts Help Button */}
        {onShowShortcuts && (
          <Tooltip content="Keyboard shortcuts (Press ?)" side="bottom" delay={300}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onShowShortcuts}
              className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 transition-all"
            >
              <HelpCircle className="w-4 h-4" />
            </Button>
          </Tooltip>
        )}
      </div>

      {/* Center - Mode Switcher */}
      <div className="flex items-center justify-center">
        <div className="flex items-center bg-muted/50 p-1 rounded-xl border border-border/50 shadow-inner">
          <button
            onClick={() => setViewMode('editor')}
            className={`flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 ${viewMode === 'editor'
              ? 'bg-card text-foreground shadow-sm ring-1 ring-border/50'
              : 'text-muted-foreground hover:text-foreground hover:bg-card/30'
              }`}
          >
            <Settings2 className={`w-4 h-4 ${viewMode === 'editor' ? 'text-primary' : ''}`} />
            <span className="hidden sm:inline">Editor</span>
          </button>
          <button
            onClick={() => setViewMode('form')}
            className={`flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 ${viewMode === 'form'
              ? 'bg-card text-foreground shadow-sm ring-1 ring-border/50'
              : 'text-muted-foreground hover:text-foreground hover:bg-card/30'
              }`}
          >
            <Layout className={`w-4 h-4 ${viewMode === 'form' ? 'text-primary' : ''}`} />
            <span className="hidden sm:inline">Generator</span>
          </button>
        </div>
      </div>

      {/* Right side - actions */}
      <div className="flex items-center justify-end gap-1.5">
        {/* Secondary Actions Group */}
        <div className="flex items-center gap-1.5 pr-2 border-r border-border/50">
          {/* Browse Presets Button */}
          <Tooltip content="Browse Workflow Presets" side="bottom" delay={300}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/')}
              className="gap-1.5 hover:bg-accent/50 hover:scale-105 active:scale-95 transition-all duration-200 focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              <Home className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
              <span className="font-medium hidden lg:inline">Templates</span>
            </Button>
          </Tooltip>

          {/* Batch Run Button */}
          <Tooltip content="Open Batch Execution Modal" side="bottom" delay={300}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowBatchModal(true)}
              className="gap-1.5 hover:bg-accent/50 hover:scale-105 active:scale-95 transition-all duration-200 focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              <FileText className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
              <div className="flex flex-col items-start leading-none">
                <span className="font-medium hidden lg:inline">Batch Import</span>
              </div>
            </Button>
          </Tooltip>

          {/* Gallery Button */}
          <Tooltip content="View generated images (Gallery)" side="bottom" delay={300}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                // Save current preset ID to localStorage before navigating to gallery
                const presetId = searchParams.get('preset');
                if (presetId) {
                  localStorage.setItem('last-preset-id', presetId);
                }
                navigate('/gallery');
              }}
              className="gap-1.5 hover:bg-accent/50 hover:scale-105 active:scale-95 transition-all duration-200 focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              <ImageIcon className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
              <span className="font-medium hidden sm:inline">Gallery</span>
            </Button>
          </Tooltip>
        </div>

        {/* Primary Actions Group */}
        <div className="flex items-center gap-1.5">
          <Tooltip
            content={
              nodes.length === 0
                ? "Add nodes to execute workflow"
                : isExecuting
                  ? "Workflow is executing..."
                  : "Execute workflow (Ctrl/Cmd + Enter)"
            }
            side="bottom"
            delay={300}
            maxWidth={180}
          >
            <Button
              variant="default"
              size="sm"
              onClick={handleExecute}
              disabled={nodes.length === 0 || isExecuting}
              className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md hover:shadow-lg hover:scale-105 active:scale-95 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 min-w-[40px] sm:min-w-[100px] focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              {isExecuting ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  <span className="hidden sm:inline">Executing...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
                  <span className="hidden sm:inline">Execute</span>
                </>
              )}
            </Button>
          </Tooltip>
        </div>
      </div>

      <BatchProcessModal
        isOpen={showBatchModal}
        onClose={() => setShowBatchModal(false)}
        onRunBatch={handleRunBatch}
        nodes={nodes}
      />
    </div>
  );
};

