/**
 * Custom ComfyUI-style node component for React Flow
 */

import React from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { clsx } from 'clsx';
import { useFlowStore } from '../../stores/flowStore';
import { useCheckpointModal } from '../../contexts/CheckpointModalContext';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import { Select } from '../ui/Select';
import { NumericInput } from '../ui/NumericInput';
import type { ComfyNodeData, InputType } from '../../types/comfyui';

// React Flow v12: NodeProps<T> requires T to extend Node<TData>
// We create a type that satisfies the constraint by extending Node with our data type
type ComfyNodeType = Node<ComfyNodeData, 'comfyNode'>;

type ComfyNodeProps = NodeProps<ComfyNodeType>;

const getNodeTypeInfo = (classType: string) => {
  const typeLower = classType.toLowerCase();
  
  if (typeLower.includes('loader') || typeLower.includes('load')) {
    return {
      color: 'bg-blue-600',
      borderColor: 'border-blue-400',
      accentColor: 'bg-blue-100',
      textColor: 'text-blue-700',
      icon: '📦',
      category: 'Loader',
    };
  }
  if (typeLower.includes('sampler')) {
    return {
      color: 'bg-purple-600',
      borderColor: 'border-purple-400',
      accentColor: 'bg-purple-100',
      textColor: 'text-purple-700',
      icon: '🎲',
      category: 'Sampler',
    };
  }
  if (typeLower.includes('clip')) {
    return {
      color: 'bg-green-600',
      borderColor: 'border-green-400',
      accentColor: 'bg-green-100',
      textColor: 'text-green-700',
      icon: '📝',
      category: 'CLIP',
    };
  }
  if (typeLower.includes('vae')) {
    return {
      color: 'bg-orange-600',
      borderColor: 'border-orange-400',
      accentColor: 'bg-orange-100',
      textColor: 'text-orange-700',
      icon: '🔧',
      category: 'VAE',
    };
  }
  if (typeLower.includes('image') && !typeLower.includes('save')) {
    return {
      color: 'bg-pink-600',
      borderColor: 'border-pink-400',
      accentColor: 'bg-pink-100',
      textColor: 'text-pink-700',
      icon: '🖼️',
      category: 'Image',
    };
  }
  if (typeLower.includes('save')) {
    return {
      color: 'bg-red-600',
      borderColor: 'border-red-400',
      accentColor: 'bg-red-100',
      textColor: 'text-red-700',
      icon: '💾',
      category: 'Output',
    };
  }
  if (typeLower.includes('encode') || typeLower.includes('decode')) {
    return {
      color: 'bg-cyan-600',
      borderColor: 'border-cyan-400',
      accentColor: 'bg-cyan-100',
      textColor: 'text-cyan-700',
      icon: '🔄',
      category: 'Transform',
    };
  }
  if (typeLower.includes('upscale') || typeLower.includes('scale')) {
    return {
      color: 'bg-indigo-600',
      borderColor: 'border-indigo-400',
      accentColor: 'bg-indigo-100',
      textColor: 'text-indigo-700',
      icon: '⬆️',
      category: 'Upscale',
    };
  }
  
  return {
    color: 'bg-gray-600',
    borderColor: 'border-gray-400',
    accentColor: 'bg-gray-100',
    textColor: 'text-gray-700',
    icon: '⚙️',
    category: 'Other',
  };
};

const getHandleType = (inputType: InputType): string => {
  const typeStr = Array.isArray(inputType) ? inputType[0] : inputType;
  if (typeof typeStr === 'string') {
    return typeStr.toUpperCase();
  }
  return 'UNKNOWN';
};

const getHandleColor = (handleType: string): string => {
  const colors: Record<string, string> = {
    MODEL: 'bg-purple-400',
    CLIP: 'bg-green-400',
    VAE: 'bg-orange-400',
    CONDITIONING: 'bg-yellow-400',
    LATENT: 'bg-pink-400',
    IMAGE: 'bg-blue-400',
    MASK: 'bg-gray-400',
  };
  return colors[handleType] || 'bg-gray-300';
};

