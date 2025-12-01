/**
 * ParameterDisplay Component
 * 
 * Industry-standard component for displaying image generation parameters
 * with comprehensive metadata documentation and export capabilities.
 * 
 * Features:
 * - Organized parameter display with visual hierarchy
 * - Copy to clipboard functionality
 * - JSON export
 * - A1111-style format export
 * - Collapsible sections for better UX
 * - Search/filter within parameters
 */

import React, { useState, useCallback } from 'react';
import { 
  Copy, Check, ChevronDown, ChevronUp, 
  Settings, Search, X
} from 'lucide-react';
import { Button } from './ui/Button';
import type { ImageGenerationParameters } from '../utils/imageParameters';
import { 
  formatParametersForDisplay, 
  exportParametersAsJSON
} from '../utils/imageParameters';

interface ParameterDisplayProps {
  parameters?: ImageGenerationParameters;
  className?: string;
  defaultExpanded?: boolean;
  showExportButtons?: boolean;
}

export const ParameterDisplay: React.FC<ParameterDisplayProps> = ({
  parameters,
  className = '',
  defaultExpanded = false,
  showExportButtons = true,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Sync isExpanded with defaultExpanded prop changes
  React.useEffect(() => {
    setIsExpanded(defaultExpanded);
  }, [defaultExpanded]);

  const handleCopyField = useCallback(async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  }, []);

  const handleCopyAll = useCallback(async () => {
    if (!parameters) return;
    const content = exportParametersAsJSON(parameters, true);
    try {
      await navigator.clipboard.writeText(content);
      setCopiedField('all');
      setTimeout(() => setCopiedField(null), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  }, [parameters]);

  if (!parameters) {
    return (
      <div className={`text-sm text-muted-foreground ${className}`}>
        No generation parameters available
      </div>
    );
  }

  const formattedParams = formatParametersForDisplay(parameters);
  const filteredParams = Object.entries(formattedParams).filter(([key, value]) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return key.toLowerCase().includes(query) || value.toLowerCase().includes(query);
  });

  // Group parameters into logical sections
  const coreParams = filteredParams.filter(([key]) => 
    ['Prompt', 'Negative Prompt', 'Steps', 'CFG Scale', 'Sampler', 'Scheduler', 'Seed'].includes(key)
  );
  const dimensionParams = filteredParams.filter(([key]) => 
    ['Dimensions', 'Width', 'Height'].includes(key)
  );
  const modelParams = filteredParams.filter(([key]) => 
    ['Model', 'VAE', 'CLIP', 'Node Type', 'Node Label'].includes(key)
  );
  const advancedParams = filteredParams.filter(([key]) => 
    !coreParams.some(([k]) => k === key) && 
    !dimensionParams.some(([k]) => k === key) && 
    !modelParams.some(([k]) => k === key)
  );

  // Show only essential parameters in summary when collapsed
  const essentialParams = ['Prompt', 'Steps', 'CFG Scale', 'Sampler', 'Model', 'Seed'];
  const essentialCount = Object.keys(formattedParams).filter(key => 
    essentialParams.some(ep => key.includes(ep))
  ).length;

  return (
    <div className={`bg-transparent ${className}`}>
      {/* Simplified Header - Less Visual Weight */}
      <div 
        className="flex items-center justify-between py-2 cursor-pointer group"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          <Settings className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
          <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
            {isExpanded ? 'Hide' : 'Show'} Parameters
          </span>
          {!isExpanded && essentialCount > 0 && (
            <span className="text-[10px] text-muted-foreground/70">
              ({essentialCount} available)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isExpanded && showExportButtons && (
            <div className="flex items-center gap-1 mr-2" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopyAll();
                }}
                className="h-6 px-2 text-[10px]"
                title="Copy all"
              >
                {copiedField === 'all' ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </Button>
            </div>
          )}
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          )}
        </div>
      </div>

      {/* Content - Simplified Layout */}
      {isExpanded && (
        <div className="mt-2 space-y-3 border-t border-border/30 pt-3">
          {/* Search - Only show if many parameters */}
          {Object.keys(formattedParams).length > 8 && (
            <div className="relative mb-3">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 text-xs bg-muted/50 border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {/* Core Parameters - Most Important First */}
          {coreParams.length > 0 && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {coreParams.map(([key, value]) => (
                  <ParameterField
                    key={key}
                    label={key}
                    value={value}
                    onCopy={() => handleCopyField(key, value)}
                    copied={copiedField === key}
                    isPrompt={key === 'Prompt' || key === 'Negative Prompt'}
                    isEssential={essentialParams.some(ep => key.includes(ep))}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Model & Dimensions - Compact */}
          {(modelParams.length > 0 || dimensionParams.length > 0) && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 border-t border-border/20">
              {[...modelParams, ...dimensionParams].map(([key, value]) => (
                <ParameterField
                  key={key}
                  label={key}
                  value={value}
                  onCopy={() => handleCopyField(key, value)}
                  copied={copiedField === key}
                  compact={true}
                />
              ))}
            </div>
          )}

          {/* Advanced Parameters - Collapsible */}
          {advancedParams.length > 0 && (
            <details className="pt-1 border-t border-border/20">
              <summary className="text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground transition-colors py-1">
                Advanced ({advancedParams.length})
              </summary>
              <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {advancedParams.map(([key, value]) => (
                  <ParameterField
                    key={key}
                    label={key}
                    value={value}
                    onCopy={() => handleCopyField(key, value)}
                    copied={copiedField === key}
                    compact={true}
                  />
                ))}
              </div>
            </details>
          )}

          {/* Raw Parameters - Deeply Hidden */}
          {parameters.rawParameters && Object.keys(parameters.rawParameters).length > 0 && (
            <details className="pt-1 border-t border-border/20">
              <summary className="text-[10px] font-medium text-muted-foreground/70 cursor-pointer hover:text-muted-foreground transition-colors py-1">
                Raw JSON ({Object.keys(parameters.rawParameters).length})
              </summary>
              <div className="mt-1.5 p-2 bg-muted/20 rounded border border-border/30">
                <pre className="text-[10px] text-muted-foreground overflow-x-auto">
                  {exportParametersAsJSON(parameters.rawParameters, true)}
                </pre>
              </div>
            </details>
          )}

          {filteredParams.length === 0 && searchQuery && (
            <div className="text-center py-4 text-xs text-muted-foreground">
              No matches for "{searchQuery}"
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface ParameterFieldProps {
  label: string;
  value: string;
  onCopy: () => void;
  copied: boolean;
  isPrompt?: boolean;
  isEssential?: boolean;
  compact?: boolean;
}

const ParameterField: React.FC<ParameterFieldProps> = ({
  label,
  value,
  onCopy,
  copied,
  isPrompt = false,
  isEssential = false,
  compact = false,
}) => {
  if (compact) {
    return (
      <div className="group relative">
        <div className="flex items-center justify-between gap-1.5 p-1.5 bg-muted/20 rounded border border-border/30 hover:bg-muted/30 transition-colors">
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-medium text-muted-foreground truncate">{label}</div>
            <div className="text-xs text-foreground truncate">{value}</div>
          </div>
          <button
            onClick={onCopy}
            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-accent transition-all flex-shrink-0"
            title="Copy"
          >
            {copied ? (
              <Check className="w-3 h-3 text-primary" />
            ) : (
              <Copy className="w-3 h-3 text-muted-foreground" />
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative">
      <div className={`flex items-start justify-between gap-2 p-2 bg-muted/20 rounded-md border border-border/30 hover:bg-muted/30 hover:border-border/50 transition-colors ${isEssential ? 'bg-primary/5 border-primary/20' : ''}`}>
        <div className="flex-1 min-w-0">
          <div className={`text-xs font-medium mb-0.5 ${isEssential ? 'text-foreground' : 'text-muted-foreground'}`}>
            {label}
          </div>
          <div className={`text-sm text-foreground break-words ${isPrompt ? 'font-medium leading-relaxed' : ''}`}>
            {isPrompt && value.length > 80 ? (
              <details className="cursor-pointer">
                <summary className="hover:text-primary transition-colors line-clamp-2">
                  {value.substring(0, 80)}...
                </summary>
                <div className="mt-1.5 whitespace-pre-wrap text-xs">{value}</div>
              </details>
            ) : (
              <span className="break-words">{value}</span>
            )}
          </div>
        </div>
        <button
          onClick={onCopy}
          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-accent transition-all flex-shrink-0"
          title="Copy value"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-primary" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
          )}
        </button>
      </div>
    </div>
  );
};

