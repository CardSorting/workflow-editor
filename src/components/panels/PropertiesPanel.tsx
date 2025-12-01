/**
 * Right sidebar properties panel for editing node properties
 */

import React from 'react';
import { useFlowStore } from '../../stores/flowStore';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { NumericInput } from '../ui/NumericInput';
import type { ComfyNodeData, InputType } from '../../types/comfyui';

export const PropertiesPanel: React.FC = () => {
  const { selectedNode, updateNodeData } = useFlowStore();

  if (!selectedNode) {
    return (
      <div className="flex flex-col h-full bg-card border-l border-border">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center">
              <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold">Properties</h2>
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8 text-center">
          <div className="w-16 h-16 rounded-lg bg-muted flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-muted-foreground/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
            </svg>
          </div>
          <p className="text-sm font-medium mb-1">No node selected</p>
          <p className="text-xs">Click on a node to edit its properties</p>
        </div>
      </div>
    );
  }

  const { data } = selectedNode;
  const nodeData = data as ComfyNodeData;
  const { classType, inputs, nodeInfo } = nodeData;
  const required = (nodeInfo?.input?.required || {}) as Record<string, InputType>;
  const optional = (nodeInfo?.input?.optional || {}) as Record<string, InputType>;

  const handleInputChange = (key: string, value: string | number) => {
    updateNodeData(selectedNode.id, {
      inputs: {
        ...(inputs || {}),
        [key]: value,
      },
    });
  };

  const renderInput = (key: string, type: InputType, isOptional = false) => {
    // Skip inputs that are connections (handled by edges)
    const linkableTypes = ['MODEL', 'CLIP', 'VAE', 'CONDITIONING', 'LATENT', 'IMAGE', 'SAMPLES', 'MASK', 'CONTROLNET'];
    const typeStr = Array.isArray(type) ? type[0] : type;
    
    if (typeof typeStr === 'string' && linkableTypes.includes(typeStr.toUpperCase())) {
      return null; // Connection-based input, skip
    }

    const currentValue = String(inputs?.[key] ?? '');

    // Handle different input types
    if (Array.isArray(type) && type.length > 0) {
      const options = type[0];
      
      // If it's an array of strings, render as select
      if (Array.isArray(options)) {
        return (
          <div key={key} className="mb-4">
            <label className="block text-sm font-medium mb-1">
              {key}
              {isOptional && <span className="text-muted-foreground ml-1">(optional)</span>}
            </label>
            <Select
              value={currentValue}
              onChange={(e) => handleInputChange(key, e.target.value)}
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
      const numericTypeStr = type[0];
      if (typeof numericTypeStr === 'string' && (numericTypeStr === 'INT' || numericTypeStr === 'FLOAT')) {
        config = type[1] as { default?: number | string; min?: number; max?: number; step?: number };
        isNumericType = true;
      }
    } else if (typeof typeStr === 'object' && typeStr !== null && !Array.isArray(typeStr)) {
      // Format: {...config} directly (not an array)
      config = typeStr as { default?: number | string; min?: number; max?: number; step?: number };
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
        <div key={key} className="mb-4">
          <label className="block text-sm font-medium mb-1">
            {key}
            {isOptional && <span className="text-muted-foreground ml-1">(optional)</span>}
          </label>
          <NumericInput
            value={numValue}
            onChange={(value) => handleInputChange(key, value)}
            placeholder={config.default?.toString() || ''}
            min={safeMin}
            max={safeMax}
            step={step}
          />
          {safeMin !== undefined && safeMax !== undefined && (
            <span className="text-xs text-muted-foreground mt-1">
              Range: {safeMin} - {safeMax}
            </span>
          )}
        </div>
      );
    }

    // Default text input
    return (
      <div key={key} className="mb-4">
        <label className="block text-sm font-medium mb-1">
          {key}
          {isOptional && <span className="text-muted-foreground ml-1">(optional)</span>}
        </label>
        <Input
          type="text"
          value={currentValue}
          onChange={(e) => handleInputChange(key, e.target.value)}
          placeholder={`Enter ${key}...`}
        />
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-card border-l border-border">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center">
            <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold">Properties</h2>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-primary" />
          <p className="text-sm text-muted-foreground font-medium truncate">{classType}</p>
        </div>
      </div>

      {/* Properties Form */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Required inputs */}
        {Object.keys(required).length > 0 && (
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="h-px flex-1 bg-border" />
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Required
              </h3>
              <div className="h-px flex-1 bg-border" />
            </div>
            {Object.entries(required).map(([key, type]) => renderInput(key, type, false))}
          </div>
        )}

        {/* Optional inputs */}
        {Object.keys(optional).length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="h-px flex-1 bg-border" />
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Optional
              </h3>
              <div className="h-px flex-1 bg-border" />
            </div>
            {Object.entries(optional).map(([key, type]) => renderInput(key, type, true))}
          </div>
        )}

        {Object.keys(required).length === 0 && Object.keys(optional).length === 0 && (
          <div className="text-sm text-muted-foreground text-center py-12">
            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-muted-foreground/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
            </div>
            <p className="font-medium mb-1">No editable properties</p>
            <p className="text-xs">This node has no configurable properties</p>
          </div>
        )}
      </div>
    </div>
  );
};