export const ComfyNode: React.FC<ComfyNodeProps> = ({ data, selected, id }) => {
  const { classType, label, inputs, imageUrl, imageUrls } = data;
  const nodeTypeInfo = data.nodeInfo;
  const { updateNodeData } = useFlowStore();
  const { openModal } = useCheckpointModal();
  const required = nodeTypeInfo?.input?.required || {};
  const optional = nodeTypeInfo?.input?.optional || {};
  const outputs: string[] = nodeTypeInfo?.output_name || nodeTypeInfo?.output || [];

  // Determine which inputs are connections (not primitives)
  const linkableTypes = ['MODEL', 'CLIP', 'VAE', 'CONDITIONING', 'LATENT', 'IMAGE', 'SAMPLES', 'MASK', 'CONTROLNET'];
  const inputHandles = Object.entries(required).filter(([, type]) => {
    const typeStr = Array.isArray(type) ? type[0] : type;
    return typeof typeStr === 'string' && linkableTypes.includes(typeStr.toUpperCase());
  });

  // Get editable properties (non-connection inputs)
  const editableRequired = Object.entries(required).filter(([, type]) => {
    const typeStr = Array.isArray(type) ? type[0] : type;
    return typeof typeStr === 'string' && !linkableTypes.includes(typeStr.toUpperCase());
  });

  const editableOptional = Object.entries(optional).filter(([, type]) => {
    // Handle array of options (e.g., [["option1", "option2"]])
    if (Array.isArray(type) && type.length > 0) {
      const firstElement = type[0];
      // If first element is an array, it's an array of string options (not a connection type)
      if (Array.isArray(firstElement)) {
        return true; // This is an array of options, so it's editable
      }
      // If first element is a string, check if it's a connection type
      if (typeof firstElement === 'string') {
        return !linkableTypes.includes(firstElement.toUpperCase());
      }
    }
    // Handle non-array types
    const typeStr = typeof type === 'string' ? type : String(type);
    return typeof typeStr === 'string' && !linkableTypes.includes(typeStr.toUpperCase());
  });

  const typeInfo = getNodeTypeInfo(classType);

  // Calculate dynamic width based on content
  const totalProperties = editableRequired.length + editableOptional.length;
  const hasManyProperties = totalProperties > 3;
  const hasManyHandles = inputHandles.length + outputs.length > 4;
  
  // Calculate dynamic width based on content
  const allInputs = [...editableRequired, ...editableOptional];
  const maxContentLength = Math.max(
    ...allInputs.map(([key]) => {
      const value = String(inputs?.[key] ?? '');
      return Math.max(key.length, value.length);
    }),
    0
  );
  
  // Base width on content, but with reasonable limits
  const contentBasedWidth = Math.max(260, Math.min(maxContentLength * 8 + 40, 450));
  
  const getNodeWidth = () => {
    if (hasManyProperties) {
      return 'min-w-[300px]';
    } else if (totalProperties > 0 || hasManyHandles) {
      return 'min-w-[260px]';
    } else {
      return 'min-w-[220px]';
    }
  };
  
  const getNodeMaxWidth = () => {
    if (hasManyProperties) {
      return Math.max(360, contentBasedWidth);
    } else if (totalProperties > 0 || hasManyHandles) {
      return Math.max(320, contentBasedWidth);
    } else {
      return Math.max(280, contentBasedWidth);
    }
  };

  const handleInputChange = (key: string, value: string | number) => {
    updateNodeData(id, {
      inputs: {
        ...(inputs || {}),
        [key]: value,
      },
    });
  };

  const renderInlineInput = (key: string, type: InputType, isOptional = false) => {
    const currentValue = String(inputs?.[key] ?? '');
    
    // Calculate dynamic width based on content and label - allows expansion for longer text
    const calculateWidth = () => {
      const labelLength = key.length;
      const valueLength = currentValue.length;
      // Base width on label, but expand significantly for longer values
      const minWidth = Math.max(140, labelLength * 8);
      // For text inputs, expand more aggressively to show content
      const contentWidth = valueLength > 0 
        ? Math.max(valueLength * 7 + 20, minWidth) // Add padding for longer text
        : minWidth;
      // Allow up to 350px for very long text, but let it expand
      return Math.min(contentWidth, 350);
    };

    const dynamicWidth = calculateWidth();
    
    // Calculate rows for textarea based on content length and width
    const calculateRows = (text: string, width: number) => {
      // Approximate characters per line based on width (roughly 8-10px per character)
      const charsPerLine = Math.max(10, Math.floor(width / 8));
      const lines = Math.ceil(text.length / charsPerLine);
      // Minimum 1 row, max 6 rows for reasonable display
      return Math.max(1, Math.min(lines, 6));
    };
    
    // Use textarea for text inputs longer than 30 characters or if they would benefit from wrapping
    const shouldUseTextarea = (text: string) => {
      return text.length > 30 || text.includes('\n');
    };

    // Handle different input types
    if (Array.isArray(type) && type.length > 0) {
      const options = type[0];
      if (Array.isArray(options)) {
        return (
          <div key={key} className="mb-2" style={{ minWidth: `${dynamicWidth}px`, flex: '1 1 auto' }}>
            <label className="block text-sm font-medium mb-1.5 text-foreground whitespace-nowrap">
              {key}
              {isOptional && <span className="text-muted-foreground/70 ml-1.5 text-xs">(opt)</span>}
            </label>
            <Select
              value={currentValue}
              onChange={(e) => handleInputChange(key, e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onKeyUp={(e) => e.stopPropagation()}
              className="h-8 text-sm px-3 w-full"
            >
              <option value="">Select...</option>
              {options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </div>
        );
      }
    }

    // Check for numeric types - can be ["INT", {...config}] or ["FLOAT", {...config}] or just {...config}
    let config: { default?: number | string; min?: number; max?: number; step?: number } | null = null;
    let isNumericType = false;
    
    if (Array.isArray(type) && type.length === 2) {
      // Format: ["INT", {...config}] or ["FLOAT", {...config}]
      const typeStr = type[0];
      if (typeof typeStr === 'string' && (typeStr === 'INT' || typeStr === 'FLOAT')) {
        config = type[1] as { default?: number | string; min?: number; max?: number; step?: number };
        isNumericType = true;
      }
    } else if (typeof (Array.isArray(type) ? type[0] : type) === 'object' && (Array.isArray(type) ? type[0] : type) !== null) {
      // Format: {...config} directly
      config = (Array.isArray(type) ? type[0] : type) as { default?: number | string; min?: number; max?: number; step?: number };
      // Check if it has min/max to determine if it's numeric
      isNumericType = (config.min !== undefined || config.max !== undefined);
    }
    
    if (config && isNumericType) {
      // Use NumericInput for all numeric fields (INT/FLOAT or config with min/max)
      const numValue = typeof inputs?.[key] === 'number' ? inputs[key] : parseFloat(currentValue) || (config.default as number) || 0;
      const step = config.step ?? 1; // Default step to 1 if not provided
      
      // Apply safety limits to prevent crashes
      // Override max values for critical fields that can cause memory issues
      const safeMin = config.min;
      let safeMax = config.max;
      const keyLower = key.toLowerCase();
      
      if (keyLower === 'cfg' || keyLower === 'cfg_scale') {
        // CFG scale: limit to 20 to prevent instability (backend also limits to 20)
        safeMax = Math.min(safeMax ?? 100, 20);
      } else if (keyLower === 'width' || keyLower === 'height') {
        // Image dimensions: limit to 2048 to prevent memory crashes (backend limits to 2048)
        safeMax = Math.min(safeMax ?? 8192, 2048);
      } else if (keyLower === 'steps') {
        // Steps: limit to 100 to prevent excessive computation (backend limits to 100)
        safeMax = Math.min(safeMax ?? 10000, 100);
      }
      
      return (
        <div key={key} className="mb-2" style={{ minWidth: `${Math.max(120, dynamicWidth)}px`, flex: '1 1 auto' }}>
            <label className="block text-sm font-medium mb-1.5 text-foreground whitespace-nowrap">
              {key}
              {isOptional && <span className="text-muted-foreground/70 ml-1.5 text-xs">(opt)</span>}
              {safeMin !== undefined && safeMax !== undefined && (
                <span className="text-muted-foreground/60 ml-2 text-xs">({safeMin}-{safeMax})</span>
              )}
            </label>
          <NumericInput
            value={numValue}
            onChange={(value) => handleInputChange(key, value)}
            placeholder={config.default?.toString() || ''}
            min={safeMin}
            max={safeMax}
            step={step}
            compact={true}
            className="h-8 text-sm px-3 w-full"
          />
        </div>
      );
    }

    // Check if this is a checkpoint name field
    const isCheckpointField = key === 'ckpt_name' && classType === 'CheckpointLoaderSimple';
    
    // Default text input
    const textValueLength = currentValue.length;
    const useTextarea = shouldUseTextarea(currentValue);
    const rows = useTextarea ? calculateRows(currentValue, dynamicWidth) : undefined;
    
    return (
      <div key={key} className="mb-2" style={{ minWidth: `${dynamicWidth}px`, flex: '1 1 auto' }}>
        <label className="block text-sm font-medium mb-1.5 text-foreground whitespace-nowrap">
          {key}
          {isOptional && <span className="text-muted-foreground/70 ml-1.5 text-xs">(opt)</span>}
        </label>
        {isCheckpointField ? (
          <div
            onClick={(e) => {
              e.stopPropagation();
              openModal((checkpoint) => {
                handleInputChange(key, checkpoint);
              }, currentValue);
            }}
            className="h-8 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm cursor-pointer hover:border-primary hover:bg-muted/50 transition-colors flex items-center justify-between"
          >
            <span className={currentValue ? 'text-foreground' : 'text-muted-foreground'}>
              {currentValue || 'Click to select checkpoint...'}
            </span>
            <span className="text-muted-foreground text-xs">▼</span>
          </div>
        ) : useTextarea ? (
          <Textarea
            value={currentValue}
            onChange={(e) => {
              handleInputChange(key, e.target.value);
              // Auto-resize textarea
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 150)}px`;
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onKeyUp={(e) => e.stopPropagation()}
            placeholder={`Enter ${key}...`}
            className="text-sm px-3 py-2 w-full min-h-9"
            rows={rows}
            style={{ height: 'auto', maxHeight: '140px', overflowY: 'auto' }}
            onInput={(e) => {
              // Auto-resize on input
              const target = e.target as HTMLTextAreaElement;
              target.style.height = 'auto';
              target.style.height = `${Math.min(target.scrollHeight, 150)}px`;
            }}
          />
        ) : (
          <Input
            type="text"
            value={currentValue}
            onChange={(e) => handleInputChange(key, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onKeyUp={(e) => e.stopPropagation()}
            placeholder={`Enter ${key}...`}
            className="h-8 text-base px-3 w-full"
            size={Math.max(15, Math.min(textValueLength + 2, 45))}
          />
        )}
      </div>
    );
  };

  return (
    <div
      className={clsx(
        'bg-card rounded-xl border w-auto shadow-sm relative overflow-hidden',
        getNodeWidth(),
        selected 
          ? clsx('border-primary border-2 shadow-lg ring-1 ring-primary/30') 
          : clsx(typeInfo.borderColor, 'border')
      )}
      style={{ 
        maxWidth: `${getNodeMaxWidth()}px`,
        zIndex: selected ? 11 : 10, // Ensure nodes render above edges
        transition: 'all 0.2s ease',
      }}
      title={nodeTypeInfo?.description || classType}
    >
      {/* Header with type indicator */}
      <div className={clsx('px-4 py-3 rounded-t-xl text-white text-base font-semibold relative', typeInfo.color)}>
        <div className="flex items-center gap-2.5">
          <span className="text-lg leading-none">{typeInfo.icon}</span>
          <span className="truncate flex-1 text-sm font-semibold">{label}</span>
          <span className={clsx('text-xs px-2 py-0.5 rounded-md font-medium', typeInfo.accentColor, typeInfo.textColor)}>
            {typeInfo.category}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="px-4 py-3 space-y-2 bg-card">
        {/* Input Handles */}
        {inputHandles.map(([name, type]) => {
          const handleType = getHandleType(type);
          const handleColor = getHandleColor(handleType);
          
          return (
            <div 
              key={name} 
              className="flex items-center gap-2.5 py-1.5 text-sm group relative"
              title={`${name} (${handleType})`}
            >
              <Handle
                type="target"
                position={Position.Left}
                id={name}
                className={clsx('!w-3.5 !h-3.5 !border-[1.5px] !border-white !rounded-full', handleColor, 'shadow-sm hover:!scale-110 transition-transform')}
                style={{ 
                  top: '50%',
                  transform: 'translateY(-50%)',
                  left: '-10px',
                }}
              />
              <span className="text-foreground text-sm font-medium truncate flex-1">
                {name}
              </span>
              <span className="text-xs text-muted-foreground/70 opacity-0 group-hover:opacity-100 transition-opacity">
                {handleType}
              </span>
            </div>
          );
        })}

        {/* Editable Properties - Responsive flex layout that wraps */}
        {(editableRequired.length > 0 || editableOptional.length > 0) && (
          <div className="pt-3 border-t border-border/40 mt-3">
            {editableRequired.length > 0 && (
              <div className="flex flex-wrap gap-3 items-start">
                {editableRequired.map(([key, type]) => renderInlineInput(key, type, false))}
              </div>
            )}
            {editableOptional.length > 0 && (
              <div className="flex flex-wrap gap-3 items-start pt-3 mt-3 border-t border-border/30">
                {editableOptional.map(([key, type]) => renderInlineInput(key, type, true))}
              </div>
            )}
          </div>
        )}

        {/* Output Handles */}
        {outputs.length > 0 && (
          <div className="pt-3 border-t border-border/40 mt-3">
            {outputs.map((outputName, index) => {
              const handleColor = getHandleColor(outputName);
              
              return (
                <div 
                  key={index} 
                  className="flex items-center justify-end gap-2.5 py-1.5 text-sm group relative"
                  title={`${outputName} output`}
                >
                  <span className="text-muted-foreground/70 text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                    OUT
                  </span>
                  <span className="text-foreground text-sm font-medium truncate flex-1 text-right">
                    {outputName}
                  </span>
                  <Handle
                    type="source"
                    position={Position.Right}
                    id={`output_${index}`}
                    className={clsx('!w-3.5 !h-3.5 !border-[1.5px] !border-white !rounded-full', handleColor, 'shadow-sm hover:!scale-110 transition-transform')}
                    style={{ 
                      top: '50%',
                      transform: 'translateY(-50%)',
                      right: '-10px',
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Show count if no explicit handles */}
        {inputHandles.length === 0 && outputs.length === 0 && editableRequired.length === 0 && editableOptional.length === 0 && (
          <div className="text-sm text-muted-foreground text-center py-3">
            {classType}
          </div>
        )}

        {/* Display images if available */}
        {(imageUrl || (imageUrls && imageUrls.length > 0)) && (
          <div className="pt-3 border-t border-border/40 mt-3">
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground mb-2">Generated Images</div>
              <div className="grid gap-2">
                {imageUrls && imageUrls.length > 1 ? (
                  // Show all images if multiple
                  imageUrls.map((url, idx) => (
                    <div key={idx} className="relative rounded-lg overflow-hidden border border-border bg-muted">
                      <img
                        src={url}
                        alt={`Generated image ${idx + 1}`}
                        className="w-full h-auto object-contain max-h-64"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                  ))
                ) : (
                  // Show single image
                  <div className="relative rounded-lg overflow-hidden border border-border bg-muted">
                    <img
                      src={imageUrl || (imageUrls && imageUrls[0])}
                      alt="Generated image"
                      className="w-full h-auto object-contain max-h-64"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

