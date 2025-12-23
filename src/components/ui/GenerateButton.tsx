import React from 'react';
import { Button } from './Button';
import { Loader, Play, Zap } from 'lucide-react';

interface GenerateButtonProps {
    isExecuting: boolean;
    batchMode: boolean;
    onExecute: () => Promise<void>;
    onRunBatch: () => void;
}

export const GenerateButton: React.FC<GenerateButtonProps> = ({
    isExecuting,
    batchMode,
    onExecute,
    onRunBatch
}) => {
    return (
        <Button
            variant="default"
            size="lg"
            onClick={batchMode ? onRunBatch : onExecute}
            disabled={isExecuting}
            className={`w-full py-10 rounded-2xl text-xl font-black shadow-2xl transition-all relative overflow-hidden group border-none ${isExecuting
                ? 'bg-muted text-muted-foreground'
                : batchMode
                    ? 'bg-gradient-to-r from-primary to-indigo-600 hover:scale-[1.02] active:scale-[0.98]'
                    : 'bg-primary hover:bg-primary/90 text-primary-foreground hover:scale-[1.02] active:scale-[0.98]'
                }`}
        >
            <div className="z-10 flex items-center gap-4 tracking-tight">
                {isExecuting ? (
                    <>
                        <Loader className="w-7 h-7 animate-spin" />
                        <span>Manifesting...</span>
                    </>
                ) : (
                    <>
                        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center group-hover:bg-white/30 transition-colors">
                            {batchMode ? <Zap className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-1" />}
                        </div>
                        <span className="uppercase tracking-widest text-sm font-black">
                            {batchMode ? 'Run Batch Process' : 'Generate masterpiece'}
                        </span>
                    </>
                )}
            </div>
            {!isExecuting && (
                <>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-[1.5s] ease-in-out" />
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 blur-3xl -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-1000" />
                    <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-500/20 blur-3xl -ml-16 -mb-16 group-hover:scale-150 transition-transform duration-1000" />
                </>
            )}
        </Button>
    );
};
