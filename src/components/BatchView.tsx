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
    HelpCircle,
    ChevronRight,
    Play,
    Info,
    Copy,
    Check,
    Clock,
    Image as ImageIcon,
    ExternalLink,
    ChevronDown,
    ChevronUp,
    Sparkles,
    TrendingUp,
    Layers,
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
    const [showHelp, setShowHelp] = useState(true);
    const [copiedNodeId, setCopiedNodeId] = useState<string | null>(null);
    const [expandedExecutions, setExpandedExecutions] = useState<Set<string>>(new Set());
    const [hoveredImage, setHoveredImage] = useState<string | null>(null);

    const { handleExecute, handleRunBatch, isExecuting } = useWorkflowExecution();

    // Gallery state
    const executions = useGalleryStore((state) => state.executions);
    const images: GalleryImage[] = useMemo(() => {
        return executions
            .flatMap((e) => e.images)
            .sort((a, b) => new Date(b.executionDate).getTime() - new Date(a.executionDate).getTime())
            .slice(0, 20);
    }, [executions]);

    // Group executions by batch (executions with multiple images or batch names)
    const batchExecutions = useMemo(() => {
        return executions
            .filter(e => e.images.length > 0)
            .sort((a, b) => b.date.getTime() - a.date.getTime())
            .slice(0, 5); // Show last 5 batch executions
    }, [executions]);

    // Auto-expand first execution on mount
    React.useEffect(() => {
        if (batchExecutions.length > 0 && expandedExecutions.size === 0) {
            setExpandedExecutions(new Set([batchExecutions[0].id]));
        }
    }, [batchExecutions, expandedExecutions.size]);

    const toggleExecution = (executionId: string) => {
        setExpandedExecutions(prev => {
            const next = new Set(prev);
            if (next.has(executionId)) {
                next.delete(executionId);
            } else {
                next.add(executionId);
            }
            return next;
        });
    };

    const formatDate = (date: Date) => {
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return date.toLocaleDateString();
    };

    const formatTime = (seconds?: number) => {
        if (!seconds) return 'N/A';
        if (seconds < 60) return `${seconds}s`;
        return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    };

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

    const handlePrettify = () => {
        try {
            const parsed = JSON.parse(batchJson);
            setBatchJson(JSON.stringify(parsed, null, 2));
            setBatchError(null);
        } catch {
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
                Object.values(parsed).forEach((nodeData: unknown) => {
                    if (typeof nodeData === 'object' && nodeData !== null) {
                        Object.values(nodeData).forEach((val: unknown) => {
                            if (Array.isArray(val)) {
                                total *= val.length;
                                hasGridValues = true;
                            }
                        });
                    }
                });

                return hasGridValues ? total : (Object.keys(parsed).length > 0 ? 1 : 0);
            }
        } catch {
            return 0;
        }
        return 0;
    }, [batchJson, batchStrategy]);

    const handleCopyNodeId = (nodeId: string) => {
        navigator.clipboard.writeText(nodeId);
        setCopiedNodeId(nodeId);
        setTimeout(() => setCopiedNodeId(null), 2000);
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
        } catch {
            setBatchError('Invalid JSON syntax.');
        }
    };

    return (
        <div className="h-screen overflow-y-auto bg-gradient-to-b from-background via-background to-muted/20">
            <div className="max-w-[1600px] mx-auto px-4 lg:px-8 py-6 lg:py-8 space-y-8">
                {/* Enhanced Header with Visual Flow */}
                <header className="relative">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-4">
                            <div className="relative">
                                <div className="absolute inset-0 bg-primary/20 rounded-xl blur-lg opacity-50" />
                                <div className="relative w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center border border-primary/30 shadow-lg">
                                    <Sparkles className="w-6 h-6 text-primary" />
                                </div>
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-foreground tracking-tight">Batch Processing</h1>
                                <p className="text-sm text-muted-foreground mt-1">Generate multiple images with different parameters</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setShowHelp(!showHelp)}
                                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-all border border-transparent hover:border-border"
                            >
                                <HelpCircle className="w-4 h-4" />
                                <span className="hidden sm:inline">Help</span>
                            </button>
                            <button
                                onClick={() => navigate(ROUTES.EDITOR)}
                                className="px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-all border border-border hover:border-primary/30"
                            >
                                Back to Editor
                            </button>
                        </div>
                    </div>

                    {/* Visual Flow Indicator */}
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-card border border-border">
                            <Layers className="w-3 h-3" />
                            <span className="font-medium">Configure</span>
                        </div>
                        <ChevronRight className="w-4 h-4" />
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all ${
                            taskCount > 0 
                                ? 'bg-primary/10 border-primary/30 text-primary' 
                                : 'bg-card border-border'
                        }`}>
                            <Zap className="w-3 h-3" />
                            <span className="font-medium">Execute</span>
                        </div>
                        <ChevronRight className="w-4 h-4" />
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all ${
                            batchExecutions.length > 0 
                                ? 'bg-primary/10 border-primary/30 text-primary' 
                                : 'bg-card border-border'
                        }`}>
                            <ImageIcon className="w-3 h-3" />
                            <span className="font-medium">Results</span>
                        </div>
                    </div>
                </header>

                {/* Help Section */}
                {showHelp && (
                    <div className="bg-card border border-border rounded-xl p-6 space-y-6 animate-in fade-in slide-in-from-top">
                        <div className="flex items-start justify-between">
                            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                                <Info className="w-5 h-5 text-primary" />
                                How Batch Processing Works
                            </h2>
                            <button
                                onClick={() => setShowHelp(false)}
                                className="text-sm text-muted-foreground hover:text-foreground"
                            >
                                Hide
                            </button>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6">
                            {/* List Mode Explanation */}
                            <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${batchStrategy === 'list' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                                        <List className="w-4 h-4" />
                                    </div>
                                    <h3 className="font-semibold text-foreground">List Mode (Sequential)</h3>
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    Run each configuration one after another. Perfect for trying different prompts or settings.
                                </p>
                                <div className="bg-muted/50 rounded-lg p-3 border border-border">
                                    <p className="text-xs font-mono text-foreground whitespace-pre-wrap">
{`[
  { "6": { "text": "Prompt 1" } },
  { "6": { "text": "Prompt 2" } },
  { "6": { "text": "Prompt 3" } }
]`}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-2">→ Generates 3 images sequentially</p>
                                </div>
                            </div>

                            {/* Grid Mode Explanation */}
                            <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${batchStrategy === 'grid' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                                        <Grid className="w-4 h-4" />
                                    </div>
                                    <h3 className="font-semibold text-foreground">Grid Mode (Cartesian Product)</h3>
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    Generate all combinations of parameters. Great for exploring parameter spaces.
                                </p>
                                <div className="bg-muted/50 rounded-lg p-3 border border-border">
                                    <p className="text-xs font-mono text-foreground whitespace-pre-wrap">
{`{
  "6": { "text": ["Prompt A", "Prompt B"] },
  "3": { "seed": [100, 200] }
}`}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-2">→ Generates 4 images (2×2 combinations)</p>
                                </div>
                            </div>
                        </div>

                        {/* Quick Start Steps */}
                        <div className="pt-4 border-t border-border">
                            <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                                <Play className="w-4 h-4 text-primary" />
                                Quick Start
                            </h3>
                            <ol className="space-y-2 text-sm text-muted-foreground">
                                <li className="flex items-start gap-3">
                                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">1</span>
                                    <span>Choose a mode above (List or Grid)</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">2</span>
                                    <span>Click a template below to load an example, or find node IDs in the Node Registry</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">3</span>
                                    <span>Edit the JSON in the editor to match your needs</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">4</span>
                                    <span>Click "Run Batch Process" to generate all images</span>
                                </li>
                            </ol>
                        </div>
                    </div>
                )}

                {/* Mode Selector with Enhanced Visual Design */}
                <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
                    <div className="flex items-center justify-between flex-wrap gap-4">
                        <div className="flex items-center gap-4">
                            <span className="text-sm font-semibold text-foreground">Processing Mode:</span>
                            <div className="flex bg-muted p-1 rounded-lg border border-border">
                                <button
                                    onClick={() => setBatchStrategy('list')}
                                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                                        batchStrategy === 'list'
                                            ? 'bg-background text-foreground shadow-sm border border-border'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <List className="w-4 h-4" />
                                    <span>List</span>
                                </button>
                                <button
                                    onClick={() => setBatchStrategy('grid')}
                                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                                        batchStrategy === 'grid'
                                            ? 'bg-background text-foreground shadow-sm border border-border'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <Grid className="w-4 h-4" />
                                    <span>Grid</span>
                                </button>
                            </div>
                        </div>
                        {taskCount > 0 && (
                            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 border border-primary/20">
                                <TrendingUp className="w-4 h-4 text-primary" />
                                <span className="text-sm font-semibold text-primary">
                                    {taskCount} task{taskCount !== 1 ? 's' : ''} ready
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Main Editor Area */}
                    <main className="lg:col-span-7 space-y-6">
                        {/* Editor Card */}
                        <div className="flex flex-col bg-card rounded-xl border border-border overflow-hidden">
                            {/* Editor Header */}
                            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
                                <div className="flex items-center gap-3">
                                    <span className="text-sm font-mono text-foreground">batch_config.json</span>
                                    {batchError ? (
                                        <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs bg-destructive/10 text-destructive border border-destructive/20">
                                            <span className="w-1.5 h-1.5 rounded-full bg-destructive" />
                                            Error
                                        </span>
                                    ) : taskCount > 0 ? (
                                        <span className="flex items-center gap-1.5 px-2 py-1 rounded text-xs bg-primary/10 text-primary border border-primary/20">
                                            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                                            {taskCount} task{taskCount !== 1 ? 's' : ''}
                                        </span>
                                    ) : null}
                                </div>
                                    <button
                                        onClick={handlePrettify}
                                    className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded hover:bg-accent transition-colors"
                                    >
                                    Format
                                    </button>
                            </div>

                            {/* Textarea Editor */}
                            <div className="relative min-h-[500px]">
                                <div className="absolute left-0 top-0 bottom-0 w-12 bg-muted/30 border-r border-border flex flex-col items-center pt-4 pointer-events-none">
                                    {[...Array(30)].map((_, i) => (
                                        <span key={i} className="text-xs font-mono text-muted-foreground/50 leading-[1.8]">{i + 1}</span>
                                    ))}
                            </div>
                            <textarea
                                value={batchJson}
                                onChange={(e) => {
                                    setBatchJson(e.target.value);
                                    setBatchError(null);
                                }}
                                    placeholder={batchStrategy === 'list' 
                                        ? `// List Mode: Array of configurations\n// Each object runs sequentially\n[\n  { "6": { "text": "Your prompt here" } },\n  { "6": { "text": "Another prompt" } }\n]`
                                        : `// Grid Mode: Object with arrays\n// Generates all combinations\n{\n  "6": { "text": ["Prompt 1", "Prompt 2"] },\n  "3": { "seed": [100, 200] }\n}`
                                    }
                                    className="w-full h-full pl-14 pr-4 py-4 bg-transparent text-sm font-mono leading-relaxed resize-none focus:outline-none text-foreground placeholder:text-muted-foreground/50"
                                spellCheck={false}
                            />
                                {batchError && (
                                    <div className="absolute bottom-4 left-4 right-4 bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                                        <p className="text-sm text-destructive font-medium">{batchError}</p>
                        </div>
                                )}
                        </div>
                    </div>

                        {/* Enhanced Batch Results Display */}
                        {batchExecutions.length > 0 && (
                            <div className="space-y-5">
                                {/* Section Header */}
                                <div className="flex items-center justify-between pb-2 border-b border-border">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
                                            <ImageIcon className="w-4 h-4 text-primary" />
                                        </div>
                                        <div>
                                            <h3 className="text-base font-semibold text-foreground">Batch Results</h3>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                {batchExecutions.reduce((sum, e) => sum + e.images.length, 0)} total images across {batchExecutions.length} batch{batchExecutions.length !== 1 ? 'es' : ''}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => navigate(ROUTES.GALLERY)}
                                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-primary hover:bg-primary/10 border border-primary/20 hover:border-primary/30 transition-all"
                                    >
                                        View All
                                        <ExternalLink className="w-3 h-3" />
                                    </button>
                                </div>

                                <div className="space-y-4">
                                    {batchExecutions.map((execution, idx) => {
                                        const isExpanded = expandedExecutions.has(execution.id);
                                        const imageCount = execution.images.length;
                                        const isBatch = execution.workflowName?.toLowerCase().includes('batch') || imageCount > 1;

                                        return (
                                            <div
                                                key={execution.id}
                                                className="bg-card border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                                            >
                                                {/* Enhanced Execution Header */}
                                                <button
                                                    onClick={() => toggleExecution(execution.id)}
                                                    className="w-full flex items-center justify-between p-5 hover:bg-accent/20 transition-all text-left group"
                                                >
                                                    <div className="flex items-center gap-4 flex-1 min-w-0">
                                                        <div className="relative shrink-0">
                                                            <div className="absolute inset-0 bg-primary/20 rounded-xl blur-md opacity-0 group-hover:opacity-100 transition-opacity" />
                                                            <div className="relative w-12 h-12 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center border border-primary/20 group-hover:border-primary/40 transition-colors">
                                                                {isBatch ? (
                                                                    <Grid className="w-5 h-5 text-primary" />
                                                                ) : (
                                                                    <ImageIcon className="w-5 h-5 text-primary" />
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-3 mb-2 flex-wrap">
                                                                <span className="text-base font-semibold text-foreground truncate">
                                                                    {execution.workflowName || `Batch Execution #${idx + 1}`}
                                                                </span>
                                                                {execution.status === 'completed' && (
                                                                    <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                                                                        {imageCount} image{imageCount !== 1 ? 's' : ''}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                                                <span className="flex items-center gap-1.5">
                                                                    <Clock className="w-3.5 h-3.5" />
                                                                    {formatDate(execution.date)}
                                                                </span>
                                                                {execution.executionTime && (
                                                                    <span className="flex items-center gap-1.5">
                                                                        <Zap className="w-3.5 h-3.5" />
                                                                        {formatTime(execution.executionTime)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    {imageCount > 0 && (
                                                        <div className="ml-4 shrink-0 p-2 rounded-lg bg-muted/50 group-hover:bg-muted transition-colors">
                                                            {isExpanded ? (
                                                                <ChevronUp className="w-4 h-4 text-muted-foreground" />
                                                            ) : (
                                                                <ChevronDown className="w-4 h-4 text-muted-foreground" />
                                                            )}
                                                        </div>
                                                    )}
                                                </button>

                                                {/* Enhanced Expanded Images Grid */}
                                                {isExpanded && imageCount > 0 && (
                                                    <div className="border-t border-border bg-muted/20 p-5">
                                                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                                                            {execution.images.map((img) => (
                                                                <div
                                                                    key={img.id}
                                                                    className="relative group"
                                                                    onMouseEnter={() => setHoveredImage(img.id)}
                                                                    onMouseLeave={() => setHoveredImage(null)}
                                                                >
                                                                    <div className="relative aspect-square rounded-xl overflow-hidden bg-muted border-2 border-border hover:border-primary transition-all cursor-pointer group/image shadow-sm hover:shadow-lg">
                                                                        <img
                                                                            src={img.url}
                                                                            alt={img.filename || 'Generated image'}
                                                                            className="w-full h-full object-cover transition-transform duration-300 group-hover/image:scale-105"
                                                                        />
                                                                        {/* Enhanced Hover Overlay with Parameters */}
                                                                        {hoveredImage === img.id && img.parameters && (
                                                                            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/90 to-black/80 backdrop-blur-md p-4 flex flex-col justify-between text-white text-xs animate-in fade-in duration-200">
                                                                                <div className="space-y-1.5">
                                                                                    {img.parameters.prompt && (
                                                                                        <div>
                                                                                            <div className="text-muted-foreground/70 mb-0.5">Prompt:</div>
                                                                                            <div className="line-clamp-2 font-medium">{img.parameters.prompt}</div>
                                                                                        </div>
                                                                                    )}
                                                                                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                                                                                        {img.parameters.steps && (
                                                                                            <div>
                                                                                                <div className="text-muted-foreground/70">Steps</div>
                                                                                                <div className="font-semibold">{img.parameters.steps}</div>
                                                                                            </div>
                                                                                        )}
                                                                                        {img.parameters.cfgScale && (
                                                                                            <div>
                                                                                                <div className="text-muted-foreground/70">CFG</div>
                                                                                                <div className="font-semibold">{img.parameters.cfgScale}</div>
                                                                                            </div>
                                                                                        )}
                                                                                        {img.parameters.seed !== undefined && (
                                                                                            <div>
                                                                                                <div className="text-muted-foreground/70">Seed</div>
                                                                                                <div className="font-semibold">{img.parameters.seed}</div>
                                                                                            </div>
                                                                                        )}
                                                                                        {img.parameters.width && img.parameters.height && (
                                                                                            <div>
                                                                                                <div className="text-muted-foreground/70">Size</div>
                                                                                                <div className="font-semibold">{img.parameters.width}×{img.parameters.height}</div>
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                </div>
                                                                                <button
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        window.open(img.url, '_blank');
                                                                                    }}
                                                                                    className="mt-3 w-full py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-all border border-white/20 hover:border-white/30"
                                                                                >
                                                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                                                    Open Full Size
                                                                                </button>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                    {/* Enhanced Image Info Badge */}
                                                                    {!hoveredImage && img.parameters?.seed !== undefined && (
                                                                        <div className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-black/70 backdrop-blur-md text-white text-xs font-mono border border-white/10 shadow-lg">
                                                                            Seed: {img.parameters.seed}
                                                                        </div>
                                                                    )}
                                                                    {/* Hover Indicator */}
                                                                    <div className="absolute inset-0 bg-primary/0 group-hover/image:bg-primary/5 transition-colors pointer-events-none" />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Enhanced Fallback: Simple Recent Results if no batch executions */}
                        {batchExecutions.length === 0 && images.length > 0 && (
                            <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
                                            <ImageIcon className="w-4 h-4 text-primary" />
                                        </div>
                                        <div>
                                            <h3 className="text-base font-semibold text-foreground">Recent Results</h3>
                                            <p className="text-xs text-muted-foreground mt-0.5">{images.length} image{images.length !== 1 ? 's' : ''} available</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => navigate(ROUTES.GALLERY)}
                                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-primary hover:bg-primary/10 border border-primary/20 hover:border-primary/30 transition-all"
                                    >
                                        View All
                                        <ExternalLink className="w-3 h-3" />
                                    </button>
                                </div>
                                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                                    {images.slice(0, 12).map((img) => (
                                        <div
                                            key={img.id}
                                            className="relative aspect-square rounded-xl overflow-hidden bg-muted border-2 border-border hover:border-primary transition-all cursor-pointer group shadow-sm hover:shadow-lg"
                                            onClick={() => window.open(img.url, '_blank')}
                                        >
                                            <img 
                                                src={img.url} 
                                                alt={img.filename || 'Generated image'} 
                                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110" 
                                            />
                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                                                <ExternalLink className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Empty State */}
                        {batchExecutions.length === 0 && images.length === 0 && (
                            <div className="bg-card border border-border rounded-xl p-12 text-center">
                                <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                                    <ImageIcon className="w-8 h-8 text-muted-foreground" />
                                </div>
                                <h3 className="text-lg font-semibold text-foreground mb-2">No Results Yet</h3>
                                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                                    Configure your batch settings and run a batch process to see results here.
                                </p>
                            </div>
                        )}
                </main>

                    {/* Right Sidebar */}
                    <aside className="lg:col-span-5 space-y-6">
                        {/* Launch Section */}
                        <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                <Zap className="w-4 h-4 text-primary" />
                                Execute Batch
                            </h3>

                            <div className="space-y-3">
                                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                                    <span className="text-sm text-muted-foreground">Tasks</span>
                                    <span className="text-sm font-semibold text-foreground">{taskCount}</span>
                                    </div>
                                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                                    <span className="text-sm text-muted-foreground">Est. Time</span>
                                    <span className="text-sm font-semibold text-foreground">{taskCount > 0 ? `~${Math.ceil(taskCount * 30 / 60)} min` : '0 min'}</span>
                            </div>
                            </div>

                                <GenerateButton
                                    isExecuting={isExecuting}
                                    batchMode={batchMode}
                                    onExecute={handleExecute}
                                    onRunBatch={onRunBatch}
                                />
                    </div>

                        {/* Templates Section */}
                        <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                    <Wand2 className="w-4 h-4" />
                                Quick Templates
                            </h3>
                            <p className="text-xs text-muted-foreground">
                                Click a template to load an example configuration
                            </p>

                            <div className="space-y-2">
                                {[
                                    { id: 'seedSweep', label: 'Seed Sweep', icon: RefreshCw, desc: 'Test different random seeds' },
                                    { id: 'promptVariations', label: 'Prompt Variations', icon: Type, desc: 'Try multiple prompts' },
                                    { id: 'fullProduction', label: 'Full Production', icon: Settings2, desc: 'Multiple parameters' }
                            ].map((t) => (
                                <button
                                    key={t.id}
                                        onClick={() => applyTemplate(t.id as keyof typeof templateOptions)}
                                        className="w-full flex items-center gap-3 p-3 rounded-lg border border-border bg-background hover:bg-accent hover:border-primary/30 transition-all text-left group"
                                    >
                                        <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 transition-colors">
                                            <t.icon className="w-4 h-4" />
                                    </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">{t.label}</div>
                                            <div className="text-xs text-muted-foreground">{t.desc}</div>
                                    </div>
                                        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                                </button>
                            ))}
                        </div>
                    </div>

                        {/* Node Registry */}
                        <div className="bg-card border border-border rounded-xl p-6 space-y-4 flex flex-col">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                                    <Box className="w-4 h-4" />
                                    Node IDs
                                </h3>
                                <span className="text-xs text-muted-foreground">Click to copy</span>
                                </div>
                            
                            <div className="flex-1 overflow-y-auto max-h-[400px] space-y-2">
                                    {nodes.filter(n => n.data.classType).length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-8 text-center">
                                        <Box className="w-10 h-10 text-muted-foreground/30 mb-2" />
                                        <p className="text-sm text-muted-foreground">No nodes available</p>
                                        <p className="text-xs text-muted-foreground/70 mt-1">Load a workflow first</p>
                                        </div>
                                    ) : (
                                    nodes.filter(n => n.data.classType).map((node) => (
                                    <button
                                        key={node.id}
                                            onClick={() => handleCopyNodeId(node.id)}
                                            className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-background hover:bg-accent hover:border-primary/30 transition-all group"
                                    >
                                            <div className="flex-1 min-w-0 text-left">
                                                <div className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                                            {node.data.label || node.data.classType}
                                                </div>
                                                {node.data.label && (
                                                    <div className="text-xs text-muted-foreground truncate">{node.data.classType}</div>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="px-2 py-1 rounded text-xs font-mono bg-muted text-foreground border border-border group-hover:border-primary/30 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                                            {node.id}
                                        </span>
                                                {copiedNodeId === node.id ? (
                                                    <Check className="w-4 h-4 text-primary" />
                                                ) : (
                                                    <Copy className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                                                )}
                                            </div>
                                    </button>
                                    ))
                                    )}
                        </div>
                    </div>
                </aside>
            </div>
            </div>
        </div>
    );
};
