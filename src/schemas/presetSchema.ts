/**
 * Zod schema for preset form validation
 * Industry-standard schema-based validation with type safety
 */

import { z } from 'zod';
import type { VisualWorkflow } from '../types/comfyui';
import { validateWorkflow } from '../utils/workflowValidation';

/**
 * Tag validation schema
 * Validates individual tags: alphanumeric, spaces, hyphens, underscores, max 50 chars
 */
const tagSchema = z
  .string()
  .max(50, 'Tag must be 50 characters or less')
  .regex(
    /^[a-zA-Z0-9\s\-_]+$/,
    'Tag can only contain letters, numbers, spaces, hyphens, and underscores'
  )
  .refine((val) => val.trim().length > 0, 'Tag cannot be empty');

/**
 * Tags string validation (comma-separated)
 * Validates the entire tags string and individual tags
 */
const tagsStringSchema = z
  .string()
  .optional()
  .refine(
    (val) => {
      if (!val || val.trim().length === 0) return true;
      const tagArray = val
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      return tagArray.length <= 20;
    },
    { message: 'Maximum 20 tags allowed' }
  )
  .refine(
    (val) => {
      if (!val || val.trim().length === 0) return true;
      const tagArray = val
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      return tagArray.every((tag) => {
        const result = tagSchema.safeParse(tag);
        return result.success;
      });
    },
    { message: 'One or more tags contain invalid characters or are too long' }
  );

/**
 * Preset name validation schema
 * 3-200 characters, alphanumeric + spaces/hyphens/underscores
 */
const presetNameSchema = z
  .string()
  .min(1, 'Preset name is required')
  .min(3, 'Preset name must be at least 3 characters long')
  .max(200, 'Preset name must be less than 200 characters')
  .regex(
    /^[a-zA-Z0-9\s\-_]+$/,
    'Preset name can only contain letters, numbers, spaces, hyphens, and underscores'
  )
  .refine((val) => val.trim().length >= 3, {
    message: 'Preset name must be at least 3 characters after trimming',
  });

/**
 * Description validation schema
 * 10-2000 characters, required
 */
const descriptionSchema = z
  .string()
  .min(1, 'Description is required')
  .min(10, 'Description must be at least 10 characters long')
  .max(2000, 'Description must be less than 2000 characters')
  .refine((val) => val.trim().length >= 10, {
    message: 'Description must be at least 10 characters after trimming',
  });

/**
 * Difficulty level validation schema
 */
const difficultySchema = z.enum(['beginner', 'intermediate', 'advanced', 'expert'], {
  message: 'Invalid difficulty level',
});

/**
 * Workflow validation function
 * Validates workflow structure using our custom validator
 */
const workflowValidator = (workflow: VisualWorkflow | null | undefined): boolean => {
  if (!workflow) return false;
  const validation = validateWorkflow(workflow, {
    requireNodes: true,
    minNodes: 1,
    checkConnections: true,
  });
  return validation.valid;
};

/**
 * Main preset form schema
 * Combines all field validations with workflow validation
 */
export const presetFormSchema = z
  .object({
    name: presetNameSchema,
    description: descriptionSchema,
    tags: tagsStringSchema,
    difficulty: difficultySchema,
    isPublic: z.boolean(),
    workflow: z.custom<VisualWorkflow>().refine(workflowValidator, {
      message: 'Workflow is invalid. Please ensure it has at least one node and valid connections.',
    }),
  })
  .refine(
    () => {
      // Additional cross-field validation if needed
      return true;
    },
    {
      message: 'Form validation failed',
      path: ['root'], // This allows form-level errors
    }
  );

/**
 * Type inference from schema
 * Provides full TypeScript type safety
 */
export type PresetFormData = z.infer<typeof presetFormSchema>;

/**
 * Field error type for better error handling
 */
export type PresetFormFieldErrors = {
  name?: string[];
  description?: string[];
  tags?: string[];
  difficulty?: string[];
  workflow?: string[];
  root?: string[];
};

/**
 * Parse tags string into array
 */
export function parseTags(tagsString?: string): string[] {
  if (!tagsString || tagsString.trim().length === 0) return [];
  return tagsString
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

/**
 * Format Zod errors into field-specific error object
 */
export function formatZodErrors(
  error: z.ZodError
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  error.issues.forEach((issue) => {
    const path = issue.path.join('.');
    if (!fieldErrors[path]) {
      fieldErrors[path] = [];
    }
    fieldErrors[path].push(issue.message);
  });

  return fieldErrors;
}

/**
 * Validate preset form data
 * Returns validation result with errors
 */
export function validatePresetFormData(
  data: Partial<PresetFormData>
): {
  valid: boolean;
  errors: Record<string, string[]>;
  data?: PresetFormData;
} {
  const result = presetFormSchema.safeParse(data);

  if (result.success) {
    return {
      valid: true,
      errors: {},
      data: result.data,
    };
  }

  return {
    valid: false,
    errors: formatZodErrors(result.error),
  };
}

