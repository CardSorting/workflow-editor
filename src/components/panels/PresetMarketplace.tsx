import React, { useState, useEffect, useCallback } from 'react';
import { Search, Star, X, Download, Eye } from 'lucide-react';
import { apiClient } from '../../services/api';
import { useFlowStore } from '../../stores/flowStore';
import type { PresetListItem, PresetCategory } from '../../types/preset';
import type { VisualWorkflow } from '../../types/comfyui';

interface PresetMarketplaceProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PresetMarketplace: React.FC<PresetMarketplaceProps> = ({ isOpen, onClose }) => {
  const { loadWorkflow, clearWorkflow } = useFlowStore();
  const [presets, setPresets] = useState<PresetListItem[]>([]);
  const [categories, setCategories] = useState<PresetCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState('');
  const [sortBy, setSortBy] = useState<'rating' | 'usage' | 'recent'>('rating');
  const [showFeatured, setShowFeatured] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const cats = await apiClient.listPresetCategories();
      setCategories(cats);
    } catch (error) {
      console.error('Failed to load categories:', error);
    }
  }, []);

  const loadPresets = useCallback(async () => {
    setLoading(true);
    try {
      const presetList = await apiClient.listPresets({
        category: selectedCategory || undefined,
        difficulty: selectedDifficulty || undefined,
        search: searchTerm || undefined,
        featured: showFeatured || undefined,
        sort: sortBy,
      });
      setPresets(presetList);
    } catch (error) {
      console.error('Failed to load presets:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedDifficulty, searchTerm, sortBy, showFeatured]);

  useEffect(() => {
    if (isOpen) {
      loadCategories();
      loadPresets();
    }
  }, [isOpen, loadCategories, loadPresets]);

  const handleLoadPreset = async (presetId: string) => {
    try {
      // Clear existing nodes before loading new preset
      clearWorkflow();
      
      const preset = await apiClient.getPreset(presetId);
      
      // Validate preset data
      if (!preset) {
        throw new Error('Preset data is missing');
      }

      // Handle both database presets (workflow_json) and legacy presets (direct workflow)
      let workflow: VisualWorkflow;
      if (preset.workflow_json) {
        // Database preset format
        workflow = preset.workflow_json;
      } else {
        // Legacy preset format (workflow is the response itself)
        // Check if the preset response itself has nodes and edges
        const presetData = preset as unknown as Record<string, unknown>;
        if (presetData.nodes && presetData.edges && 
            Array.isArray(presetData.nodes) && Array.isArray(presetData.edges)) {
          workflow = presetData as unknown as VisualWorkflow;
        } else {
          throw new Error('Preset workflow data is missing or invalid format');
        }
      }

      loadWorkflow(workflow);
      onClose();
    } catch (error) {
      console.error('Failed to load preset:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`Failed to load preset: ${errorMessage}`);
    }
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={14}
            className={star <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}
          />
        ))}
        <span className="ml-1 text-sm text-gray-600">{rating.toFixed(1)}</span>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-card rounded-lg max-w-6xl w-full h-[90vh] flex flex-col overflow-hidden border border-border">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold">Preset Marketplace</h2>
              <p className="text-sm text-muted-foreground mt-0.5">Discover and use community workflows</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-2 rounded-lg hover:bg-accent"
          >
            <X size={24} />
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-border">
          <div className="flex flex-wrap gap-3">
            {/* Search */}
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
                <input
                  type="text"
                  placeholder="Search presets..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-input bg-card rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary text-sm"
                />
              </div>
            </div>

            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-4 py-2.5 border border-input bg-card rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary text-sm cursor-pointer"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.icon} {cat.name}
                </option>
              ))}
            </select>

            {/* Difficulty Filter */}
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="px-4 py-2.5 border border-input bg-card rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary text-sm cursor-pointer"
            >
              <option value="">All Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="expert">Expert</option>
            </select>

            {/* Sort */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'rating' | 'usage' | 'recent')}
              className="px-4 py-2.5 border border-input bg-card rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary text-sm cursor-pointer"
            >
              <option value="rating">⭐ Top Rated</option>
              <option value="usage">🔥 Most Used</option>
              <option value="recent">🕒 Recent</option>
            </select>

            {/* Featured Toggle */}
            <button
              onClick={() => setShowFeatured(!showFeatured)}
              className={`px-4 py-2.5 rounded-lg text-sm font-medium ${
                showFeatured
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card border border-input hover:bg-accent'
              }`}
            >
              ⭐ Featured
            </button>
          </div>
        </div>

        {/* Presets Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-full">
              <div className="w-16 h-16 rounded-lg bg-primary/20 flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-primary" style={{ animation: 'spin 1s linear infinite' }} fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              </div>
              <div className="text-muted-foreground font-medium">Loading presets...</div>
              <div className="text-sm text-muted-foreground/70 mt-1">Please wait</div>
            </div>
          ) : presets.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="w-20 h-20 rounded-lg bg-muted flex items-center justify-center mx-auto mb-4">
                  <svg className="w-10 h-10 text-muted-foreground/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <p className="text-foreground font-semibold text-lg mb-2">No presets found</p>
                <p className="text-muted-foreground text-sm">Try adjusting your filters or search terms</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {presets.map((preset) => (
                <div
                  key={preset.id}
                  className="bg-card border border-border rounded-lg p-5 hover:bg-accent cursor-pointer"
                  onClick={() => handleLoadPreset(preset.id)}
                >
                  {/* Badge for featured */}
                  {preset.is_featured && (
                    <div className="mb-3">
                      <span className="inline-flex items-center gap-1 bg-yellow-100 text-yellow-800 text-xs px-2.5 py-1 rounded-full font-medium border border-yellow-200">
                        ⭐ Featured
                      </span>
                    </div>
                  )}

                  {/* Title */}
                  <h3 className="font-bold text-lg mb-2">{preset.name}</h3>

                  {/* Description */}
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{preset.description}</p>

                  {/* Stats */}
                  <div className="flex items-center gap-4 mb-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Eye size={14} className="text-primary" />
                      <span className="font-medium">{preset.usage_count}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Download size={14} className="text-primary" />
                      <span className="font-medium">{preset.node_count} nodes</span>
                    </div>
                  </div>

                  {/* Rating */}
                  {preset.rating_count > 0 && (
                    <div className="mb-3">
                      {renderStars(preset.average_rating)}
                      <span className="text-xs text-muted-foreground ml-1 font-medium">({preset.rating_count})</span>
                    </div>
                  )}

                  {/* Tags */}
                  {preset.tags && preset.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {preset.tags.slice(0, 3).map((tag, idx) => (
                        <span
                          key={idx}
                          className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-md font-medium border border-primary/20"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Footer */}
                  <div className="flex items-center justify-between text-xs pt-3 border-t border-border/50">
                    <span className="capitalize font-medium text-muted-foreground px-2 py-1 bg-muted rounded-md">
                      {preset.difficulty}
                    </span>
                    <span className="text-muted-foreground font-medium">{preset.category_name}</span>
                  </div>

                  {preset.author_username && (
                    <div className="mt-3 text-xs text-muted-foreground">
                      <span className="opacity-70">by</span> <span className="font-medium">{preset.author_username}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border text-center text-sm text-muted-foreground">
          <span className="font-medium">Showing {presets.length} preset{presets.length !== 1 ? 's' : ''}</span>
        </div>
      </div>
    </div>
  );
};

