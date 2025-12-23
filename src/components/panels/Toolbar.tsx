/**
 * Top toolbar with actions for the workflow editor
 */

import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Tooltip } from '../ui/Tooltip';
import { Play, Loader, Image as ImageIcon, HelpCircle, Home, Layout, Settings2 } from 'lucide-react';
import { useFlowStore } from '../../stores/flowStore';
import { useWorkflowExecution } from '../../hooks/useWorkflowExecution';
import { ROUTES } from '../../routes/config';

interface ToolbarProps {
  onShowShortcuts?: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({ onShowShortcuts }) => {
  const { nodes, viewMode, setViewMode } = useFlowStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { handleExecute, isExecuting } = useWorkflowExecution();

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
              onClick={() => navigate(ROUTES.HOME)}
              className="gap-1.5 hover:bg-accent/50 hover:scale-105 active:scale-95 transition-all duration-200 focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
              <Home className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
              <span className="font-medium hidden lg:inline">Templates</span>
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
                navigate(ROUTES.GALLERY);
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
    </div>
  );
};

