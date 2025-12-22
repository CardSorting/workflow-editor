import React, { useState, useEffect } from 'react';
import { X, Play, Copy, Check, Grid, List } from 'lucide-react';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';

interface BatchProcessModalProps {
    isOpen: boolean;
    onClose: () => void;
    onRunBatch: (batchData: any) => void;
    nodes: any[];
}

export const BatchProcessModal: React.FC<BatchProcessModalProps> = ({
    isOpen,
    onClose,
    onRunBatch,
    nodes,
}) => {
    const [jsonInput, setJsonInput] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [mode, setMode] = useState<'list' | 'grid'>('list');

    // Generate dynamic template based on current nodes
    const template = React.useMemo(() => {
        // Find common nodes to show in example
        const ksampler = nodes.find(n => n.data.classType === 'KSampler');
        const positivePrompt = nodes.find(n =>
            n.data.label?.toLowerCase().includes('positive') ||
            n.data.classType === 'CLIPTextEncode'
        );


        // Default IDs if not found (just for show)
        const ksamplerId = ksampler?.id || "3";
        const promptId = positivePrompt?.id || "6";

        if (mode === 'list') {
            return `[
  {
    "${ksamplerId}": {
      "seed": 100,
      "steps": 20
    }
  },
  {
    "${ksamplerId}": {
      "seed": 200,
      "steps": 25
    },
    "${promptId}": {
      "text": "A cyberpunk city at night"
    }
  }
]`;
        } else {
            return `{
  "${ksamplerId}": {
    "seed": [100, 200, 300],
    "steps": [20, 30]
  },
  "${promptId}": {
    "text": ["Blue theme", "Red theme"]
  }
}`;
        }
    }, [nodes, mode]);

    // Update input with template when mode changes (if input is empty or matches previous template)
    useEffect(() => {
        if (isOpen && (!jsonInput || jsonInput.trim() === '')) {
            // Basic heuristic: fill if empty
            // We don't overwrite user work otherwise
            //   setJsonInput(template); // Optional: don't auto-fill, just copy
        }
    }, [isOpen, mode, template, jsonInput]);

    if (!isOpen) return null;

    const handleCopy = () => {
        navigator.clipboard.writeText(template);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleModeChange = (newMode: 'list' | 'grid') => {
        setMode(newMode);
        setError(null);
    };

    const handleSubmit = () => {
        setError(null);
        if (!jsonInput.trim()) {
            setError('Please enter JSON data.');
            return;
        }

        try {
            const parsed = JSON.parse(jsonInput);

            if (mode === 'list') {
                if (!Array.isArray(parsed)) {
                    setError('In "List" mode, input must be a JSON Array.');
                    return;
                }
            } else {
                if (Array.isArray(parsed) || typeof parsed !== 'object') {
                    setError('In "Grid" mode, input must be a JSON Object (mapping IDs to arrays).');
                    return;
                }
            }

            onRunBatch(parsed);
            onClose();
        } catch (e) {
            setError('Invalid JSON syntax. Please check your input.');
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Batch Execution</h2>
                        <p className="text-sm text-gray-500 mt-1">Run multiple workflow variations</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 p-2 rounded-full hover:bg-gray-100 transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto space-y-6">

                    {/* Strategy Toggle */}
                    <div className="flex justify-center mb-4">
                        <div className="bg-gray-100 p-1 rounded-lg flex gap-1">
                            <button
                                onClick={() => handleModeChange('list')}
                                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${mode === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                                    }`}
                            >
                                <List className="w-4 h-4" />
                                Sequential List
                            </button>
                            <button
                                onClick={() => handleModeChange('grid')}
                                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${mode === 'grid' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                                    }`}
                            >
                                <Grid className="w-4 h-4" />
                                Grid Search (Cartesian)
                            </button>
                        </div>
                    </div>

                    {/* Example Section */}
                    <div className="bg-blue-50/50 rounded-lg border border-blue-100 p-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-blue-800 uppercase tracking-wider">
                                {mode === 'list' ? 'Example Template (List)' : 'Example Template (Grid)'}
                            </span>
                            <button
                                onClick={handleCopy}
                                className="flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors bg-white/50 px-2 py-1 rounded hover:bg-white"
                            >
                                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                {copied ? 'Copied!' : 'Copy Template'}
                            </button>
                        </div>
                        <pre className="text-xs font-mono text-gray-600 bg-white p-3 rounded border border-blue-100 overflow-x-auto max-h-40">
                            {template}
                        </pre>
                        <p className="text-xs text-blue-600 mt-2">
                            {mode === 'list'
                                ? 'Provide an array of objects. Each item in the array is one workflow run.'
                                : 'Provide options as arrays. Every combination of every array value will be executed.'}
                        </p>
                    </div>

                    {/* Input Section */}
                    <FormField
                        label="Batch Data (JSON)"
                        name="batchJson"
                        error={error || undefined}
                        helpText={mode === 'list' ? "Paste your JSON Object Array here." : "Paste your JSON Grid Object here."}
                        className="flex-1"
                    >
                        <textarea
                            value={jsonInput}
                            onChange={(e) => {
                                setJsonInput(e.target.value);
                                if (error) setError(null);
                            }}
                            className="font-mono text-sm h-64 resize-none p-3 border rounded-md w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                            placeholder={mode === 'list' ? '[\n  {\n    "3": {"seed": 1}\n  }\n]' : '{\n  "3": {\n    "seed": [1, 2, 3]\n  }\n}'}
                        />
                    </FormField>

                    <div className="bg-yellow-50 border border-yellow-100 rounded-md p-3">
                        <h4 className="text-xs font-bold text-yellow-800 mb-1">Available Nodes in Workflow</h4>
                        <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto">
                            {nodes.map(n => (
                                <span key={n.id} className="text-[10px] bg-white border border-yellow-200 text-gray-600 px-1.5 py-0.5 rounded cursor-help" title={`Type: ${n.data.classType}`}>
                                    <span className="font-bold text-gray-800">{n.id}</span>: {n.data.label || n.data.classType}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-gray-100 bg-gray-50 rounded-b-xl flex items-center justify-end gap-3">
                    <Button variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit} className="gap-2">
                        <Play className="w-4 h-4" />
                        {mode === 'grid' ? 'Generate & Run' : 'Run Batch'}
                    </Button>
                </div>
            </div>
        </div>
    );
};
