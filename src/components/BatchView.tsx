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
    AlertCircle,
    Check,
    Copy,
    Wand2,
    RefreshCw,
    Type,
    Settings2,
    Box,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const BatchView: React.FC = () => {
    const { nodes } = useFlowStore();
    const navigate = useNavigate();

    // Hardcoded batch mode true for this view
    const batchMode = true;

    const [batchJson, setBatchJson] = useState('');
    const [batchStrategy, setBatchStrategy] = useState<'list' | 'grid'>('list');
    const [copied, setCopied] = useState(false);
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
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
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
        <div className="flex-1 overflow-y-auto bg-background/30 backdrop-blur-sm p-4 lg:p-8">
            <div className="max-w-[1400px] mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                <header className="flex items-center justify-between">
                    <div>
                        <h1 className="text-4xl font-black tracking-tight text-foreground flex items-center gap-3">
                            <Zap className="w-8 h-8 text-primary fill-current" />
                            Batch <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-indigo-600">Engine</span>
                        </h1>
                        <p className="text-muted-foreground mt-2">Execute extensive workflows with automated variations</p>
                    </div>
                    <button
                        onClick={() => navigate('/editor')}
                        className="text-sm font-bold text-muted-foreground hover:text-primary transition-colors flex items-center gap-2"
                    >
                        Return to Standard Mode
                    </button>
                </header>

                <div className="p-1 rounded-[2.5rem] bg-gradient-to-br from-primary/30 to-indigo-600/30">
                    <div className="p-8 bg-black/40 backdrop-blur-xl rounded-[2.4rem] border border-white/5 shadow-2xl relative overflow-hidden group/batch">
                        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />

                        <div className="relative space-y-8">
                            {/* Hub Header */}
                            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                                <div className="flex items-center gap-5">
                                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-primary/20 ring-4 ring-black/20">
                                        <Zap className="w-8 h-8 fill-current" />
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-black text-white tracking-tight">Batch Engine</h3>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                                            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">System Ready</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex bg-black/40 p-1.5 rounded-xl border border-white/5 backdrop-blur-md self-start md:self-auto">
                                    <button
                                        onClick={() => setBatchStrategy('list')}
                                        className={`flex items-center gap-2.5 px-6 py-3 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${batchStrategy === 'list'
                                                ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25 scale-100'
                                                : 'text-white/60 hover:text-white hover:bg-white/5'
                                            }`}
                                    >
                                        <List className="w-4 h-4" />
                                        Sequential
                                    </button>
                                    <button
                                        onClick={() => setBatchStrategy('grid')}
                                        className={`flex items-center gap-2.5 px-6 py-3 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${batchStrategy === 'grid'
                                                ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25 scale-100'
                                                : 'text-white/60 hover:text-white hover:bg-white/5'
                                            }`}
                                    >
                                        <Grid className="w-4 h-4" />
                                        Grid Array
                                    </button>
                                </div>
                            </div>

                            <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                                {/* Editor Section (8 cols) */}
                                <div className="lg:col-span-8 space-y-4">
                                    <div className="flex items-center justify-between px-1">
                                        <div className="flex items-center gap-3">
                                            <div className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center gap-2 border transition-colors ${batchError
                                                    ? 'bg-red-500/10 text-red-500 border-red-500/20'
                                                    : taskCount > 0
                                                        ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                                        : 'bg-white/5 text-white/50 border-transparent'
                                                }`}>
                                                {batchError ? (
                                                    <>
                                                        <AlertCircle className="w-3.5 h-3.5" />
                                                        Invalid Syntax
                                                    </>
                                                ) : (
                                                    <>
                                                        <Check className="w-3.5 h-3.5" />
                                                        {taskCount} {taskCount === 1 ? 'Job' : 'Jobs'} Scheduled
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={handlePrettify}
                                                className="h-8 px-3 rounded-md bg-white/5 hover:bg-white/10 text-[10px] font-bold uppercase tracking-wider text-white/60 hover:text-primary transition-colors border border-white/5"
                                            >
                                                Format
                                            </button>
                                            <button
                                                onClick={() => handleCopy()}
                                                className="h-8 px-3 rounded-md bg-white/5 hover:bg-white/10 text-[10px] font-bold uppercase tracking-wider text-white/60 hover:text-primary transition-colors border border-white/5 flex items-center gap-2"
                                            >
                                                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                                {copied ? 'Copied' : 'Copy'}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="relative">
                                        <div className={`relative rounded-xl border transition-all duration-300 overflow-hidden bg-black/50 ${batchError ? 'border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.2)]' : 'border-white/10 hover:border-primary/30'
                                            }`}>
                                            <textarea
                                                value={batchJson}
                                                onChange={(e) => {
                                                    setBatchJson(e.target.value);
                                                    setBatchError(null);
                                                }}
                                                placeholder={`// Paste your JSON here...\n// Example:\n${template}`}
                                                className="w-full min-h-[400px] p-6 bg-transparent text-sm font-mono leading-relaxed resize-y focus:outline-none selection:bg-primary/30 placeholder:text-white/50 text-white/90 relative z-10"
                                                spellCheck={false}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Templates Sidebar (4 cols) */}
                                <div className="lg:col-span-4 space-y-6">
                                    <div className="space-y-4">
                                        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2">
                                            <Wand2 className="w-3.5 h-3.5" />
                                            Quick Templates
                                        </h4>
                                        <div className="grid grid-cols-1 gap-3">
                                            {[
                                                { id: 'seedSweep', label: 'Seed Sweep', desc: 'Test randomness impact', icon: RefreshCw },
                                                { id: 'promptVariations', label: 'Prompt Matrix', desc: 'Compare styles & concepts', icon: Type },
                                                { id: 'fullProduction', label: 'Production', desc: 'Complex multi-param setup', icon: Settings2 }
                                            ].map((t) => (
                                                <button
                                                    key={t.id}
                                                    onClick={() => applyTemplate(t.id as any)}
                                                    className="group relative overflow-hidden rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] transition-all p-4 text-left hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 active:scale-[0.98]"
                                                >
                                                    <div className="flex items-start gap-3">
                                                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                                                            <t.icon className="w-4 h-4" />
                                                        </div>
                                                        <div>
                                                            <span className="block text-sm font-bold text-white group-hover:text-primary transition-colors">{t.label}</span>
                                                            <span className="block text-[10px] text-white/50 mt-0.5">{t.desc}</span>
                                                        </div>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 flex items-center gap-2">
                                            <Box className="w-3.5 h-3.5" />
                                            Node Reference
                                        </h4>
                                        <div className="rounded-xl border border-white/5 bg-black/20 p-2 overflow-hidden max-h-[200px] overflow-y-auto custom-scrollbar">
                                            {nodes.filter(n => n.data.classType).map(node => (
                                                <div key={node.id} className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-white/5 transition-colors group/node cursor-copy" onClick={() => handleCopy(node.id)}>
                                                    <span className="text-[10px] font-mono text-white/60 group-hover/node:text-white transition-colors truncate flex-1">
                                                        {node.data.label || node.data.classType}
                                                    </span>
                                                    <span className="h-5 px-1.5 rounded bg-white/5 text-[9px] font-mono text-white/40 flex items-center justify-center border border-white/5 group-hover/node:border-primary/30 group-hover/node:bg-primary/10 group-hover/node:text-primary transition-all">
                                                        {node.id}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end p-4">
                                <div className="w-full md:w-auto md:min-w-[200px]">
                                    <GenerateButton
                                        isExecuting={isExecuting}
                                        batchMode={batchMode}
                                        onExecute={handleExecute}
                                        onRunBatch={onRunBatch}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Batch Outputs Section */}
                {images.length > 0 && (
                    <div className="space-y-4 pb-12">
                        <div className="flex items-center justify-between">
                            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
                                Recent Batch Results
                                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-medium text-white/60">
                                    {images.length}
                                </span>
                            </h2>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                            {images.slice().reverse().map((img) => (
                                <div key={img.id} className="group relative aspect-square rounded-xl overflow-hidden bg-black/40 border border-white/10 hover:border-primary/50 transition-all">
                                    <img
                                        src={img.url}
                                        alt={img.filename}
                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex justify-between items-end">
                                        <div className="text-xs text-white/90 truncate max-w-[80%]">
                                            {img.filename}
                                        </div>
                                        <a
                                            href={img.url}
                                            download={img.filename}
                                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                                <polyline points="7 10 12 15 17 10" />
                                                <line x1="12" y1="15" x2="12" y2="3" />
                                            </svg>
                                        </a>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
