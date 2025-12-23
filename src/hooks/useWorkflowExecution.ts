import { useCallback } from 'react';
import { useFlowStore } from '../stores/flowStore';
import { useGalleryStore } from '../stores/galleryStore';
import { useToastStore } from '../stores/toastStore';
import { apiClient } from '../services/api';
import { validateWorkflow } from '../utils/workflowValidation';
import { formatErrorMessage } from '../utils/errorHandler';
import { extractWorkflowParameters } from '../utils/imageParameters';
import type { ExecutionResult } from '../types/comfyui';

export const useWorkflowExecution = () => {
    const { nodes, edges, isExecuting, setIsExecuting, updateNodeData } = useFlowStore();
    const { addExecution, addImagesToExecution } = useGalleryStore();
    const { toast } = useToastStore();

    const processExecutionImages = useCallback(async (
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
        executionTime?: number,
        targetExecutionId?: string
    ) => {
        let imageCount = 0;
        const galleryImages: Array<{
            url: string;
            filename?: string;
            size?: number;
            nodeId: string;
            nodeLabel?: string;
            parameters?: any;
        }> = [];

        Object.entries(uploads).forEach(([nodeId, uploadData]) => {
            if (uploadData.type === 'images' && uploadData.uploads.length > 0) {
                const imageUrl = uploadData.uploads[0]?.url;
                if (imageUrl) {
                    let node = nodes.find(n => n.id === nodeId);
                    if (!node && !isNaN(Number(nodeId))) {
                        node = nodes.find(n => String(n.id) === String(nodeId));
                    }

                    if (!node) {
                        const saveImageNodes = nodes.filter(n =>
                            n.data.classType === 'SaveImage' ||
                            n.data.classType === 'PreviewImage' ||
                            n.data.classType === 'ImageOutput'
                        );
                        if (saveImageNodes.length > 0) {
                            node = saveImageNodes[saveImageNodes.length - 1];
                        }
                    }

                    if (node) {
                        const currentNode = node;
                        updateNodeData(currentNode.id, {
                            ...currentNode.data,
                            imageUrl,
                            imageUrls: uploadData.uploads.map(u => u.url),
                        });
                        imageCount += uploadData.uploads.length;

                        const parameters = extractWorkflowParameters(nodes, currentNode.id);

                        uploadData.uploads.forEach((upload) => {
                            galleryImages.push({
                                url: upload.url,
                                filename: upload.filename,
                                size: upload.size,
                                nodeId: currentNode.id,
                                nodeLabel: currentNode.data.label || currentNode.data.classType,
                                parameters,
                            });
                        });
                    } else {
                        const parameters = nodes.find(n => n.id === nodeId)
                            ? extractWorkflowParameters(nodes, nodeId)
                            : undefined;

                        uploadData.uploads.forEach((upload) => {
                            galleryImages.push({
                                url: upload.url,
                                filename: upload.filename,
                                size: upload.size,
                                nodeId,
                                nodeLabel: nodeId,
                                parameters,
                            });
                        });
                    }
                }
            }
        });

        if (galleryImages.length > 0) {
            let executionId = targetExecutionId;

            if (!executionId) {
                executionId = addExecution({
                    workflowName: undefined,
                    images: [],
                    promptId: promptId,
                    status: 'completed',
                    executionTime: executionTime,
                });
            }

            addImagesToExecution(executionId, galleryImages);
        }

        if (imageCount > 0) {
            toast.success(
                `Workflow executed successfully! ${imageCount} image${imageCount > 1 ? 's' : ''} saved to gallery.`,
                6000
            );
        } else {
            toast.success('Workflow executed successfully!', 4000);
        }
    }, [nodes, updateNodeData, addExecution, addImagesToExecution, toast]);

    const monitorTask = useCallback(async (taskId: string, targetExecutionId?: string) => {
        try {
            const polledResult = await apiClient.pollTaskStatus(
                taskId,
                3000,
                300,
                (status) => {
                    if (status.message) toast.info(status.message, 3000);
                }
            );

            const polledB2Uploads = polledResult.execution?.b2_uploads;
            const images = polledResult.images;

            if (polledB2Uploads) {
                await processExecutionImages(polledB2Uploads, polledResult.prompt_id, polledResult.execution?.execution_time, targetExecutionId);
            } else if (images && Array.isArray(images)) {
                const convertedUploads: Record<string, any> = {};
                images.forEach((img: any) => {
                    const nid = img.node_id || '9';
                    if (!convertedUploads[nid]) convertedUploads[nid] = { type: 'images', uploads: [] };
                    convertedUploads[nid].uploads.push(img);
                });
                await processExecutionImages(convertedUploads, polledResult.prompt_id, polledResult.execution?.execution_time, targetExecutionId);
            } else {
                toast.success('Task finished successfully!');
            }
        } catch (error) {
            console.error(`Task ${taskId} failed:`, error);
            toast.error(`Task failed: ${formatErrorMessage(error)}`);
        }
    }, [processExecutionImages, toast]);

    const handleExecute = useCallback(async () => {
        try {
            setIsExecuting(true);

            const visualWorkflow = {
                nodes: nodes.map((node) => ({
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

            const validation = validateWorkflow(visualWorkflow, {
                requireNodes: true,
                minNodes: 1,
                checkConnections: true,
            });

            if (!validation.valid) {
                toast.error(`Validation failed: ${validation.errors.map(e => e.message).join('. ')}`);
                setIsExecuting(false);
                return;
            }

            const result = await apiClient.executeWorkflow(visualWorkflow, true, true);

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
            const promptId = ('prompt_id' in taskResult && taskResult.prompt_id)
                || ('result' in taskResult && taskResult.result?.prompt_id)
                || undefined;
            const executionTime = executionData?.execution_time;

            if ('task_id' in taskResult && taskResult.task_id && executionStatus !== 'completed') {
                await monitorTask(taskResult.task_id);
            } else {
                // Immediate completion (cached or fast)
                if (executionStatus === 'completed' && b2Uploads) {
                    await processExecutionImages(b2Uploads, promptId, executionTime);
                } else if (executionStatus === 'completed') {
                    toast.success('Workflow executed successfully!');
                } else if (promptId) {
                    toast.info(`Workflow submitted. Prompt ID: ${promptId}`);
                }
            }
        } catch (error) {
            console.error('Execution error:', error);
            toast.error(`Execution failed: ${formatErrorMessage(error)}`);
        } finally {
            setIsExecuting(false);
        }
    }, [nodes, edges, setIsExecuting, toast, processExecutionImages, monitorTask]);

    const handleRunBatch = useCallback(async (batchData: any) => {
        try {
            if (!batchData || typeof batchData !== 'object') {
                throw new Error('Invalid batch data format.');
            }

            setIsExecuting(true);
            toast.info(`Starting batch execution...`);

            const visualWorkflow = {
                nodes: nodes.map((node) => ({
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

            const result = await apiClient.executeBatchWorkflow(visualWorkflow, batchData);
            toast.success(result.message);

            // Monitor all tasks concurrently
            // Monitor tasks with concurrency limit
            if (result.tasks && Array.isArray(result.tasks)) {
                // Create a single parent execution for this batch
                const batchExecutionId = addExecution({
                    workflowName: `Batch Run (${result.tasks.length} tasks)`,
                    images: [],
                    status: 'completed',
                    executionTime: 0,
                });

                const CONCURRENCY_LIMIT = 3;
                const tasks = result.tasks;
                const totalTasks = tasks.length;
                let completedCount = 0;

                // Track progress toast
                let progressToastId = toast.info(`Batch progress: 0/${totalTasks} tasks processed`, 10000);

                // Helper to chunk active promises
                const activePromises: Promise<void>[] = [];

                for (const task of tasks) {
                    // Create task promise
                    const p = monitorTask(task.task_id, batchExecutionId).then(() => {
                        completedCount++;
                        // Update progress
                        useToastStore.getState().removeToast(progressToastId);
                        progressToastId = useToastStore.getState().addToast(
                            `Batch progress: ${completedCount}/${totalTasks} tasks processed`,
                            'info',
                            10000
                        );

                        // Remove self from active pool when done
                        activePromises.splice(activePromises.indexOf(p), 1);
                    });

                    activePromises.push(p);

                    // If limit reached, wait for at least one to finish
                    if (activePromises.length >= CONCURRENCY_LIMIT) {
                        await Promise.race(activePromises);
                    }
                }

                // Wait for remaining
                await Promise.all(activePromises);

                useToastStore.getState().removeToast(progressToastId);
                toast.success("Batch processing complete!");
            }

        } catch (error) {
            console.error('Batch failed:', error);
            toast.error('Failed to process batch: ' + (error instanceof Error ? error.message : String(error)));
        } finally {
            setIsExecuting(false);
        }
    }, [nodes, edges, setIsExecuting, toast, monitorTask]);

    return {
        handleExecute,
        handleRunBatch,
        isExecuting
    };
};
