/**
 * Workflow Selector - Screen to choose a preset workflow template
 * Note: Requires a model to be selected first (handled by ModelSelector)
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Star, Sparkles, ArrowRight, Grid, List, ChevronLeft, ChevronRight, Heart, ArrowLeft, CheckCircle2, ChevronRight as ChevronRightIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiClient } from '../services/api';
import { useToastStore } from '../stores/toastStore';
import type { PresetListItem } from '../types/preset';

export const WorkflowSelector: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToastStore();
  const [presets, setPresets] = useState<PresetListItem[]>([]);
  const [allPresets, setAllPresets] = useState<PresetListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'usage' | 'recent'>('usage');
  const [apiError, setApiError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'all' | 'favorites'>('all');
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<string | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const itemsPerPage = 12;

  // Check if model is selected, redirect to model selector if not
  useEffect(() => {
    const checkpoint = sessionStorage.getItem('selectedCheckpoint');
    if (!checkpoint) {
      // No model selected, redirect to model selector
      navigate('/models', { replace: true });
      return;
    }
    setSelectedCheckpoint(checkpoint);
    
    // Set transitioning state briefly for smooth entrance
    setIsTransitioning(true);
    const timer = setTimeout(() => setIsTransitioning(false), 300);
    return () => clearTimeout(timer);
  }, [navigate]);

  const loadPresets = useCallback(async () => {
    setLoading(true);
    try {
      const presetList = await apiClient.listPresets({
        search: searchTerm || undefined,
        sort: sortBy,
      });
      setAllPresets(presetList);
      setApiError(null);
    } catch (error) {
      console.error('Failed to load presets:', error);
      setAllPresets([]);
      setApiError('Unable to connect to backend server. Please ensure the Django backend is running on port 8000.');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, sortBy]);

  // Load favorites from localStorage
  useEffect(() => {
    const savedFavorites = localStorage.getItem('workflow-favorites');
    if (savedFavorites) {
      try {
        setFavorites(new Set(JSON.parse(savedFavorites)));
      } catch (error) {
        console.error('Failed to load favorites:', error);
      }
    }
  }, []);

  // Save favorites to localStorage
  useEffect(() => {
    if (favorites.size > 0) {
      localStorage.setItem('workflow-favorites', JSON.stringify(Array.from(favorites)));
    } else {
      localStorage.removeItem('workflow-favorites');
    }
  }, [favorites]);

  useEffect(() => {
    // Start loading immediately when component mounts
    loadPresets();
  }, [loadPresets]);

  // Auto-focus search input when component mounts (for keyboard navigation)
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  useEffect(() => {
    if (selectedCheckpoint && !loading && searchInputRef.current) {
      // Small delay to ensure smooth transition
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [selectedCheckpoint, loading]);

  // Keyboard shortcut: Press '/' to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only if not typing in an input
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Filter presets based on active tab
  const filteredPresets = useMemo(() => {
    if (activeTab === 'favorites') {
      return allPresets.filter(preset => favorites.has(preset.id));
    }
    return allPresets;
  }, [allPresets, activeTab, favorites]);

  // Pagination logic
  useEffect(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    setPresets(filteredPresets.slice(startIndex, endIndex));
    // Reset to page 1 when filters change
    if (currentPage > 1 && (startIndex >= filteredPresets.length)) {
      setCurrentPage(1);
    }
  }, [filteredPresets, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredPresets.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredPresets.length);

  const handleSelectPreset = (presetId: string) => {
    if (!selectedCheckpoint) {
      toast.error('Please select a model first');
      navigate('/models', { replace: true });
      return;
    }
    navigate(`/editor?preset=${presetId}&checkpoint=${encodeURIComponent(selectedCheckpoint)}`);
  };

  const handleChangeModel = () => {
    sessionStorage.removeItem('selectedCheckpoint');
    navigate('/models', { replace: true });
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty.toLowerCase()) {
      case 'beginner':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'intermediate':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'advanced':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'expert':
        return 'bg-red-100 text-red-700 border-red-200';
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleFavorite = (presetId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click
    setFavorites(prev => {
      const newFavorites = new Set(prev);
      if (newFavorites.has(presetId)) {
        newFavorites.delete(presetId);
      } else {
        newFavorites.add(presetId);
      }
      return newFavorites;
    });
  };

  const isFavorite = (presetId: string) => favorites.has(presetId);

  const formatCheckpointName = (checkpoint: string): string => {
    // Remove .safetensors extension for display
    return checkpoint.replace(/\.safetensors$/i, '');
  };

  // Custom SVG Icons
  const FlameIcon = ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.5 12C17.5 16.5 14.5 20 10 20C5.5 20 2.5 16.5 2.5 12C2.5 10 3 8.5 4 7.5C4.5 7 5 6.5 5.5 6C6 5.5 6.5 5 7 4.5C7.5 4 8 3.5 8.5 3C9 2.5 9.5 2 10 2C10.5 2 11 2.5 11.5 3C12 3.5 12.5 4 13 4.5C13.5 5 14 5.5 14.5 6C15 6.5 15.5 7 16 7.5C17 8.5 17.5 10 17.5 12Z" fill="currentColor" opacity="0.3"/>
      <path d="M12 2C12.5 2 13 2.5 13.5 3C14 3.5 14.5 4 15 4.5C15.5 5 16 5.5 16.5 6C17 6.5 17.5 7 18 7.5C19 8.5 19.5 10 19.5 12C19.5 16.5 16.5 20 12 20C7.5 20 4.5 16.5 4.5 12C4.5 10 5 8.5 6 7.5C6.5 7 7 6.5 7.5 6C8 5.5 8.5 5 9 4.5C9.5 4 10 3.5 10.5 3C11 2.5 11.5 2 12 2ZM12 4C11.5 4 11 4.5 10.5 5C10 5.5 9.5 6 9 6.5C8.5 7 8 7.5 7.5 8C7 8.5 6.5 9 6.5 10C6.5 14.5 8.5 18 12 18C15.5 18 17.5 14.5 17.5 10C17.5 9 17 8.5 16.5 8C16 7.5 15.5 7 15 6.5C14.5 6 14 5.5 13.5 5C13 4.5 12.5 4 12 4Z" fill="currentColor"/>
      <path d="M12 6C11.5 6 11 6.5 10.5 7C10 7.5 9.5 8 9 8.5C8.5 9 8 9.5 8 10C8 12.5 9.5 14.5 12 14.5C14.5 14.5 16 12.5 16 10C16 9.5 15.5 9 15 8.5C14.5 8 14 7.5 13.5 7C13 6.5 12.5 6 12 6Z" fill="currentColor"/>
    </svg>
  );

  const ClockIcon = ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none"/>
      <path d="M12 6V12L16 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Top Navigation Bar - Responsive */}
      <div className="sticky top-0 z-50 bg-card/95 backdrop-blur-sm border-b border-border shadow-sm">
        <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4 max-w-7xl">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center gap-2 mb-3 sm:mb-4">
            <button
              onClick={handleChangeModel}
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
              <span className="hidden sm:inline">Back to Models</span>
              <span className="sm:hidden">Back</span>
            </button>
            <ChevronRightIcon className="w-4 h-4 text-muted-foreground/50" />
            <span className="text-sm font-medium text-foreground">Select Template</span>
          </div>

          {/* Mobile: Stacked Layout */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
            {/* Logo/Title */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center">
                <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold truncate">DreamFlow</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">Choose your starting template</p>
              </div>
            </div>

            {/* Selected Model Display - Enhanced */}
            <AnimatePresence mode="wait">
              {selectedCheckpoint && (
                <motion.div
                  initial={{ opacity: 0, x: -10, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -10, scale: 0.95 }}
                  transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
                  className="flex items-center gap-2 px-3 sm:px-4 py-2 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10 border border-primary/30 rounded-lg hover:border-primary/50 transition-all group cursor-pointer"
                  onClick={handleChangeModel}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] sm:text-xs text-muted-foreground uppercase tracking-wide font-medium">
                        Selected Model
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-foreground truncate">
                        {formatCheckpointName(selectedCheckpoint)}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleChangeModel();
                    }}
                    className="text-xs text-primary hover:text-primary/80 transition-colors ml-1 shrink-0 font-medium group-hover:underline"
                    title="Change model"
                  >
                    Change
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Search Bar - Full width on mobile */}
            <div className="flex-1 min-w-0 order-3 sm:order-2">
              <div className="relative">
                <Search className="absolute left-3 sm:left-4 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search workflows... (Press / to focus)"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  onKeyDown={(e) => {
                    // Escape to clear search
                    if (e.key === 'Escape' && searchTerm) {
                      setSearchTerm('');
                      searchInputRef.current?.blur();
                    }
                  }}
                  className="w-full pl-10 sm:pl-12 pr-3 sm:pr-4 py-2 sm:py-2.5 bg-background border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary text-sm transition-all"
                />
              </div>
            </div>

            {/* View Toggle - Compact on mobile */}
            <div className="flex items-center gap-2 order-2 sm:order-3 shrink-0">
              <div className="flex items-center border border-input rounded-lg overflow-hidden">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 sm:p-2.5 transition-colors ${viewMode === 'grid' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
                  title="Grid view"
                >
                  <Grid size={16} className="sm:w-[18px] sm:h-[18px]" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 sm:p-2.5 transition-colors ${viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
                  title="List view"
                >
                  <List size={16} className="sm:w-[18px] sm:h-[18px]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 max-w-7xl">
        {/* Progress Indicator */}
        {selectedCheckpoint && (
          <div className="mb-6 flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold">
                1
              </div>
              <span className="font-medium text-foreground">Model Selected</span>
            </div>
            <ChevronRightIcon className="w-4 h-4" />
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold">
                2
              </div>
              <span className="font-medium text-foreground">Choose Template</span>
            </div>
            <ChevronRightIcon className="w-4 h-4 opacity-30" />
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-[10px] font-bold">
                3
              </div>
              <span className="hidden sm:inline">Start Creating</span>
            </div>
          </div>
        )}

        {/* API Error Banner */}
        {apiError && (
          <div className="mb-6">
            <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-4 flex items-start gap-3">
              <div className="shrink-0 w-6 h-6 rounded-full bg-yellow-400 flex items-center justify-center">
                <span className="text-yellow-900 font-bold text-sm">!</span>
              </div>
              <div className="grow">
                <h3 className="font-semibold text-yellow-900 mb-1">Backend Connection Error</h3>
                <p className="text-sm text-yellow-800 mb-3">{apiError}</p>
                <div className="text-xs text-yellow-700 bg-yellow-100 rounded-lg p-3 font-mono">
                  <div className="font-semibold mb-1">To start the backend server:</div>
                  <div>cd backend</div>
                  <div>python manage.py runserver</div>
                </div>
              </div>
            </div>
          </div>
        )}

          {/* Vertical Filter Bar */}
          <div className="bg-card border border-border rounded-lg p-4 mb-6">
            <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
              {/* Left: Tabs */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className="text-sm font-medium text-muted-foreground sm:flex sm:items-center sm:mr-2">View:</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setActiveTab('all');
                        setCurrentPage(1);
                      }}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                        activeTab === 'all'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-accent hover:bg-accent/80'
                      }`}
                    >
                      All
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('favorites');
                        setCurrentPage(1);
                      }}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                        activeTab === 'favorites'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-accent hover:bg-accent/80'
                      }`}
                    >
                      <Heart size={16} className={activeTab === 'favorites' ? 'fill-current' : ''} />
                      Favorites
                      {favorites.size > 0 && (
                        <span className="text-xs bg-primary-foreground/20 px-1.5 py-0.5 rounded-full">
                          {favorites.size}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Sort Filter */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className="text-sm font-medium text-muted-foreground sm:flex sm:items-center sm:mr-2">Sort:</label>
                  <div className="flex gap-2 flex-wrap">
                    {(['usage', 'recent'] as const).map((sort) => (
                      <button
                        key={sort}
                        onClick={() => {
                          setSortBy(sort);
                          setCurrentPage(1);
                        }}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors flex items-center gap-1.5 ${
                          sortBy === sort
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-accent hover:bg-accent/80'
                        }`}
                      >
                        {sort === 'usage' && (
                          <>
                            <FlameIcon className="w-4 h-4" />
                            <span>Most Used</span>
                          </>
                        )}
                        {sort === 'recent' && (
                          <>
                            <ClockIcon className="w-4 h-4" />
                            <span>Recent</span>
                          </>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Results Count */}
              <div className="text-sm text-muted-foreground">
                {loading ? (
                  'Loading...'
                ) : (
                  <>
                    <span className="font-medium text-foreground">{filteredPresets.length}</span> {filteredPresets.length === 1 ? 'template' : 'templates'}
                    {activeTab === 'favorites' && favorites.size > 0 && (
                      <span className="ml-1">({favorites.size} favorited)</span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Results Header */}
          {!loading && filteredPresets.length > 0 && (
            <div className="mb-4">
              <p className="text-xs sm:text-sm text-muted-foreground">
                Showing {startIndex + 1}-{endIndex} of {filteredPresets.length}
              </p>
            </div>
          )}

            {/* Products Grid/List */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <motion.div
                    key={`skeleton-${index}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05, duration: 0.3 }}
                    className="bg-card border border-border rounded-lg overflow-hidden"
                  >
                    <div className="h-40 sm:h-48 bg-muted/50 animate-pulse" />
                    <div className="p-3 sm:p-4 space-y-3">
                      <div className="h-4 bg-muted/50 rounded animate-pulse w-3/4" />
                      <div className="h-3 bg-muted/50 rounded animate-pulse w-full" />
                      <div className="h-3 bg-muted/50 rounded animate-pulse w-2/3" />
                      <div className="h-8 bg-muted/50 rounded animate-pulse" />
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : presets.length === 0 ? (
              <div className="flex items-center justify-center py-20">
                <div className="text-center max-w-md">
                  <div className="w-20 h-20 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                    <Search className="w-10 h-10 text-muted-foreground/50" />
                  </div>
                  <p className="text-foreground font-semibold text-lg mb-2">No templates found</p>
                  <p className="text-muted-foreground text-sm mb-4">
                    {searchTerm ? 'Try a different search term' : 'No templates available at the moment'}
                  </p>
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium"
                    >
                      Clear Search
                    </button>
                  )}
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                <AnimatePresence mode="wait">
                  {presets.map((preset, index) => (
                    <motion.div
                      key={preset.id}
                      initial={{ opacity: 0, y: 20, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{
                        duration: 0.3,
                        delay: isTransitioning ? index * 0.03 : 0,
                        ease: [0.25, 0.1, 0.25, 1],
                      }}
                      whileHover={{ y: -4, transition: { duration: 0.2 } }}
                      whileTap={{ scale: 0.98 }}
                      className="group bg-card border border-border rounded-lg overflow-hidden hover:shadow-lg cursor-pointer transition-all"
                      onClick={() => handleSelectPreset(preset.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectPreset(preset.id);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`Select template ${preset.name}`}
                    >
                    {/* Product Image Area - Placeholder for workflow preview */}
                    <div className="relative h-40 sm:h-48 bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center">
                      <div className="absolute inset-0 bg-grid-pattern opacity-5"></div>
                      {/* Favorite Button */}
                      <button
                        onClick={(e) => toggleFavorite(preset.id, e)}
                        className="absolute top-2 left-2 z-10 p-2 rounded-lg bg-card/90 backdrop-blur-sm hover:bg-card border border-border hover:border-primary transition-colors"
                        title={isFavorite(preset.id) ? 'Remove from favorites' : 'Add to favorites'}
                      >
                        <Heart 
                          size={18} 
                          className={isFavorite(preset.id) ? 'fill-red-500 text-red-500' : 'text-muted-foreground'} 
                        />
                      </button>
                      {preset.is_featured && (
                        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10">
                          <span className="inline-flex items-center gap-1 bg-yellow-100 text-yellow-800 text-xs px-2 py-1 rounded-full font-semibold border border-yellow-300 shadow-sm">
                            <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" />
                            Featured
                          </span>
                        </div>
                      )}
                      <div className="relative z-10 text-center">
                        <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-2">
                          <Sparkles className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">{preset.node_count} nodes</span>
                      </div>
                    </div>

                    {/* Product Info */}
                    <div className="p-3 sm:p-4">
                      <div className="mb-2">
                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          {preset.category_name}
                        </span>
                      </div>
                      <h3 className="font-semibold text-sm sm:text-base mb-1.5 sm:mb-2 line-clamp-1 group-hover:text-primary transition-colors">
                        {preset.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-muted-foreground mb-2 sm:mb-3 line-clamp-2">
                        {preset.description}
                      </p>

                      {/* Stats */}
                      <div className="flex items-center justify-end mb-2 sm:mb-3">
                        <span className={`text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md border font-medium capitalize ${getDifficultyColor(preset.difficulty)}`}>
                          {preset.difficulty}
                        </span>
                      </div>

                      {/* Tags */}
                      {preset.tags && preset.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 sm:gap-1.5 mb-2 sm:mb-3">
                          {preset.tags.slice(0, 2).map((tag, idx) => (
                            <span
                              key={idx}
                              className="text-xs bg-muted text-muted-foreground px-1.5 sm:px-2 py-0.5 rounded-md"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* CTA Button */}
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className="w-full py-1.5 sm:py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors text-xs sm:text-sm flex items-center justify-center gap-1.5 sm:gap-2 relative overflow-hidden"
                      >
                        <motion.div
                          className="absolute inset-0 bg-white/20"
                          initial={{ scale: 0, opacity: 0 }}
                          whileTap={{ scale: 2, opacity: [0, 0.5, 0] }}
                          transition={{ duration: 0.6 }}
                        />
                        <span className="relative z-10">Open Template</span>
                        <motion.span
                          className="relative z-10"
                          whileHover={{ x: 2 }}
                          transition={{ duration: 0.2 }}
                        >
                          <ArrowRight size={14} className="sm:w-4 sm:h-4" />
                        </motion.span>
                      </motion.button>
                    </div>
                  </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            ) : (
              <div className="space-y-2 sm:space-y-3">
                <AnimatePresence mode="wait">
                  {presets.map((preset, index) => (
                    <motion.div
                      key={preset.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{
                        duration: 0.3,
                        delay: isTransitioning ? index * 0.04 : 0,
                        ease: [0.25, 0.1, 0.25, 1],
                      }}
                      whileHover={{ x: 4, transition: { duration: 0.2 } }}
                      whileTap={{ scale: 0.99 }}
                      className="group bg-card border border-border rounded-lg p-3 sm:p-4 hover:shadow-md cursor-pointer transition-all flex flex-col sm:flex-row gap-3 sm:gap-4"
                      onClick={() => handleSelectPreset(preset.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectPreset(preset.id);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`Select template ${preset.name}`}
                    >
                    <div className="relative w-full sm:w-32 h-32 sm:h-32 bg-gradient-to-br from-muted to-muted/50 rounded-lg flex items-center justify-center shrink-0">
                      {/* Favorite Button */}
                      <button
                        onClick={(e) => toggleFavorite(preset.id, e)}
                        className="absolute top-2 left-2 z-10 p-1.5 rounded-lg bg-card/90 backdrop-blur-sm hover:bg-card border border-border hover:border-primary transition-colors"
                        title={isFavorite(preset.id) ? 'Remove from favorites' : 'Add to favorites'}
                      >
                        <Heart 
                          size={16} 
                          className={isFavorite(preset.id) ? 'fill-red-500 text-red-500' : 'text-muted-foreground'} 
                        />
                      </button>
                      <Sparkles className="w-8 h-8 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col">
                      <div className="flex items-start justify-between mb-2 gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="text-xs font-medium text-muted-foreground uppercase">{preset.category_name}</span>
                            {preset.is_featured && (
                              <span className="inline-flex items-center gap-1 bg-yellow-100 text-yellow-800 text-xs px-2 py-0.5 rounded-full font-semibold">
                                <Star className="w-3 h-3 fill-yellow-500" />
                                Featured
                              </span>
                            )}
                          </div>
                          <h3 className="font-semibold text-base sm:text-lg mb-1 group-hover:text-primary transition-colors">
                            {preset.name}
                          </h3>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-md border font-medium capitalize shrink-0 ${getDifficultyColor(preset.difficulty)}`}>
                          {preset.difficulty}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-muted-foreground mb-2 sm:mb-3 line-clamp-2 flex-1">
                        {preset.description}
                      </p>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-4 mt-auto">
                        <div className="flex items-center gap-3 sm:gap-4 text-xs sm:text-sm flex-wrap">
                          <span className="text-muted-foreground">{preset.node_count} nodes</span>
                          {preset.usage_count > 0 && (
                            <span className="text-muted-foreground">{preset.usage_count} uses</span>
                          )}
                        </div>
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className="px-3 sm:px-4 py-1.5 sm:py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors text-xs sm:text-sm flex items-center justify-center gap-1.5 sm:gap-2 relative overflow-hidden"
                        >
                          <motion.div
                            className="absolute inset-0 bg-white/20"
                            initial={{ scale: 0, opacity: 0 }}
                            whileTap={{ scale: 2, opacity: [0, 0.5, 0] }}
                            transition={{ duration: 0.6 }}
                          />
                          <span className="relative z-10">Open</span>
                          <motion.span
                            className="relative z-10"
                            whileHover={{ x: 2 }}
                            transition={{ duration: 0.2 }}
                          >
                            <ArrowRight size={14} className="sm:w-4 sm:h-4" />
                          </motion.span>
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}

            {/* Pagination */}
            {!loading && filteredPresets.length > 0 && totalPages > 1 && (
              <div className="mt-6 sm:mt-8">
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-2">
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-input hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    title="Previous page"
                  >
                    <ChevronLeft size={18} className="sm:w-5 sm:h-5" />
                  </button>

                  <div className="flex items-center gap-1 flex-wrap justify-center">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                      // Show first page, last page, current page, and pages around current
                      // On mobile, show fewer page numbers
                      const showOnMobile = page === 1 || page === totalPages || page === currentPage;
                      const showOnDesktop = 
                        page === 1 ||
                        page === totalPages ||
                        (page >= currentPage - 1 && page <= currentPage + 1);
                      
                      if (showOnMobile || showOnDesktop) {
                        return (
                          <button
                            key={page}
                            onClick={() => handlePageChange(page)}
                            className={`min-w-[36px] sm:min-w-[40px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                              currentPage === page
                                ? 'bg-primary text-primary-foreground'
                                : 'border border-input hover:bg-accent'
                            } ${showOnMobile ? 'block sm:block' : 'hidden sm:block'}`}
                          >
                            {page}
                          </button>
                        );
                      } else if (page === currentPage - 2 || page === currentPage + 2) {
                        return <span key={page} className="px-1 sm:px-2 text-muted-foreground hidden sm:inline">...</span>;
                      }
                      return null;
                    })}
                  </div>

                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg border border-input hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    title="Next page"
                  >
                    <ChevronRight size={18} className="sm:w-5 sm:h-5" />
                  </button>
                </div>

                {/* Results Footer */}
                <div className="mt-3 sm:mt-4 text-center text-xs sm:text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages} • {filteredPresets.length} total templates
                </div>
              </div>
            )}

          {/* Empty State - No presets */}
        {!loading && filteredPresets.length === 0 && !searchTerm && (
          <div className="text-center py-20">
            <div className="w-24 h-24 rounded-3xl bg-muted flex items-center justify-center mx-auto mb-6">
              {activeTab === 'favorites' ? (
                <Heart className="w-12 h-12 text-muted-foreground/50" />
              ) : (
                <Sparkles className="w-12 h-12 text-muted-foreground/50" />
              )}
            </div>
            <h3 className="text-2xl font-bold mb-2">
              {activeTab === 'favorites' ? 'No favorites yet' : 'No templates available'}
            </h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              {activeTab === 'favorites' 
                ? 'Start favoriting templates to see them here. Click the heart icon on any template to add it to your favorites.'
                : 'There are no workflow templates available at the moment. Please check back later.'}
            </p>
            {activeTab === 'favorites' && (
              <button
                onClick={() => setActiveTab('all')}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium"
              >
                Browse All Templates
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

