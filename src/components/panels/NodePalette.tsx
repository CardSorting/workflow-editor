/**
 * Left sidebar node palette for adding nodes to the canvas
 */

import React, { useState, useMemo } from 'react';
import { useFlowStore } from '../../stores/flowStore';
import { Input } from '../ui/Input';
import { Search, Loader, Filter } from 'lucide-react';
import { Button } from '../ui/Button';

// Essential nodes for basic workflows (whitelist)
const ESSENTIAL_NODES = [
  'CheckpointLoaderSimple',
  'CLIPTextEncode',
  'KSampler',
  'EmptyLatentImage',
  'VAEDecode',
  'VAEEncode',
  'SaveImage',
  'LoadImage',
  'ControlNetLoader',
  'ControlNetApply',
  'UpscaleModelLoader',
  'ImageUpscaleWithModel',
];

export const NodePalette: React.FC = () => {
  const { nodeTypes, addNode } = useFlowStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [showAllNodes, setShowAllNodes] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Get categories from node types
  const categories = useMemo(() => {
    const cats = new Set<string>();
    Object.entries(nodeTypes).forEach(([, nodeInfo]) => {
      if (nodeInfo.category) {
        cats.add(nodeInfo.category);
      }
    });
    return ['All', 'Essential', ...Array.from(cats).sort()];
  }, [nodeTypes]);

  const filteredNodes = useMemo(() => {
    const allNodeTypes = Object.keys(nodeTypes);
    
    if (allNodeTypes.length === 0) {
      return [];
    }

    let filtered = allNodeTypes;
    
    // Filter by show mode (essential vs all)
    if (!showAllNodes && !searchTerm) {
      filtered = filtered.filter((type) => ESSENTIAL_NODES.includes(type));
    }
    
    // Filter by category
    if (selectedCategory !== 'All') {
      if (selectedCategory === 'Essential') {
        filtered = filtered.filter((type) => ESSENTIAL_NODES.includes(type));
      } else {
        filtered = filtered.filter((type) => {
          const nodeInfo = nodeTypes[type];
          return nodeInfo?.category === selectedCategory;
        });
      }
    }
    
    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter((type) =>
        type.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Sort: essential first, then alphabetically
    return filtered.sort((a, b) => {
      const aEssential = ESSENTIAL_NODES.indexOf(a);
      const bEssential = ESSENTIAL_NODES.indexOf(b);

      if (aEssential !== -1 && bEssential !== -1) {
        return aEssential - bEssential;
      }
      if (aEssential !== -1) return -1;
      if (bEssential !== -1) return 1;

      return a.localeCompare(b);
    });
  }, [nodeTypes, searchTerm, showAllNodes, selectedCategory]);

  const handleAddNode = (type: string) => {
    // Add node at center of viewport (you can enhance this with actual viewport calculation)
    addNode(type, { x: 250, y: 100 });
  };

  const isLoading = Object.keys(nodeTypes).length === 0;

  return (
    <div className="flex flex-col h-full bg-card border-r border-border">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center">
            <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold">Nodes</h2>
        </div>
        
        {/* Search */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search nodes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Category Filter */}
        <div className="mb-2">
          <label className="text-xs text-muted-foreground mb-1 block">Category</label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-2 py-1.5 text-sm rounded-md border border-border bg-background"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Show All Toggle */}
        {!searchTerm && selectedCategory === 'All' && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAllNodes(!showAllNodes)}
            className="w-full"
          >
            <Filter className="w-3 h-3 mr-2" />
            {showAllNodes ? 'Show Essential Only' : 'Show All Nodes'}
          </Button>
        )}
      </div>

      {/* Node List */}
      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground">
            <Loader className="w-6 h-6 mr-2" style={{ animation: 'spin 1s linear infinite' }} />
            <span>Loading nodes...</span>
          </div>
        ) : filteredNodes.length === 0 ? (
          <div className="text-center text-muted-foreground p-4">
            No nodes found
          </div>
        ) : (
          <>
            <div className="text-xs text-muted-foreground mb-2 px-2">
              {filteredNodes.length} node{filteredNodes.length !== 1 ? 's' : ''}
            </div>
            <div className="space-y-1">
              {filteredNodes.map((type) => {
                const isEssential = ESSENTIAL_NODES.includes(type);
                const nodeInfo = nodeTypes[type];
                const category = nodeInfo?.category || 'uncategorized';
                
                return (
                  <button
                    key={type}
                    onClick={() => handleAddNode(type)}
                    className="w-full text-left px-3 py-2.5 rounded-lg text-sm hover:bg-accent border border-transparent"
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
                        <span className="flex-1 truncate font-medium">{type}</span>
                        {isEssential && (
                          <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full flex-shrink-0 font-medium border border-primary/20">
                            Essential
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground ml-4 truncate">
                        {category}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

