import React, { useState } from 'react';
import { X, Play, Copy, Check } from 'lucide-react';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';

interface BatchProcessModalProps {
    isOpen: boolean;
    onClose: () => void;
    onRunBatch: (batchData: any[]) => void;
}

const EXAMPLE_JSON = `[
  {
    "3": {
      "seed": 12345,
      "steps": 20
    }
  },
  {
    "3": {
      "seed": 67890,
      "steps": 25
    },
    "POSITIVE_PROMPT_NODE_ID": {
      "text": "A beautiful landscape"
    }
  }
]`;

export const BatchProcessModal: React.FC<BatchProcessModalProps> = ({
    isOpen,
    onClose,
    onRunBatch,
}) => {
    const [jsonInput, setJsonInput] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    if (!isOpen) return null;

    const handleCopy = () => {
        navigator.clipboard.writeText(EXAMPLE_JSON);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleSubmit = () => {
        setError(null);
        if (!jsonInput.trim()) {
            setError('Please enter JSON data.');
            return;
        }

        try {
            const parsed = JSON.parse(jsonInput);
            if (!Array.isArray(parsed)) {
                setError('Input must be a JSON array.');
                return;
            }
            onRunBatch(parsed);
            onClose();
        } catch (e) {
            setError('Invalid JSON syntax. Please check your input.');
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Batch Execution</h2>
                        <p className="text-sm text-gray-500 mt-1">Run multiple workflow variations sequentially</p>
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
                    {/* Example Section */}
                    <div className="bg-gray-50 rounded-lg border border-gray-200 p-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Expected Format</span>
                            <button
                                onClick={handleCopy}
                                className="flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors"
                            >
                                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                {copied ? 'Copied!' : 'Copy Template'}
                            </button>
                        </div>
                        <pre className="text-xs font-mono text-gray-600 bg-white p-3 rounded border border-gray-200 overflow-x-auto">
                            {EXAMPLE_JSON}
                        </pre>
                        <p className="text-xs text-gray-500 mt-2">
                            Provide an array of objects. Each object represents a run. Keys are Node IDs (or Titles), and values are input overrides.
                        </p>
                    </div>

                    {/* Input Section */}
                    <FormField
                        label="Batch Data (JSON)"
                        name="batchJson"
                        error={error || undefined}
                        helpText="Paste your JSON array here."
                        className="flex-1"
                    >
                        <textarea
                            value={jsonInput}
                            onChange={(e) => {
                                setJsonInput(e.target.value);
                                if (error) setError(null);
                            }}
                            className="font-mono text-sm h-64 resize-none"
                            placeholder="Paste JSON here..."
                        />
                    </FormField>
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-gray-100 bg-gray-50 rounded-b-xl flex items-center justify-end gap-3">
                    <Button variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit} className="gap-2">
                        <Play className="w-4 h-4" />
                        Run Batch
                    </Button>
                </div>
            </div>
        </div>
    );
};
