/**
 * SavePresetModal with industry-standard form validation
 * Uses React Hook Form + Zod for type-safe, performant validation
 */

import React, { useMemo, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Save, AlertCircle } from 'lucide-react';
import { apiClient } from '../../services/api';
import { useFlowStore } from '../../stores/flowStore';
import type { VisualWorkflow } from '../../types/comfyui';
import { presetFormSchema, parseTags, type PresetFormData } from '../../schemas/presetSchema';
import { parseBackendErrors } from '../../utils/errorHandler';
import { FormField } from '../ui/FormField';
import { validateWorkflow } from '../../utils/workflowValidation';

interface SavePresetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export const SavePresetModal: React.FC<SavePresetModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const { nodes, edges } = useFlowStore();

  // Convert nodes/edges to workflow format
  const workflow = useMemo<VisualWorkflow>(() => {
    return {
      nodes: nodes.map((node) => {
        const nodeData = node.data;
        return {
          id: node.id,
          type: node.type || nodeData.classType,
          position: node.position,
          data: {
            classType: nodeData.classType,
            inputs: nodeData.inputs || {},
            label: nodeData.label,
          },
        };
      }),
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
  }, [nodes, edges]);

  // Initialize React Hook Form with Zod resolver
  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors, isSubmitting, isValid, isDirty },
    setError,
    clearErrors,
  } = useForm({
    resolver: zodResolver(presetFormSchema),
    mode: 'onChange', // Validate on change for real-time feedback
    defaultValues: {
      name: '',
      description: '',
      tags: '',
      difficulty: 'beginner' as const,
      isPublic: true,
      workflow,
    },
  });

  // Watch form values for character counts
  const descriptionValue = watch('description');

  // Update workflow in form when nodes/edges change
  useEffect(() => {
    if (isOpen) {
      // Validate workflow when it changes
      const workflowValidation = validateWorkflow(workflow, {
        requireNodes: true,
        minNodes: 1,
        checkConnections: true,
      });

      if (!workflowValidation.valid) {
        const workflowErrors = workflowValidation.errors.map((e) => e.message);
        setError('workflow', {
          type: 'manual',
          message: workflowErrors.join('. '),
        });
      } else {
        clearErrors('workflow');
      }

      // Update workflow value in form
      // Note: We need to trigger validation by setting the workflow
      // This is handled by the schema validation
    }
  }, [workflow, isOpen, setError, clearErrors]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      reset({
        name: '',
        description: '',
        tags: '',
        difficulty: 'beginner',
        isPublic: true,
        workflow,
      });
    }
  }, [isOpen, reset, workflow]);

  // Handle form submission
  const onSubmit = async (data: unknown) => {
    const formData = data as PresetFormData;
    try {
      const tagArray = parseTags(formData.tags);

      await apiClient.createPreset({
        name: formData.name.trim(),
        description: formData.description.trim(),
        workflow_json: formData.workflow,
        difficulty: formData.difficulty,
        is_public: formData.isPublic,
        tags: tagArray,
      });

      onSaved?.();
      onClose();
    } catch (err) {
      console.error('Failed to save preset:', err);

      // Parse backend validation errors
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosError = err as { response?: { data?: unknown } };
        const backendErrors = parseBackendErrors(axiosError.response?.data);

        // Set field errors from backend
        Object.entries(backendErrors).forEach(([field, messages]) => {
          if (field === 'root' || field === 'workflow') {
            setError('root', {
              type: 'server',
              message: messages.join('. '),
            });
          } else {
            const fieldName = field as keyof PresetFormData;
            setError(fieldName, {
              type: 'server',
              message: messages.join('. '),
            });
          }
        });
      } else {
        setError('root', {
          type: 'manual',
          message: 'Failed to save preset. Please try again.',
        });
      }
    }
  };

  if (!isOpen) return null;

  // Get workflow validation warnings
  const workflowValidation = validateWorkflow(workflow, {
    requireNodes: true,
    minNodes: 1,
    checkConnections: true,
  });
  const warnings = workflowValidation.warnings.map((w) => w.message);

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preset-modal-title"
    >
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 id="preset-modal-title" className="text-2xl font-bold text-gray-800">
            Save as Preset
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
            aria-label="Close dialog"
          >
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="p-6 space-y-4">
            {/* Form-level error */}
            {errors.root && (
              <div
                role="alert"
                aria-live="polite"
                className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded flex items-start gap-2"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errors.root.message}</span>
              </div>
            )}

            {/* Warnings */}
            {warnings.length > 0 && (
              <div
                role="alert"
                aria-live="polite"
                className="bg-yellow-50 border border-yellow-200 text-yellow-800 px-4 py-3 rounded"
              >
                <div className="font-semibold mb-1">Warnings:</div>
                <ul className="list-disc list-inside space-y-1">
                  {warnings.map((warning, idx) => (
                    <li key={idx} className="text-sm">
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Workflow errors */}
            {errors.workflow && (
              <div
                role="alert"
                aria-live="polite"
                className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded"
              >
                <div className="font-semibold mb-1">Workflow Errors:</div>
                <div className="text-sm">{errors.workflow.message}</div>
              </div>
            )}

            {/* Name field */}
            <FormField
              label="Preset Name"
              name="name"
              required
              error={errors.name?.message}
              helpText="Choose a descriptive name for your preset"
            >
              <input
                type="text"
                {...register('name')}
                placeholder="My Awesome Workflow"
                disabled={isSubmitting}
                autoComplete="off"
              />
            </FormField>

            {/* Description field */}
            <FormField
              label="Description"
              name="description"
              required
              error={errors.description?.message}
              characterCount={{
                current: descriptionValue?.length || 0,
                max: 2000,
              }}
              helpText="Describe what this workflow does and how to use it"
            >
              <textarea
                {...register('description')}
                rows={4}
                placeholder="Describe what this workflow does and how to use it..."
                disabled={isSubmitting}
              />
            </FormField>

            {/* Difficulty field */}
            <FormField
              label="Difficulty Level"
              name="difficulty"
              error={errors.difficulty?.message}
              helpText="Select the difficulty level for this preset"
            >
              <Controller
                name="difficulty"
                control={control}
                render={({ field }) => (
                  <select {...field} disabled={isSubmitting}>
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                    <option value="expert">Expert</option>
                  </select>
                )}
              />
            </FormField>

            {/* Tags field */}
            <FormField
              label="Tags"
              name="tags"
              error={errors.tags?.message}
              helpText="Add comma-separated tags to help others find your preset (max 20 tags)"
            >
              <input
                type="text"
                {...register('tags')}
                placeholder="portrait, anime, high-detail"
                disabled={isSubmitting}
                autoComplete="off"
              />
            </FormField>

            {/* Public checkbox */}
            <div className="flex items-center">
              <Controller
                name="isPublic"
                control={control}
                render={({ field }) => (
                  <input
                    type="checkbox"
                    id="isPublic"
                    checked={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={isSubmitting}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                )}
              />
              <label htmlFor="isPublic" className="ml-2 text-sm text-gray-700">
                Make this preset public (others can see and use it)
              </label>
            </div>

            {/* Info box */}
            <div className="bg-blue-50 border border-blue-200 px-4 py-3 rounded">
              <p className="text-sm text-blue-800">
                <strong>Note:</strong> Your current workflow has {nodes.length} node
                {nodes.length !== 1 ? 's' : ''} and will be saved exactly as it appears.
              </p>
            </div>
          </div>

          {/* Form actions */}
          <div className="flex items-center justify-end gap-3 p-6 border-t bg-gray-50">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isValid || !isDirty}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-busy={isSubmitting}
            >
              <Save size={18} />
              {isSubmitting ? 'Saving...' : 'Save Preset'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
