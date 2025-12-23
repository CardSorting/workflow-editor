import React, { useMemo, useState } from 'react';
import { useFlowStore } from '../stores/flowStore';
import { useGalleryStore } from '../stores/galleryStore';
import type { GalleryImage } from '../stores/galleryStore';
import { useWorkflowExecution } from '../hooks/useWorkflowExecution';
import { GenerateButton } from './ui/GenerateButton';
import {
    Zap,
    Grid,
    List,
    Wand2,
    RefreshCw,
    Type,
    Settings2,
    Box,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../routes/config';

export const BatchView: React.FC = () => {
    const { nodes } = useFlowStore();
    const navigate = useNavigate();

    // Hardcoded batch mode true for this view
    const batchMode = true;

    const [batchJson, setBatchJson] = useState('');
    const [batchStrategy, setBatchStrategy] = useState<'list' | 'grid'>('list');
    const [batchError, setBatchError] = useState<string | null>(null);

    const { handleExecute, handleRunBatch, isExecuting } = useWorkflowExecution();

    // Gallery state
    const executions = useGalleryStore((state) => state.executions);
    const images: GalleryImage[] = useMemo(() => {
        return executions
            .flatMap((e) => e.images)
            .sort((a, b) => new Date(b.executionDate).getTime() - new Date(a.executionDate).getTime())
            .slice(0, 20);
    }, [executions]);

    // Template options
    const templateOptions = useMemo(() => {
        // Find relevant nodes
        const ksampler = nodes.find(n => n.data.classType === 'KSampler');
        const positivePrompt = nodes.find(n =>
            n.id === '6' || // Standard ID
            n.data.label?.toLowerCase().includes('positive') ||
            n.data.classType === 'CLIPTextEncode'
        );
        const negativePrompt = nodes.find(n =>
            n.id === '7' || // Standard ID
            (n.data.label?.toLowerCase().includes('negative') && n.data.classType === 'CLIPTextEncode')
        );
        const sizeNode = nodes.find(n =>
            n.id === '5' || // Standard ID
            n.data.classType.includes('LatentImage')
        );

        const ksamplerId = ksampler?.id || "3";
        const posPromptId = positivePrompt?.id || "6";
        const negPromptId = negativePrompt?.id || "7";
        const sizeNodeId = sizeNode?.id || "5";

        const listTemplates = {
            seedSweep: `[\n  { "${ksamplerId}": { "seed": 1001 } }, \n  { "${ksamplerId}": { "seed": 1002 } }, \n  { "${ksamplerId}": { "seed": 1003 } } \n]`,
            promptVariations: `[\n  { \n    "${posPromptId}": { "text": "A majestic lion in the savannah, cinematic lighting, 8k" }, \n    "${negPromptId}": { "text": "blur, low quality, distorted, text" } \n }, \n  { \n    "${posPromptId}": { "text": "A futuristic city at night, neon lights, cyberpunk" }, \n    "${negPromptId}": { "text": "nature, trees, daylight" } \n } \n]`,
            fullProduction: `[\n  { \n    "${posPromptId}": { "text": "Cybernetic tiger, masterpiece, intricate detail" }, \n    "${ksamplerId}": { "steps": 25, "cfg": 7.5, "seed": 42 }, \n    "${sizeNodeId}": { "width": 1024, "height": 1024 } \n }, \n  { \n    "${posPromptId}": { "text": "Abstract oil painting, vibrant strokes" }, \n    "${ksamplerId}": { "steps": 20, "cfg": 8.0, "seed": 123 }, \n    "${sizeNodeId}": { "width": 1216, "height": 832 } \n } \n]`
        };

        const gridTemplates = {
            seedSweep: `{ \n  "${ksamplerId}": { \n    "seed": [1001, 1002, 1003]\n } \n } `,
            promptVariations: `{ \n  "${posPromptId}": { \n    "text": [\n      "Red dragon in caves", \n      "White dragon in mountains", \n      "Gold dragon in forest"\n]\n }, \n  "${negPromptId}": { \n    "text": ["cartoon, simple", "photorealistic"]\n } \n } `,
            fullProduction: `{ \n  "${posPromptId}": { \n    "text": ["Ancient temple inside a jungle", "Modern cyberpunk skyscraper"]\n }, \n  "${ksamplerId}": { \n    "steps": [20, 30]\n }, \n  "${sizeNodeId}": { \n    "width": [1024, 1216]\n } \n } `
        };

        return batchStrategy === 'list' ? listTemplates : gridTemplates;
    }, [nodes, batchStrategy]);

    const template = templateOptions.promptVariations;

    const handlePrettify = () => {
        try {
            const parsed = JSON.parse(batchJson);
            setBatchJson(JSON.stringify(parsed, null, 2));
            setBatchError(null);
        } catch (e) {
            setBatchError('Cannot format invalid JSON');
        }
    };

    const taskCount = useMemo(() => {
        if (!batchJson.trim()) return 0;
        try {
            const parsed = JSON.parse(batchJson);
            if (batchStrategy === 'list' && Array.isArray(parsed)) {
                return parsed.length;
            }
            if (batchStrategy === 'grid' && typeof parsed === 'object' && !Array.isArray(parsed)) {
                let total = 1;
                let hasGridValues = false;

                // Deep scan for arrays in the grid object
                Object.values(parsed).forEach((nodeData: any) => {
                    if (typeof nodeData === 'object' && nodeData !== null) {
                        Object.values(nodeData).forEach((val: any) => {
                            if (Array.isArray(val)) {
                                total *= val.length;
                                hasGridValues = true;
                            }
                        });
                    }
                });

                return hasGridValues ? total : (Object.keys(parsed).length > 0 ? 1 : 0);
            }
        } catch (e) {
            return 0;
        }
        return 0;
    }, [batchJson, batchStrategy]);

    const handleCopy = (text?: string) => {
        navigator.clipboard.writeText(text || template);
    };

    const applyTemplate = (type: keyof typeof templateOptions) => {
        setBatchJson(templateOptions[type]);
        setBatchError(null);
    };

    const onRunBatch = () => {
        setBatchError(null);
        if (!batchJson.trim()) {
            setBatchError('Please enter JSON data.');
            return;
        }

        try {
            const parsed = JSON.parse(batchJson);
            if (batchStrategy === 'list' && !Array.isArray(parsed)) {
                setBatchError('In "List" mode, input must be a JSON Array.');
                return;
            }
            if (batchStrategy === 'grid' && (Array.isArray(parsed) || typeof parsed !== 'object')) {
                setBatchError('In "Grid" mode, input must be a JSON Object.');
                return;
            }
            handleRunBatch(parsed);
        } catch (e) {
            setBatchError('Invalid JSON syntax.');
        }
    };

    return (
        <div className="flex-1 overflow-hidden bg-[#0a0a0c] flex flex-col">
            {/* Industrial Header */}
            <header className="flex items-center justify-between px-8 py-4 border-b border-white/5 bg-black/40 backdrop-blur-md">
                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-[0_0_15px_rgba(var(--primary-rgb),0.1)]">
                            <Zap className="w-6 h-6 fill-current" />
                        </div>
                        <div>
                            <h1 className="text-xl font-black tracking-tighter text-white uppercase italic">
                                Batch <span className="text-primary">Engine</span>
                            </h1>
                            <div className="flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                                <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-emerald-500/80">Core Systems Operational</span>
                            </div>
                        </div>
                    </div>

                    <div className="h-8 w-px bg-white/10" />

                    <div className="flex bg-black/50 p-1 rounded-lg border border-white/10">
                        <button
                            onClick={() => setBatchStrategy('list')}
                            className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-[9px] font-black uppercase tracking-widest transition-all ${batchStrategy === 'list'
                                ? 'bg-primary text-primary-foreground shadow-lg'
                                : 'text-white/40 hover:text-white hover:bg-white/5'
                                }`}
                        >
                            <List className="w-3.5 h-3.5" />
                            Sequential
                        </button>
                        <button
                            onClick={() => setBatchStrategy('grid')}
                            className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-[9px] font-black uppercase tracking-widest transition-all ${batchStrategy === 'grid'
                                ? 'bg-primary text-primary-foreground shadow-lg'
                                : 'text-white/40 hover:text-white hover:bg-white/5'
                                }`}
                        >
                            <Grid className="w-3.5 h-3.5" />
                            Grid Array
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate(ROUTES.EDITOR)}
                        className="text-[10px] font-bold text-white/40 hover:text-white transition-colors flex items-center gap-2 px-4 py-2 rounded-xl hover:bg-white/5 border border-transparent hover:border-white/10"
                    >
                        Exit Engine
                    </button>
                </div>
            </header>

            <div className="flex-1 flex overflow-hidden">
                {/* Main Editor Console */}
                <main className="flex-1 flex flex-col p-6 overflow-hidden">
                    <div className="flex-1 flex flex-col bg-[#050505] rounded-2xl border border-white/5 overflow-hidden shadow-2xl relative group">
                        {/* Terminal Decoration */}
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(var(--primary-rgb),0.03),transparent_70%)] pointer-events-none" />
                        <div className="absolute inset-x-0 top-0 h-10 bg-white/5 flex items-center justify-between px-6 border-b border-white/5">
                            <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full bg-red-500/20" />
                                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/20" />
                                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/20" />
                                <span className="ml-4 text-[9px] font-mono text-white/20 uppercase tracking-widest font-black">
                                    job_config.json
                                </span>
                            </div>
                            <div className="flex items-center gap-4">
                                <div className={`flex items-center gap-2 text-[9px] font-mono font-bold ${batchError ? 'text-red-500' : 'text-primary'}`}>
                                    {batchError ? 'SYNTAX ERROR' : `${taskCount} JOBS READY`}
                                </div>
                                <div className="h-4 w-px bg-white/10" />
                                <button
                                    onClick={handlePrettify}
                                    className="text-[9px] font-black uppercase tracking-widest text-white/40 hover:text-white transition-colors"
                                >
                                    Pretty Print
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 relative pt-10">
                            <div className="absolute left-0 top-10 bottom-0 w-12 bg-black/40 border-r border-white/5 flex flex-col items-center pt-6 pointer-events-none">
                                {[...Array(25)].map((_, i) => (
                                    <span key={i} className="text-[10px] font-mono text-white/10 leading-[1.8]">{i + 1}</span>
                                ))}
                            </div>
                            <textarea
                                value={batchJson}
                                onChange={(e) => {
                                    setBatchJson(e.target.value);
                                    setBatchError(null);
                                }}
                                placeholder={`// INJECT JSON WORKFLOW DATA\n// SYSTEM READY FOR INPUT...`}
                                className="w-full h-full pl-16 pr-8 py-6 bg-transparent text-sm font-mono leading-[1.8] resize-none focus:outline-none selection:bg-primary/20 text-primary/90 placeholder:text-white/5 relative z-10 scrollbar-hide"
                                spellCheck={false}
                            />
                        </div>

                        {/* Status Bar */}
                        <div className="h-10 bg-black border-t border-white/5 flex items-center justify-between px-6">
                            <div className="flex items-center gap-6">
                                <div className="flex items-center gap-2">
                                    <span className="text-[9px] font-mono text-white/30">LN</span>
                                    <span className="text-[9px] font-mono text-white/60">127</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[9px] font-mono text-white/30">COL</span>
                                    <span className="text-[9px] font-mono text-white/60">12</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[9px] font-mono text-white/30">UTF-8</span>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                                    <span className="text-[9px] font-mono text-primary/80 uppercase tracking-tighter">Connection Stable</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Execution Result Preview (Mini) */}
                    {images.length > 0 && (
                        <div className="mt-6 h-32 flex gap-4 overflow-x-auto pb-2 custom-scrollbar">
                            {images.map((img) => (
                                <div key={img.id} className="h-full aspect-square rounded-xl overflow-hidden bg-black/40 border border-white/5 shrink-0 group/img relative">
                                    <img src={img.url} className="w-full h-full object-cover grayscale opacity-50 group-hover/img:grayscale-0 group-hover/img:opacity-100 transition-all duration-500" />
                                    <div className="absolute inset-0 bg-primary/20 opacity-0 group-hover/img:opacity-100 transition-opacity" />
                                </div>
                            ))}
                            <button
                                onClick={() => navigate(ROUTES.GALLERY)}
                                className="h-full aspect-square rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center gap-2 text-white/20 hover:text-primary hover:border-primary/50 transition-all hover:bg-primary/5 shrink-0"
                            >
                                <Grid className="w-6 h-6" />
                                <span className="text-[8px] font-black uppercase tracking-widest">Full Gallery</span>
                            </button>
                        </div>
                    )}
                </main>

                {/* Right Sidebar - Control Deck */}
                <aside className="w-[380px] border-l border-white/5 bg-black/40 backdrop-blur-xl flex flex-col p-8 space-y-10">
                    <div className="space-y-6">
                        <header>
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary flex items-center gap-2">
                                <Zap className="w-3.5 h-3.5 fill-current" />
                                Launch Sequence
                            </h3>
                        </header>

                        <div className="p-6 rounded-2xl bg-gradient-to-br from-white/[0.03] to-transparent border border-white/5 space-y-4">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider">Estimated Load</span>
                                <span className="text-xs font-mono text-white">{taskCount > 0 ? `${taskCount * 30}s` : '0s'}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider">Memory Allocation</span>
                                <span className="text-xs font-mono text-white">Dynamic</span>
                            </div>

                            <div className="pt-2">
                                <GenerateButton
                                    isExecuting={isExecuting}
                                    batchMode={batchMode}
                                    onExecute={handleExecute}
                                    onRunBatch={onRunBatch}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <header className="flex items-center justify-between">
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 flex items-center gap-2">
                                <Wand2 className="w-3.5 h-3.5" />
                                System Blueprints
                            </h3>
                        </header>

                        <div className="grid grid-cols-1 gap-2.5">
                            {[
                                { id: 'seedSweep', label: 'Seed Sweep', icon: RefreshCw },
                                { id: 'promptVariations', label: 'Prompt Matrix', icon: Type },
                                { id: 'fullProduction', label: 'Production', icon: Settings2 }
                            ].map((t) => (
                                <button
                                    key={t.id}
                                    onClick={() => applyTemplate(t.id as any)}
                                    className="flex items-center gap-4 p-4 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-primary/10 hover:border-primary/30 transition-all group text-left"
                                >
                                    <div className="w-10 h-10 rounded-lg bg-black/40 flex items-center justify-center text-white/40 group-hover:text-primary transition-colors">
                                        <t.icon className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <span className="block text-[11px] font-bold text-white group-hover:text-primary transition-colors uppercase tracking-tight">{t.label}</span>
                                        <span className="block text-[9px] text-white/30">Load system template</span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-6 flex-1 flex flex-col min-h-0">
                        <header className="flex items-center justify-between">
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 flex items-center gap-2">
                                <Box className="w-3.5 h-3.5" />
                                Node Registry
                            </h3>
                        </header>

                        <div className="flex-1 bg-black/40 rounded-2xl border border-white/5 overflow-hidden flex flex-col min-h-0">
                            <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
                                {nodes.filter(n => n.data.classType).map(node => (
                                    <button
                                        key={node.id}
                                        onClick={() => handleCopy(node.id)}
                                        className="w-full flex items-center justify-between gap-3 p-3 rounded-xl hover:bg-white/5 transition-all group group/node"
                                    >
                                        <span className="text-[10px] font-mono text-white/40 group-hover:text-white transition-colors truncate">
                                            {node.data.label || node.data.classType}
                                        </span>
                                        <span className="h-5 px-2 rounded bg-white/5 text-[9px] font-mono text-white/20 flex items-center justify-center border border-white/5 group-hover:border-primary/30 group-hover:text-primary transition-all">
                                            {node.id}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </aside>
            </div>

            {/* Matrix/Scanline Overlays */}
            <div className="absolute inset-0 pointer-events-none opacity-[0.03] z-50 overflow-hidden">
                <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,118,0.06))] bg-[length:100%_2px,3px_100%]" />
            </div>
        </div>
    );
};
