/**
 * Simplified form view for text-to-image generation
 */

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFlowStore } from '../stores/flowStore';
import { useGalleryStore } from '../stores/galleryStore';
import { FormField } from './ui/FormField';
import { Textarea } from './ui/Textarea';
import { NumericInput } from './ui/NumericInput';
import { Button } from './ui/Button';
import { Select } from './ui/Select';
import {
    Sparkles,
    Play,
    Loader,
    Image as ImageIcon,
    ChevronDown,
    ChevronUp,
    RefreshCw,
    Monitor,
    Smartphone,
    Layout,
    Zap,
    Settings2,
    AlertCircle,
    Clock,
    Trash2,
    Box,
    ChevronRight,
    List,
    Grid,
    Copy,
    Check,
    Wand2,
    Type,
} from 'lucide-react';
import { useCheckpointModal } from '../contexts/CheckpointModalContext';
import { useWorkflowExecution } from '../hooks/useWorkflowExecution';

export const FormView: React.FC = () => {
    const navigate = useNavigate();
    const { nodes, updateNodeData } = useFlowStore();
    const { executions, clearGallery } = useGalleryStore();
    const { openModal } = useCheckpointModal();
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [batchMode, setBatchMode] = useState(false);
    const [batchJson, setBatchJson] = useState('');
    const [batchStrategy, setBatchStrategy] = useState<'list' | 'grid'>('list');
    const [copied, setCopied] = useState(false);
    const [batchError, setBatchError] = useState<string | null>(null);

    const { handleExecute, handleRunBatch, isExecuting } = useWorkflowExecution();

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
            seedSweep: `[\n  { "${ksamplerId}": { "seed": 1001 } },\n  { "${ksamplerId}": { "seed": 1002 } },\n  { "${ksamplerId}": { "seed": 1003 } }\n]`,
            promptVariations: `[\n  {\n    "${posPromptId}": { "text": "A majestic lion in the savannah, cinematic lighting, 8k" },\n    "${negPromptId}": { "text": "blur, low quality, distorted, text" }\n  },\n  {\n    "${posPromptId}": { "text": "A futuristic city at night, neon lights, cyberpunk" },\n    "${negPromptId}": { "text": "nature, trees, daylight" }\n  }\n]`,
            fullProduction: `[\n  {\n    "${posPromptId}": { "text": "Cybernetic tiger, masterpiece, intricate detail" },\n    "${ksamplerId}": { "steps": 25, "cfg": 7.5, "seed": 42 },\n    "${sizeNodeId}": { "width": 1024, "height": 1024 }\n  },\n  {\n    "${posPromptId}": { "text": "Abstract oil painting, vibrant strokes" },\n    "${ksamplerId}": { "steps": 20, "cfg": 8.0, "seed": 123 },\n    "${sizeNodeId}": { "width": 1216, "height": 832 }\n  }\n]`
        };

        const gridTemplates = {
            seedSweep: `{\n  "${ksamplerId}": {\n    "seed": [1001, 1002, 1003]\n  }\n}`,
            promptVariations: `{\n  "${posPromptId}": {\n    "text": [\n      "Red dragon in caves",\n      "White dragon in mountains",\n      "Gold dragon in forest"\n    ]\n  },\n  "${negPromptId}": {\n    "text": ["cartoon, simple", "photorealistic"]\n  }\n}`,
            fullProduction: `{\n  "${posPromptId}": {\n    "text": ["Ancient temple inside a jungle", "Modern cyberpunk skyscraper"]\n  },\n  "${ksamplerId}": {\n    "steps": [20, 30]\n  },\n  "${sizeNodeId}": {\n    "width": [1024, 1216]\n  }\n}`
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

    // Find the most relevant nodes for the form
    const formNodes = useMemo(() => {
        // Find prompt nodes - we assume the first one is positive and second is negative if there are two
        const promptNodes = nodes.filter(n => n.data.classType === 'CLIPTextEncode' && n.data.inputs?.text !== undefined);
        const positivePromptNode = promptNodes[0];
        const negativePromptNode = promptNodes.length > 1 ? promptNodes[1] : null;

        const samplerNode = nodes.find(n => n.data.classType === 'KSampler');

        // Handle different latent node types (EmptyLatentImage vs EmptySD3LatentImage etc)
        const sizeNode = nodes.find(n =>
            n.data.classType === 'EmptyLatentImage' ||
            n.data.classType === 'EmptySD3LatentImage' ||
            n.data.classType === 'EmptyLatentImagePresets'
        );

        const checkpointNode = nodes.find(n =>
            n.data.classType === 'CheckpointLoaderSimple' ||
            n.data.classType === 'CheckpointLoader'
        );

        const unetNode = nodes.find(n => n.data.classType === 'UNETLoader');

        return { positivePromptNode, negativePromptNode, samplerNode, sizeNode, checkpointNode, unetNode };
    }, [nodes]);

    // Get the last generated images
    const lastExecution = executions.length > 0 ? executions[executions.length - 1] : null;
    const lastImages = lastExecution?.images || [];

    // Get previous executions for history
    const history = executions.slice(-5).reverse();

    const handleInputChange = (nodeId: string, key: string, value: any) => {
        const node = nodes.find(n => n.id === nodeId);
        if (node) {
            updateNodeData(nodeId, {
                inputs: {
                    ...node.data.inputs,
                    [key]: value,
                },
            });
        }
    };

    const handleModelClick = () => {
        const node = formNodes.checkpointNode || formNodes.unetNode;
        if (node) {
            const currentVal = node.data.inputs?.ckpt_name || node.data.inputs?.unet_name || '';
            openModal((val) => {
                handleInputChange(node.id, node.data.inputs?.ckpt_name !== undefined ? 'ckpt_name' : 'unet_name', val);
            }, String(currentVal));
        }
    };

    const setAspectRatio = (width: number, height: number) => {
        if (formNodes.sizeNode) {
            updateNodeData(formNodes.sizeNode.id, {
                inputs: {
                    ...formNodes.sizeNode.data.inputs,
                    width,
                    height,
                },
            });
        }
    };

    const resetToDefaults = () => {
        // In a real app we might want to reload the current preset
        // For now, we'll just show a toast or clear
        if (confirm('Are you sure you want to reset all parameters?')) {
            // Trigger a reload of the current preset would be ideal here
            window.location.reload();
        }
    };

    if (nodes.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-background/50 backdrop-blur-sm animate-in fade-in duration-500">
                <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-primary/10 to-purple-500/10 flex items-center justify-center mb-8 shadow-inner border border-white/5">
                    <Sparkles className="w-12 h-12 text-primary/60" />
                </div>
                <h2 className="text-3xl font-black tracking-tight mb-3 bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70">
                    Ready to Create?
                </h2>
                <p className="text-muted-foreground max-w-md mx-auto mb-10 text-lg">
                    Choose how you want to start your creative journey.
                </p>

                <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
                    <button
                        onClick={() => navigate('/editor?preset=simple')}
                        className="flex-1 group relative overflow-hidden rounded-2xl bg-primary p-px focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                    >
                        <div className="relative h-full bg-primary/10 group-hover:bg-primary/20 transition-colors rounded-[15px] p-6 flex flex-col items-center text-center gap-3 backdrop-blur-sm">
                            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                                <Zap className="w-5 h-5 text-primary-foreground" />
                            </div>
                            <div>
                                <h3 className="font-bold text-white">Quick Start</h3>
                                <p className="text-xs text-white/70 mt-1">Instant standard workflow</p>
                            </div>
                        </div>
                    </button>

                    <button
                        onClick={() => navigate('/templates')}
                        className="flex-1 group relative overflow-hidden rounded-2xl bg-border p-px focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 hover:bg-primary/20 transition-colors"
                    >
                        <div className="relative h-full bg-card group-hover:bg-card/80 transition-colors rounded-[15px] p-6 flex flex-col items-center text-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center group-hover:scale-110 transition-transform">
                                <Layout className="w-5 h-5 text-foreground" />
                            </div>
                            <div>
                                <h3 className="font-bold text-foreground">Templates</h3>
                                <p className="text-xs text-muted-foreground mt-1">Browse community presets</p>
                            </div>
                        </div>
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto bg-background/30 backdrop-blur-sm p-4 lg:p-8">
            <div className="max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
                {/* Left Column - Form Controls (7/12) */}
                <div className="lg:col-span-7 space-y-8 animate-in fade-in slide-in-from-left duration-700">
                    <header className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 text-primary">
                                    <Sparkles className="w-4 h-4 fill-current" />
                                </span>
                                <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-primary/80">Premium Al Generation</h2>
                            </div>

                            {/* Batch Mode Toggle */}
                            <button
                                onClick={() => setBatchMode(!batchMode)}
                                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${batchMode
                                    ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-105'
                                    : 'bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground'
                                    }`}
                            >
                                <Zap className={`w-3 h-3 ${batchMode ? 'fill-current' : ''}`} />
                                {batchMode ? 'Batch Mode Active' : 'Enable Batch Mode'}
                            </button>
                        </div>
                        <h1 className="text-4xl lg:text-5xl font-black tracking-tight text-foreground leading-[1.1]">
                            Manifest your <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-purple-500 to-indigo-600">imagination</span>
                        </h1>
                    </header>

                    {/* Batch Configuration Hub */}
                    {batchMode && (
                        <div className="p-1 rounded-[2.5rem] bg-gradient-to-br from-primary/30 to-indigo-600/30 animate-in fade-in slide-in-from-top-4 duration-700">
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
                                                <h3 className="text-2xl font-black text-foreground tracking-tight">Batch Engine</h3>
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
                                                    : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
                                                    }`}
                                            >
                                                <List className="w-4 h-4" />
                                                Sequential
                                            </button>
                                            <button
                                                onClick={() => setBatchStrategy('grid')}
                                                className={`flex items-center gap-2.5 px-6 py-3 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${batchStrategy === 'grid'
                                                    ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25 scale-100'
                                                    : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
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
                                                            : 'bg-muted/10 text-muted-foreground border-transparent'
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
                                                        className="h-8 px-3 rounded-md bg-white/5 hover:bg-white/10 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-primary transition-colors border border-white/5"
                                                    >
                                                        Format
                                                    </button>
                                                    <button
                                                        onClick={() => handleCopy()}
                                                        className="h-8 px-3 rounded-md bg-white/5 hover:bg-white/10 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-primary transition-colors border border-white/5 flex items-center gap-2"
                                                    >
                                                        {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                                        {copied ? 'Copied' : 'Copy'}
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="relative">
                                                <div className={`relative rounded-xl border transition-all duration-300 overflow-hidden bg-black/50 ${batchError ? 'border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.2)]' : 'border-white/10 hover:border-primary/30'}`}>
                                                    <textarea
                                                        value={batchJson}
                                                        onChange={(e) => {
                                                            setBatchJson(e.target.value);
                                                            setBatchError(null);
                                                        }}
                                                        placeholder={`// Paste your JSON here...\n// Example:\n${template}`}
                                                        className="w-full min-h-[400px] p-6 bg-transparent text-sm font-mono leading-relaxed resize-y focus:outline-none selection:bg-primary/30 placeholder:text-muted-foreground/20 text-foreground/90 relative z-10"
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
                                                                    <span className="block text-sm font-bold text-foreground group-hover:text-primary transition-colors">{t.label}</span>
                                                                    <span className="block text-[10px] text-muted-foreground mt-0.5">{t.desc}</span>
                                                                </div>
                                                            </div>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="space-y-4">
                                                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2">
                                                    <Box className="w-3.5 h-3.5" />
                                                    Node Reference
                                                </h4>
                                                <div className="rounded-xl border border-white/5 bg-black/20 p-2 overflow-hidden max-h-[200px] overflow-y-auto custom-scrollbar">
                                                    {nodes.filter(n => n.data.classType).map(node => (
                                                        <div key={node.id} className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-white/5 transition-colors group/node cursor-copy" onClick={() => handleCopy(node.id)}>
                                                            <span className="text-[10px] font-mono text-muted-foreground group-hover/node:text-foreground transition-colors truncate flex-1">
                                                                {node.data.label || node.data.classType}
                                                            </span>
                                                            <span className="h-5 px-1.5 rounded bg-white/5 text-[9px] font-mono text-muted-foreground flex items-center justify-center border border-white/5 group-hover/node:border-primary/30 group-hover/node:bg-primary/10 group-hover/node:text-primary transition-all">
                                                                {node.id}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="space-y-6">
                        {/* Model & Reset Section */}
                        <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-card border border-border shadow-sm">
                            <button
                                onClick={handleModelClick}
                                className="flex-1 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-card hover:bg-accent/50 transition-all text-left group border border-border/50 shadow-sm hover:shadow-md hover:border-primary/20"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500/10 to-indigo-500/10 flex items-center justify-center text-blue-600 group-hover:scale-105 transition-transform border border-blue-200/20">
                                        <Box className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground group-hover:text-primary transition-colors">Active Model</p>
                                        <p className="text-sm font-bold truncate text-foreground">
                                            {formNodes.checkpointNode?.data.inputs?.ckpt_name || formNodes.unetNode?.data.inputs?.unet_name || 'Select Model...'}
                                        </p>
                                    </div>
                                </div>
                                <ChevronRight className="w-5 h-5 text-muted-foreground/50 group-hover:text-primary transition-colors" />
                            </button>

                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={resetToDefaults}
                                className="w-12 h-12 rounded-xl text-muted-foreground hover:text-red-500 hover:bg-red-50 transition-colors"
                            >
                                <RefreshCw className="w-5 h-5" />
                            </Button>
                        </div>

                        {/* Prompt Section */}
                        <div className="space-y-4">
                            {formNodes.positivePromptNode && (
                                <div className="p-1 rounded-[2rem] bg-gradient-to-br from-primary/20 via-border to-transparent shadow-sm">
                                    <div className="p-6 rounded-[1.9rem] bg-card border border-border/20 backdrop-blur-xl">
                                        <FormField
                                            label="What's on your mind?"
                                            name="positive_prompt"
                                            helpText="Be descriptive. Mention artist styles, lighting, and composition."
                                        >
                                            <Textarea
                                                value={formNodes.positivePromptNode.data.inputs?.text || ''}
                                                onChange={(e) => handleInputChange(formNodes.positivePromptNode!.id, 'text', e.target.value)}
                                                placeholder="A surreal landscape with floating islands, digital art style, vibrant colors..."
                                                className="min-h-[140px] bg-accent/5 border-none ring-0 focus:ring-0 text-lg leading-relaxed resize-none p-0 placeholder:text-muted-foreground/40"
                                            />
                                        </FormField>
                                    </div>
                                </div>
                            )}

                            {formNodes.negativePromptNode && (
                                <div className="p-6 rounded-2xl bg-card border border-border shadow-sm transition-all hover:border-primary/20">
                                    <FormField
                                        label="Negative Prompt (Exclude)"
                                        name="negative_prompt"
                                        helpText="What should NOT be in the image?"
                                    >
                                        <Textarea
                                            value={formNodes.negativePromptNode.data.inputs?.text || ''}
                                            onChange={(e) => handleInputChange(formNodes.negativePromptNode!.id, 'text', e.target.value)}
                                            placeholder="blurry, low quality, distorted, watermark..."
                                            className="min-h-[80px] bg-transparent border-none ring-0 focus:ring-0 text-sm resize-none p-0"
                                        />
                                    </FormField>
                                </div>
                            )}
                        </div>

                        {/* Settings Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Layout & Dimensions */}
                            <div className="flex flex-col gap-4 p-6 rounded-2xl bg-card border border-border shadow-sm">
                                <h3 className="text-sm font-bold flex items-center gap-2">
                                    <Monitor className="w-4 h-4 text-primary" />
                                    Dimensions
                                </h3>

                                {formNodes.sizeNode && (
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                                        {[
                                            { label: 'Square', w: 1024, h: 1024, icon: Monitor }, // 1:1
                                            { label: 'Portrait', w: 832, h: 1216, icon: Smartphone }, // ~2:3
                                            { label: 'Landscape', w: 1216, h: 832, icon: Monitor, iconClass: 'rotate-90' }, // ~3:2
                                            { label: 'Wide', w: 1344, h: 768, icon: Layout }, // 16:9
                                        ].map((ratio) => {
                                            const currentW = formNodes.sizeNode?.data.inputs?.width;
                                            const currentH = formNodes.sizeNode?.data.inputs?.height;
                                            const isActive = currentW === ratio.w && currentH === ratio.h;

                                            return (
                                                <button
                                                    key={ratio.label}
                                                    onClick={() => setAspectRatio(ratio.w, ratio.h)}
                                                    className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border transition-all duration-200 ${isActive
                                                        ? 'bg-primary/10 border-primary text-primary shadow-sm'
                                                        : 'bg-accent/5 border-border/50 text-muted-foreground hover:bg-accent/20 hover:border-border'
                                                        }`}
                                                >
                                                    <ratio.icon className={`w-4 h-4 ${ratio.iconClass || ''}`} />
                                                    <span className="text-[10px] font-bold uppercase tracking-wider">{ratio.label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {formNodes.sizeNode && (
                                    <div className="grid grid-cols-2 gap-4">
                                        <FormField label="Width" name="width">
                                            <NumericInput
                                                value={formNodes.sizeNode.data.inputs?.width || 512}
                                                onChange={(val) => handleInputChange(formNodes.sizeNode!.id, 'width', val)}
                                                min={64} max={2048} step={8}
                                                className="bg-accent/20 border-none ring-1 ring-border/50"
                                            />
                                        </FormField>
                                        <FormField label="Height" name="height">
                                            <NumericInput
                                                value={formNodes.sizeNode.data.inputs?.height || 512}
                                                onChange={(val) => handleInputChange(formNodes.sizeNode!.id, 'height', val)}
                                                min={64} max={2048} step={8}
                                                className="bg-accent/20 border-none ring-1 ring-border/50"
                                            />
                                        </FormField>
                                    </div>
                                )}
                            </div>

                            {/* Sampler Core */}
                            <div className="flex flex-col gap-4 p-6 rounded-2xl bg-card border border-border shadow-sm">
                                <h3 className="text-sm font-bold flex items-center gap-2 mb-2">
                                    <Zap className="w-4 h-4 text-primary" />
                                    Quality & Speed
                                </h3>
                                {formNodes.samplerNode && (
                                    <div className="grid grid-cols-2 gap-4">
                                        <FormField label="Steps" name="steps">
                                            <NumericInput
                                                value={formNodes.samplerNode.data.inputs?.steps || 20}
                                                onChange={(val) => handleInputChange(formNodes.samplerNode!.id, 'steps', val)}
                                                min={1} max={100}
                                                className="bg-accent/20 border-none ring-1 ring-border/50"
                                            />
                                        </FormField>
                                        <FormField label="CFG Scale" name="cfg">
                                            <NumericInput
                                                value={formNodes.samplerNode.data.inputs?.cfg || 7}
                                                onChange={(val) => handleInputChange(formNodes.samplerNode!.id, 'cfg', val)}
                                                min={1} max={20} step={0.5}
                                                className="bg-accent/20 border-none ring-1 ring-border/50"
                                            />
                                        </FormField>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Seed / Control Section */}
                        {formNodes.samplerNode && (
                            <div className="p-6 rounded-2xl bg-card border border-border shadow-sm">
                                <div className="flex flex-col sm:flex-row gap-4">
                                    <div className="flex-1">
                                        <FormField label="Generation Seed" name="seed">
                                            <div className="flex gap-2">
                                                <NumericInput
                                                    value={formNodes.samplerNode.data.inputs?.seed || 0}
                                                    onChange={(val) => handleInputChange(formNodes.samplerNode!.id, 'seed', val)}
                                                    className="bg-accent/10 border-none ring-1 ring-border/50 flex-1"
                                                />
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleInputChange(formNodes.samplerNode!.id, 'seed', Math.floor(Math.random() * 1000000000000))}
                                                    className="h-9 px-3 border-border/50 hover:bg-accent/50"
                                                >
                                                    <RefreshCw className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </FormField>
                                    </div>
                                    <div className="flex items-end">
                                        <button
                                            onClick={() => setShowAdvanced(!showAdvanced)}
                                            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-primary transition-colors h-9 px-3"
                                        >
                                            <Settings2 className="w-4 h-4" />
                                            {showAdvanced ? "Hide" : "More"} Settings
                                            {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                        </button>
                                    </div>
                                </div>

                                {/* Advanced Expandable */}
                                {showAdvanced && (
                                    <div className="mt-6 pt-6 border-t border-border/50 grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                                        <FormField label="Sampler" name="sampler_name">
                                            <Select
                                                value={String(formNodes.samplerNode.data.inputs?.sampler_name || 'euler')}
                                                onChange={(e) => handleInputChange(formNodes.samplerNode!.id, 'sampler_name', e.target.value)}
                                                className="h-10 bg-accent/5"
                                            >
                                                <option value="euler">Euler</option>
                                                <option value="euler_ancestral">Euler A</option>
                                                <option value="heun">Heun</option>
                                                <option value="dpmpp_2m">DPM++ 2M</option>
                                                <option value="dpmpp_sde">DPM++ SDE</option>
                                                <option value="ddim">DDIM</option>
                                                <option value="uni_pc">UniPC</option>
                                            </Select>
                                        </FormField>
                                        <FormField label="Scheduler" name="scheduler">
                                            <Select
                                                value={String(formNodes.samplerNode.data.inputs?.scheduler || 'normal')}
                                                onChange={(e) => handleInputChange(formNodes.samplerNode!.id, 'scheduler', e.target.value)}
                                                className="h-10 bg-accent/5"
                                            >
                                                <option value="normal">Normal</option>
                                                <option value="karras">Karras</option>
                                                <option value="exponential">Exponential</option>
                                                <option value="sgm_uniform">SGM Uniform</option>
                                                <option value="simple">Simple</option>
                                            </Select>
                                        </FormField>
                                        <FormField label="Denoise Strength" name="denoise">
                                            <NumericInput
                                                value={Number(formNodes.samplerNode.data.inputs?.denoise ?? 1.0)}
                                                onChange={(val) => handleInputChange(formNodes.samplerNode!.id, 'denoise', val)}
                                                min={0} max={1} step={0.01}
                                                className="h-10 bg-accent/5"
                                            />
                                        </FormField>
                                        <div className="flex items-center gap-2 p-3 rounded-lg bg-yellow-500/5 text-[10px] text-yellow-600 border border-yellow-500/10">
                                            <AlertCircle className="w-3 h-3 shrink-0" />
                                            Advanced parameters can significantly change image style and quality.
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Mobile Generate Button */}
                        <div className="lg:hidden">
                            <GenerateButton
                                isExecuting={isExecuting}
                                batchMode={batchMode}
                                onExecute={handleExecute}
                                onRunBatch={onRunBatch}
                            />
                        </div>
                    </div>
                </div>

                {/* Right Column - Results Area (5/12) */}
                <div className="lg:col-span-5 space-y-6">
                    <div className="hidden lg:block">
                        <GenerateButton
                            isExecuting={isExecuting}
                            batchMode={batchMode}
                            onExecute={handleExecute}
                            onRunBatch={onRunBatch}
                        />
                    </div>

                    <div className="relative aspect-square rounded-[2.5rem] bg-card/40 border-2 border-dashed border-border flex flex-col items-center justify-center overflow-hidden shadow-2xl group transition-all hover:border-primary/40">
                        {isExecuting ? (
                            <div className="flex flex-col items-center gap-6 animate-in zoom-in duration-500">
                                <div className="relative">
                                    <div className="w-24 h-24 rounded-full border-4 border-primary/20" />
                                    <div className="absolute inset-0 w-24 h-24 rounded-full border-4 border-primary border-t-transparent animate-spin" />
                                    <div className="absolute inset-4 rounded-full bg-primary/10 animate-pulse" />
                                </div>
                                <div className="space-y-1 text-center">
                                    <p className="text-xl font-black text-foreground">Forging Art...</p>
                                    <p className="text-sm text-muted-foreground">Painting with electrons</p>
                                </div>
                            </div>
                        ) : lastImages.length > 0 ? (
                            <div className="w-full h-full relative group">
                                <img
                                    src={lastImages[0].url}
                                    alt="Generated result"
                                    className="w-full h-full object-cover transition-transform duration-[2000ms] ease-out group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-4 backdrop-blur-sm">
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => window.open(lastImages[0].url, '_blank')}
                                        className="bg-white/10 hover:bg-white/20 border-white/20 text-white backdrop-blur-md rounded-full px-6"
                                    >
                                        Enlarge View
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-4 text-muted-foreground p-12 text-center animate-in fade-in duration-1000">
                                <div className="w-20 h-20 rounded-[1.5rem] bg-gradient-to-br from-primary/10 to-transparent flex items-center justify-center mb-2">
                                    <ImageIcon className="w-10 h-10 text-primary/30" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-lg font-bold text-foreground">Ready for creation</p>
                                    <p className="text-sm max-w-[200px]">Fill the form and hit generate to bring your vision to life.</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Quick History Strip */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                <Clock className="w-3.5 h-3.5" />
                                Recent Results
                            </h3>
                            {history.length > 0 && (
                                <button onClick={() => clearGallery()} className="text-[10px] font-bold text-muted-foreground hover:text-red-500 transition-colors uppercase tracking-widest flex items-center gap-1.5">
                                    <Trash2 className="w-3 h-3" />
                                    Clear
                                </button>
                            )}
                        </div>

                        {history.length > 0 ? (
                            <div className="grid grid-cols-5 gap-3">
                                {history.map((exec) => (
                                    <div
                                        key={exec.id}
                                        className="aspect-square rounded-xl bg-card overflow-hidden border border-border/50 cursor-pointer hover:border-primary transition-all hover:scale-105 shadow-sm"
                                        title={`View execution from ${new Date(exec.date).toLocaleTimeString()}`}
                                    >
                                        {exec.images[0] && (
                                            <img
                                                src={exec.images[0].url}
                                                alt="History result"
                                                className="w-full h-full object-cover"
                                            />
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="py-8 rounded-2xl bg-accent/5 border border-dashed border-border/50 flex flex-col items-center justify-center grayscale opacity-50">
                                <ImageIcon className="w-5 h-5 mb-1" />
                                <span className="text-[10px] font-medium">History is empty</span>
                            </div>
                        )}
                    </div>

                    {/* Tips Sidebar Card */}
                    <div className="relative group overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-indigo-500/10 opacity-50 group-hover:opacity-100 transition-opacity" />
                        <div className="relative p-6 rounded-3xl border border-primary/20 backdrop-blur-sm space-y-3">
                            <h3 className="text-sm font-bold text-primary flex items-center gap-2">
                                <Sparkles className="w-4 h-4 fill-current" />
                                Creative Tip
                            </h3>
                            <p className="text-xs text-muted-foreground leading-relaxed font-medium italic">
                                "Try mixing contrasting concepts: 'A futuristic city built on the back of a giant whale' or 'A cyberpunk geisha in a zero-gravity tea house'."
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div >
    );
};

const GenerateButton: React.FC<{
    isExecuting: boolean;
    batchMode: boolean;
    onExecute: () => Promise<void>;
    onRunBatch: () => void;
}> = ({ isExecuting, batchMode, onExecute, onRunBatch }) => {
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
