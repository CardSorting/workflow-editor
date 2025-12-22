/**
 * Model Selector - Screen to select a checkpoint/model before choosing workflow templates
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles, Grid, List, ChevronLeft, ChevronRight, Heart, Image as ImageIcon, Loader, Zap, LayoutTemplate } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiClient } from '../services/api';

type TabType = 'all' | 'favorites' | 'most-used';

const STORAGE_KEYS = {
  FAVORITES: 'checkpoint_favorites',
  USAGE: 'checkpoint_usage',
};

const getFavorites = (): Set<string> => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.FAVORITES);
    return stored ? new Set(JSON.parse(stored)) : new Set();
  } catch {
    return new Set();
  }
};

const getUsage = (): Map<string, number> => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.USAGE);
    return stored ? new Map(JSON.parse(stored)) : new Map();
  } catch {
    return new Map();
  }
};

const recordUsage = (checkpoint: string) => {
  const usage = getUsage();
  const count = (usage.get(checkpoint) || 0) + 1;
  usage.set(checkpoint, count);
  localStorage.setItem(STORAGE_KEYS.USAGE, JSON.stringify(Array.from(usage.entries())));
};

const toggleFavorite = (checkpoint: string): Set<string> => {
  const favorites = getFavorites();
  if (favorites.has(checkpoint)) {
    favorites.delete(checkpoint);
  } else {
    favorites.add(checkpoint);
  }
  localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(Array.from(favorites)));
  return favorites;
};

export const ModelSelector: React.FC = () => {
  const navigate = useNavigate();
  const [checkpoints, setCheckpoints] = useState<string[]>([]);
  const [displayedCheckpoints, setDisplayedCheckpoints] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [favorites, setFavorites] = useState<Set<string>>(getFavorites());
  const [usage, setUsage] = useState<Map<string, number>>(getUsage());
  const [currentPage, setCurrentPage] = useState(1);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [apiError, setApiError] = useState<string | null>(null);
  const [thumbnails, setThumbnails] = useState<Map<string, string>>(new Map());
  const [generatingThumbnails, setGeneratingThumbnails] = useState<Set<string>>(new Set());
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());
  const itemsPerPage = 9; // 3 columns × 3 rows

  const loadThumbnails = async (checkpointList: string[]) => {
    try {
      const thumbnailMap = await apiClient.getCheckpointThumbnails(checkpointList);
      setThumbnails(prev => {
        const next = new Map(prev);
        Object.entries(thumbnailMap).forEach(([checkpoint, url]) => {
          if (url) {
            next.set(checkpoint, url);
          }
        });
        return next;
      });
    } catch (error) {
      console.error('Failed to load thumbnails:', error);
    }
  };

  const generateThumbnailsForCheckpoints = async (checkpointList: string[]) => {
    for (const checkpoint of checkpointList) {
      // Skip if already has thumbnail or is currently generating
      if (thumbnails.has(checkpoint) || generatingThumbnails.has(checkpoint)) {
        continue;
      }

      // Skip if image error (fallback already shown)
      if (imageErrors.has(checkpoint)) {
        continue;
      }

      setGeneratingThumbnails(prev => new Set(prev).add(checkpoint));

      try {
        const result = await apiClient.generateCheckpointPreview(checkpoint);
        if (result.success && result.thumbnail_url) {
          setThumbnails(prev => {
            const next = new Map(prev);
            next.set(checkpoint, result.thumbnail_url!);
            return next;
          });
          // If it was cached, we don't need to wait
          if ('cached' in result && result.cached) {
            continue;
          }
        }
      } catch (error) {
        console.error(`Failed to generate thumbnail for ${checkpoint}:`, error);
        // Mark as error so we don't retry
        setImageErrors(prev => new Set(prev).add(checkpoint));
      } finally {
        setGeneratingThumbnails(prev => {
          const next = new Set(prev);
          next.delete(checkpoint);
          return next;
        });
      }

      // Small delay to avoid overwhelming the API (only if not cached)
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  };

  const loadCheckpoints = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const data = await apiClient.getCheckpoints();
      if (Array.isArray(data)) {
        setCheckpoints(data);
        if (data.length === 0) {
          setApiError('No models available. Please check your ComfyUI connection.');
        }
      } else {
        setApiError('Invalid response format from server');
        setCheckpoints([]);
      }
    } catch (error) {
      console.error('Failed to load checkpoints:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to load models. Please ensure the backend is running.';
      setApiError(errorMessage);
      setCheckpoints([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCheckpoints();
    setThumbnails(new Map());
    setImageErrors(new Set());
  }, [loadCheckpoints]);

  // Filter checkpoints based on search and tab
  const filteredCheckpoints = useMemo(() => {
    let filtered = checkpoints.filter((checkpoint) =>
      checkpoint.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Apply tab filter
    if (activeTab === 'favorites') {
      filtered = filtered.filter((checkpoint) => favorites.has(checkpoint));
    } else if (activeTab === 'most-used') {
      filtered = filtered
        .map((checkpoint) => ({
          checkpoint,
          count: usage.get(checkpoint) || 0,
        }))
        .sort((a, b) => b.count - a.count)
        .filter((item) => item.count > 0)
        .map((item) => item.checkpoint);
    }

    return filtered;
  }, [checkpoints, searchTerm, activeTab, favorites, usage]);

  // Load thumbnails when checkpoints are loaded
  useEffect(() => {
    if (checkpoints.length > 0) {
      loadThumbnails(checkpoints);
    }
  }, [checkpoints]);

  // Generate thumbnails for visible checkpoints when page changes
  useEffect(() => {
    if (checkpoints.length > 0 && filteredCheckpoints.length > 0) {
      const startIndex = (currentPage - 1) * itemsPerPage;
      const endIndex = startIndex + itemsPerPage;
      const visibleCheckpoints = filteredCheckpoints.slice(startIndex, endIndex);

      // Load existing thumbnails first
      loadThumbnails(visibleCheckpoints);

      // Then generate missing ones
      generateThumbnailsForCheckpoints(visibleCheckpoints);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkpoints.length, currentPage, filteredCheckpoints.length]);

  // Pagination logic
  useEffect(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    setDisplayedCheckpoints(filteredCheckpoints.slice(startIndex, endIndex));
    if (currentPage > 1 && (startIndex >= filteredCheckpoints.length)) {
      setCurrentPage(1);
    }
  }, [filteredCheckpoints, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredCheckpoints.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredCheckpoints.length);

  const handleSelectModel = async (checkpoint: string) => {
    recordUsage(checkpoint);
    setUsage(getUsage());
    // Store selected model in sessionStorage
    sessionStorage.setItem('selectedCheckpoint', checkpoint);

    // Pre-load templates in the background for smoother transition
    // Start loading templates immediately (fire and forget)
    apiClient.listPresets({ sort: 'usage' }).catch(() => {
      // Silently fail - templates will load normally on the next page
    });

    // Add a small delay for visual feedback before navigation
    setTimeout(() => {
      navigate('/templates');
    }, 150);
  };

  const handleQuickStart = async (checkpoint: string) => {
    recordUsage(checkpoint);
    setUsage(getUsage());
    sessionStorage.setItem('selectedCheckpoint', checkpoint);

    // Navigate directly to editor with simple preset
    setTimeout(() => {
      navigate(`/editor?preset=simple&checkpoint=${encodeURIComponent(checkpoint)}`);
    }, 150);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleFavorite = (checkpoint: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newFavorites = toggleFavorite(checkpoint);
    setFavorites(newFavorites);
  };

  const formatCheckpointName = (checkpoint: string): string => {
    // Remove .safetensors extension for display
    return checkpoint.replace(/\.safetensors$/i, '');
  };

  const isFavorite = (checkpoint: string) => favorites.has(checkpoint);

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Top Navigation Bar - Sticky */}
      <div className="sticky top-0 z-50 bg-card/95 backdrop-blur-sm border-b border-border shadow-sm shrink-0">
        <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4 max-w-7xl">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
            {/* Logo/Title */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center">
                <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold truncate">DreamFlow</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">Select a model to begin</p>
              </div>
            </div>

            {/* Search Bar */}
            <div className="flex-1 min-w-0 order-3 sm:order-2">
              <div className="relative">
                <Search className="absolute left-3 sm:left-4 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
                <input
                  type="text"
                  placeholder="Search models..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-10 sm:pl-12 pr-3 sm:pr-4 py-2 sm:py-2.5 bg-background border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary text-sm"
                />
              </div>
            </div>

            {/* View Toggle */}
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

      {/* Scrollable Main Content */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 max-w-7xl">
          {/* API Error Banner */}
          {apiError && (
            <div className="mb-6">
              <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-4 flex items-start gap-3">
                <div className="shrink-0 w-6 h-6 rounded-full bg-yellow-400 flex items-center justify-center">
                  <span className="text-yellow-900 font-bold text-sm">!</span>
                </div>
                <div className="grow">
                  <h3 className="font-semibold text-yellow-900 mb-1">Connection Error</h3>
                  <p className="text-sm text-yellow-800">{apiError}</p>
                </div>
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="bg-card border border-border rounded-lg p-4 mb-6">
            <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
              {/* Tabs */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className="text-sm font-medium text-muted-foreground sm:flex sm:items-center sm:mr-2">View:</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setActiveTab('all');
                        setCurrentPage(1);
                      }}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'all'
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
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${activeTab === 'favorites'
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
                    <button
                      onClick={() => {
                        setActiveTab('most-used');
                        setCurrentPage(1);
                      }}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'most-used'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-accent hover:bg-accent/80'
                        }`}
                    >
                      Most Used
                    </button>
                  </div>
                </div>
              </div>

              {/* Results Count */}
              <div className="text-sm text-muted-foreground">
                {loading ? (
                  'Loading...'
                ) : (
                  <>
                    <span className="font-medium text-foreground">{filteredCheckpoints.length}</span> {filteredCheckpoints.length === 1 ? 'model' : 'models'}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Results Header */}
          {!loading && filteredCheckpoints.length > 0 && (
            <div className="mb-4">
              <p className="text-xs sm:text-sm text-muted-foreground">
                Showing {startIndex + 1}-{endIndex} of {filteredCheckpoints.length}
              </p>
            </div>
          )}

          {/* Models Grid/List */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center mb-4">
                <Loader className="w-8 h-8 text-primary animate-spin" />
              </div>
              <div className="text-muted-foreground font-medium">Loading models...</div>
            </div>
          ) : displayedCheckpoints.length === 0 ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center max-w-md">
                <div className="w-20 h-20 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                  <Search className="w-10 h-10 text-muted-foreground/50" />
                </div>
                <p className="text-foreground font-semibold text-lg mb-2">No models found</p>
                <p className="text-muted-foreground text-sm mb-4">
                  {searchTerm ? 'Try a different search term' : 'No models available at the moment'}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
              <AnimatePresence mode="wait">
                {displayedCheckpoints.map((checkpoint, index) => (
                  <motion.div
                    key={checkpoint}
                    initial={{ opacity: 0, y: 20, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{
                      duration: 0.4,
                      delay: index * 0.03,
                      ease: [0.25, 0.1, 0.25, 1],
                    }}
                    whileHover={{ y: -8, transition: { duration: 0.3 } }}
                    whileTap={{ scale: 0.98, y: -4 }}
                    className="group relative bg-card border border-border/60 rounded-2xl overflow-hidden hover:border-primary/50 hover:shadow-2xl hover:shadow-primary/10 cursor-pointer transition-all duration-500 ease-out focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 focus-within:ring-offset-background"
                    onClick={() => handleSelectModel(checkpoint)}
                  >
                    {/* Shine Effect on Hover */}
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none z-10">
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out" />
                    </div>

                    {/* Model Image Area - Enhanced with Better Microinteractions */}
                    <div className="relative aspect-[4/3] bg-gradient-to-br from-muted/80 via-muted/50 to-muted/30 flex items-center justify-center overflow-hidden">
                      {/* Animated Pattern Overlay */}
                      <div className="absolute inset-0 opacity-[0.04] group-hover:opacity-[0.06] transition-opacity duration-500 bg-[radial-gradient(circle_at_1px_1px,rgb(0,0,0)_1px,transparent_0)] bg-[length:20px_20px]" />

                      {/* Favorite Button - Enhanced Microinteractions */}
                      <motion.button
                        onClick={(e) => handleToggleFavorite(checkpoint, e)}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                        className="absolute top-3 left-3 z-20 p-2.5 rounded-xl bg-card/95 backdrop-blur-md hover:bg-card border border-border/50 hover:border-primary/60 transition-all duration-300 shadow-lg hover:shadow-xl group/fav focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                        title={isFavorite(checkpoint) ? 'Remove from favorites' : 'Add to favorites'}
                      >
                        <motion.div
                          animate={isFavorite(checkpoint) ? { scale: [1, 1.2, 1] } : {}}
                          transition={{ duration: 0.3 }}
                        >
                          <Heart
                            size={18}
                            className={`transition-all duration-300 ${isFavorite(checkpoint)
                              ? 'fill-red-500 text-red-500'
                              : 'text-muted-foreground group-hover/fav:text-red-500'
                              }`}
                          />
                        </motion.div>
                      </motion.button>

                      {/* Usage Badge - Enhanced with Animation */}
                      {usage.get(checkpoint) && usage.get(checkpoint)! > 0 && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          whileHover={{ scale: 1.1 }}
                          className="absolute top-3 right-3 z-20 px-3 py-1.5 rounded-xl bg-primary/95 backdrop-blur-md text-primary-foreground text-[11px] font-bold shadow-xl transition-transform duration-300"
                        >
                          {usage.get(checkpoint)}×
                        </motion.div>
                      )}

                      {/* Thumbnail Image - Enhanced with Better Loading States */}
                      {thumbnails.has(checkpoint) && !imageErrors.has(checkpoint) ? (
                        <>
                          <motion.img
                            src={thumbnails.get(checkpoint)}
                            alt={checkpoint}
                            initial={{ opacity: 0, scale: 1.1 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.5, ease: 'easeOut' }}
                            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                            style={{ objectPosition: 'center 85%' }}
                            loading="lazy"
                            decoding="async"
                            onError={() => {
                              setImageErrors(prev => new Set(prev).add(checkpoint));
                            }}
                          />
                          {/* Multi-layer Gradient Overlay */}
                          <motion.div
                            className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
                            initial={{ opacity: 0 }}
                            whileHover={{ opacity: 1 }}
                            transition={{ duration: 0.5 }}
                          />
                          <motion.div
                            className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/0 to-primary/10"
                            initial={{ opacity: 0 }}
                            whileHover={{ opacity: 1 }}
                            transition={{ duration: 0.7 }}
                          />
                        </>
                      ) : generatingThumbnails.has(checkpoint) ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="relative z-10 text-center"
                        >
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                            className="w-20 h-20 rounded-2xl bg-primary/10 backdrop-blur-sm flex items-center justify-center mx-auto mb-3 shadow-xl border-2 border-primary/20"
                          >
                            <Loader className="w-10 h-10 text-primary animate-spin" />
                          </motion.div>
                          <motion.span
                            animate={{ opacity: [0.5, 1, 0.5] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                            className="text-xs font-semibold text-muted-foreground"
                          >
                            Generating preview...
                          </motion.span>
                        </motion.div>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          whileHover={{ scale: 1.05 }}
                          className="relative z-10 text-center"
                        >
                          <motion.div
                            whileHover={{ scale: 1.1, rotate: 5 }}
                            transition={{ type: 'spring', stiffness: 300 }}
                            className="w-20 h-20 rounded-2xl bg-primary/10 backdrop-blur-sm flex items-center justify-center mx-auto mb-3 shadow-xl border-2 border-primary/20 group-hover:bg-primary/15 group-hover:border-primary/30 transition-all duration-300"
                          >
                            <ImageIcon className="w-10 h-10 text-primary" />
                          </motion.div>
                          <motion.span
                            initial={{ opacity: 0 }}
                            whileHover={{ opacity: 1 }}
                            className="text-xs font-semibold text-muted-foreground transition-opacity duration-300"
                          >
                            Preview available
                          </motion.span>
                        </motion.div>
                      )}
                    </div>

                    {/* Model Info - Enhanced with Better Typography */}
                    <div className="p-5 bg-card border-t border-border/30 relative">
                      {/* Subtle Background Glow on Hover */}
                      <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/0 to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

                      <div className="relative z-10">
                        <h3 className="font-bold text-lg mb-3 line-clamp-2 group-hover:text-primary transition-all duration-300 leading-tight">
                          {formatCheckpointName(checkpoint)}
                        </h3>

                        {/* Metadata Row - Enhanced */}
                        <div className="flex items-center justify-between mb-4">
                          {usage.get(checkpoint) && usage.get(checkpoint)! > 0 ? (
                            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors duration-300">
                              <div className="w-2 h-2 rounded-full bg-primary animate-pulse group-hover:scale-125 transition-transform duration-300" />
                              <span>Used {usage.get(checkpoint)} {usage.get(checkpoint) === 1 ? 'time' : 'times'}</span>
                            </div>
                          ) : (
                            <div className="text-xs font-medium text-muted-foreground/60 group-hover:text-muted-foreground transition-colors duration-300">
                              New model
                            </div>
                          )}
                        </div>

                        {/* CTA Button - Enhanced with Better Microinteractions */}
                        {/* Action Buttons */}
                        <div className="flex items-center gap-2">
                          <motion.button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleQuickStart(checkpoint);
                            }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className="flex-1 py-3 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90 transition-all duration-200 text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl hover:shadow-primary/20 group/btn relative overflow-hidden focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                          >
                            {/* Ripple Effect */}
                            <motion.div
                              className="absolute inset-0 bg-white/20 rounded-xl"
                              initial={{ scale: 0, opacity: 0 }}
                              whileTap={{ scale: 2, opacity: [0, 0.5, 0] }}
                              transition={{ duration: 0.6 }}
                            />
                            <Zap size={18} className="fill-current" />
                            <span className="relative z-10">Quick Start</span>
                          </motion.button>

                          <motion.button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectModel(checkpoint);
                            }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className="py-3 px-4 bg-secondary/80 hover:bg-secondary text-secondary-foreground rounded-xl font-semibold transition-all duration-200 text-sm flex items-center justify-center shadow-md hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-secondary focus:ring-offset-2 border border-border/50"
                            title="Browse Templates"
                          >
                            <LayoutTemplate size={20} />
                          </motion.button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-5">
              <AnimatePresence mode="wait">
                {displayedCheckpoints.map((checkpoint, index) => (
                  <motion.div
                    key={checkpoint}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{
                      duration: 0.4,
                      delay: index * 0.05,
                      ease: [0.25, 0.1, 0.25, 1],
                    }}
                    whileHover={{ x: 4, transition: { duration: 0.2 } }}
                    whileTap={{ scale: 0.99 }}
                    className="group bg-card border border-border/60 rounded-2xl p-5 sm:p-6 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/5 cursor-pointer transition-all duration-500 flex flex-col sm:flex-row gap-5 sm:gap-6 focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 focus-within:ring-offset-background"
                    onClick={() => handleSelectModel(checkpoint)}
                  >
                    {/* Thumbnail - Enhanced */}
                    <div className="relative w-full sm:w-44 h-44 sm:h-44 bg-gradient-to-br from-muted/80 via-muted/50 to-muted/30 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden">
                      {/* Pattern Overlay */}
                      <div className="absolute inset-0 opacity-[0.04] group-hover:opacity-[0.06] transition-opacity duration-500 bg-[radial-gradient(circle_at_1px_1px,rgb(0,0,0)_1px,transparent_0)] bg-[length:20px_20px]" />

                      {/* Favorite Button */}
                      <motion.button
                        onClick={(e) => handleToggleFavorite(checkpoint, e)}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                        className="absolute top-3 left-3 z-10 p-2.5 rounded-xl bg-card/95 backdrop-blur-md hover:bg-card border border-border/50 hover:border-primary/60 transition-all duration-300 shadow-lg hover:shadow-xl group/fav focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                        title={isFavorite(checkpoint) ? 'Remove from favorites' : 'Add to favorites'}
                      >
                        <motion.div
                          animate={isFavorite(checkpoint) ? { scale: [1, 1.2, 1] } : {}}
                          transition={{ duration: 0.3 }}
                        >
                          <Heart
                            size={18}
                            className={`transition-all duration-300 ${isFavorite(checkpoint)
                              ? 'fill-red-500 text-red-500'
                              : 'text-muted-foreground group-hover/fav:text-red-500'
                              }`}
                          />
                        </motion.div>
                      </motion.button>

                      {/* Thumbnail Image */}
                      {thumbnails.has(checkpoint) && !imageErrors.has(checkpoint) ? (
                        <>
                          <motion.img
                            src={thumbnails.get(checkpoint)}
                            alt={checkpoint}
                            initial={{ opacity: 0, scale: 1.1 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.5, ease: 'easeOut' }}
                            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                            style={{ objectPosition: 'center 85%' }}
                            loading="lazy"
                            decoding="async"
                            onError={() => {
                              setImageErrors(prev => new Set(prev).add(checkpoint));
                            }}
                          />
                          <motion.div
                            className="absolute inset-0 bg-gradient-to-t from-black/50"
                            initial={{ opacity: 0 }}
                            whileHover={{ opacity: 1 }}
                            transition={{ duration: 0.5 }}
                          />
                        </>
                      ) : generatingThumbnails.has(checkpoint) ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="flex items-center justify-center relative z-10"
                        >
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                            className="w-16 h-16 rounded-2xl bg-primary/10 backdrop-blur-sm flex items-center justify-center border-2 border-primary/20 shadow-xl"
                          >
                            <Loader className="w-8 h-8 text-primary animate-spin" />
                          </motion.div>
                        </motion.div>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          whileHover={{ scale: 1.05 }}
                          className="relative z-10"
                        >
                          <motion.div
                            whileHover={{ scale: 1.1, rotate: 5 }}
                            transition={{ type: 'spring', stiffness: 300 }}
                            className="w-16 h-16 rounded-2xl bg-primary/10 backdrop-blur-sm flex items-center justify-center border-2 border-primary/20 group-hover:bg-primary/15 group-hover:border-primary/30 transition-all duration-300 shadow-xl"
                          >
                            <ImageIcon className="w-8 h-8 text-primary" />
                          </motion.div>
                        </motion.div>
                      )}
                    </div>

                    {/* Content - Enhanced */}
                    <div className="flex-1 min-w-0 flex flex-col relative">
                      {/* Background Glow */}
                      <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/0 to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-xl -m-2 pointer-events-none" />

                      <div className="relative z-10">
                        <div className="flex items-start justify-between gap-4 mb-3">
                          <h3 className="font-bold text-xl sm:text-2xl group-hover:text-primary transition-colors duration-300 flex-1 leading-tight">
                            {formatCheckpointName(checkpoint)}
                          </h3>
                          {usage.get(checkpoint) && usage.get(checkpoint)! > 0 && (
                            <motion.div
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              whileHover={{ scale: 1.1 }}
                              className="px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-sm font-bold shrink-0 group-hover:bg-primary/20 transition-all duration-300"
                            >
                              {usage.get(checkpoint)}×
                            </motion.div>
                          )}
                        </div>

                        {usage.get(checkpoint) && usage.get(checkpoint)! > 0 && (
                          <p className="text-sm font-medium text-muted-foreground mb-5 flex items-center gap-2 group-hover:text-foreground transition-colors duration-300">
                            <div className="w-2 h-2 rounded-full bg-primary animate-pulse group-hover:scale-125 transition-transform duration-300" />
                            Used {usage.get(checkpoint)} {usage.get(checkpoint) === 1 ? 'time' : 'times'}
                          </p>
                        )}

                        <div className="mt-auto">
                          <div className="mt-auto flex items-center gap-3 w-full sm:w-auto">
                            <motion.button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleQuickStart(checkpoint);
                              }}
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                              className="flex-1 sm:flex-none px-6 py-3 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90 transition-all duration-200 text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl hover:shadow-primary/20 group/btn relative overflow-hidden focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-card"
                            >
                              <Zap size={18} className="fill-current" />
                              <span className="relative z-10">Quick Start</span>
                            </motion.button>

                            <motion.button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectModel(checkpoint);
                              }}
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                              className="px-4 py-3 bg-secondary/80 hover:bg-secondary text-secondary-foreground rounded-xl font-semibold transition-all duration-200 text-sm flex items-center justify-center shadow-md hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-secondary focus:ring-offset-2 border border-border/50"
                              title="Browse Templates"
                            >
                              <LayoutTemplate size={20} />
                              <span className="ml-2 sm:hidden">Templates</span>
                            </motion.button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          {/* Pagination */}
          {!loading && filteredCheckpoints.length > 0 && totalPages > 1 && (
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
                          className={`min-w-[36px] sm:min-w-[40px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${currentPage === page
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

              <div className="mt-3 sm:mt-4 text-center text-xs sm:text-sm text-muted-foreground">
                Page {currentPage} of {totalPages} • {filteredCheckpoints.length} total models
              </div>
            </div>
          )}

          {/* Empty State */}
          {!loading && filteredCheckpoints.length === 0 && !searchTerm && (
            <div className="text-center py-20">
              <div className="w-24 h-24 rounded-3xl bg-muted flex items-center justify-center mx-auto mb-6">
                <ImageIcon className="w-12 h-12 text-muted-foreground/50" />
              </div>
              <h3 className="text-2xl font-bold mb-2">No models available</h3>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                There are no models available at the moment. Please check your ComfyUI connection.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

