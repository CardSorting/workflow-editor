import React, { useEffect, useState, useMemo } from 'react';
import { clsx } from 'clsx';
import { apiClient } from '../../services/api';

interface CheckpointSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (checkpoint: string) => void;
  currentValue?: string;
}

type TabType = 'all' | 'favorites' | 'most-used';

// Local storage utilities for favorites and usage tracking
const STORAGE_KEYS = {
  FAVORITES: 'checkpoint_favorites',
  USAGE: 'checkpoint_usage',
  THUMBNAILS: 'checkpoint_thumbnails',
};

const getFavorites = (): Set<string> => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.FAVORITES);
    return stored ? new Set(JSON.parse(stored)) : new Set();
  } catch {
    return new Set();
  }
};

const saveFavorites = (favorites: Set<string>) => {
  try {
    localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(Array.from(favorites)));
  } catch (error) {
    console.error('Failed to save favorites:', error);
  }
};

const toggleFavorite = (checkpoint: string): Set<string> => {
  const favorites = getFavorites();
  if (favorites.has(checkpoint)) {
    favorites.delete(checkpoint);
  } else {
    favorites.add(checkpoint);
  }
  saveFavorites(favorites);
  return favorites;
};

const getUsage = (): Map<string, number> => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.USAGE);
    return stored ? new Map(JSON.parse(stored)) : new Map();
  } catch {
    return new Map();
  }
};

const saveUsage = (usage: Map<string, number>) => {
  try {
    localStorage.setItem(STORAGE_KEYS.USAGE, JSON.stringify(Array.from(usage.entries())));
  } catch (error) {
    console.error('Failed to save usage:', error);
  }
};

const recordUsage = (checkpoint: string) => {
  const usage = getUsage();
  const count = (usage.get(checkpoint) || 0) + 1;
  usage.set(checkpoint, count);
  saveUsage(usage);
  return usage;
};


export const CheckpointSelectorModal: React.FC<CheckpointSelectorModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  currentValue = '',
}) => {
  const [checkpoints, setCheckpoints] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [favorites, setFavorites] = useState<Set<string>>(getFavorites());
  const [usage, setUsage] = useState<Map<string, number>>(getUsage());
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20; // Number of checkpoints per page
  const [thumbnails, setThumbnails] = useState<Map<string, string>>(new Map());
  const [generatingThumbnails, setGeneratingThumbnails] = useState<Set<string>>(new Set());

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
        }
      } catch (error) {
        console.error(`Failed to generate thumbnail for ${checkpoint}:`, error);
      } finally {
        setGeneratingThumbnails(prev => {
          const next = new Set(prev);
          next.delete(checkpoint);
          return next;
        });
      }
      
      // Small delay to avoid overwhelming the API
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  };

  const loadCheckpoints = async () => {
    setLoading(true);
    setError(null);
    try {
      console.log('Loading checkpoints from API...');
      const data = await apiClient.getCheckpoints();
      console.log('Loaded checkpoints:', data);
      if (Array.isArray(data)) {
        setCheckpoints(data);
        if (data.length === 0) {
          console.warn('No checkpoints returned from API');
        }
      } else {
        console.error('Invalid checkpoint data format:', data);
        setError('Invalid response format from server');
        setCheckpoints([]);
      }
    } catch (err) {
      console.error('Failed to load checkpoints:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to load checkpoints. Please try again.';
      setError(errorMessage);
      setCheckpoints([]); // Ensure checkpoints is empty array on error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadCheckpoints();
      setSearchQuery('');
      setImageErrors(new Set()); // Reset image errors when modal opens
      setFavorites(getFavorites());
      setUsage(getUsage());
      setCurrentPage(1); // Reset to first page when modal opens
      setThumbnails(new Map());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const filteredCheckpoints = useMemo(() => {
    let filtered = checkpoints.filter((checkpoint) =>
      checkpoint.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Apply tab filter
    if (activeTab === 'favorites') {
      filtered = filtered.filter((checkpoint) => favorites.has(checkpoint));
    } else if (activeTab === 'most-used') {
      // Sort by usage count (descending) and take top items
      filtered = filtered
        .map((checkpoint) => ({
          checkpoint,
          count: usage.get(checkpoint) || 0,
        }))
        .sort((a, b) => b.count - a.count)
        .filter((item) => item.count > 0) // Only show checkpoints that have been used
        .map((item) => item.checkpoint);
    }

    return filtered;
  }, [checkpoints, searchQuery, activeTab, favorites, usage]);

  // Load thumbnails when checkpoints are loaded
  useEffect(() => {
    if (checkpoints.length > 0 && isOpen) {
      loadThumbnails(checkpoints);
    }
  }, [checkpoints.length, isOpen]);

  // Generate thumbnails for visible checkpoints when page changes
  useEffect(() => {
    if (checkpoints.length > 0 && isOpen) {
      const filtered = filteredCheckpoints;
      if (filtered.length > 0) {
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        const visibleCheckpoints = filtered.slice(startIndex, endIndex);
        
        // Load existing thumbnails first
        loadThumbnails(visibleCheckpoints);
        
        // Then generate missing ones
        generateThumbnailsForCheckpoints(visibleCheckpoints);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkpoints.length, currentPage, filteredCheckpoints.length, isOpen]);

  // Reset to page 1 when tab or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredCheckpoints.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedCheckpoints = filteredCheckpoints.slice(startIndex, endIndex);

  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  const goToPreviousPage = () => {
    setCurrentPage((prev) => Math.max(1, prev - 1));
  };

  const goToNextPage = () => {
    setCurrentPage((prev) => Math.min(totalPages, prev + 1));
  };

  const handleToggleFavorite = (e: React.MouseEvent, checkpoint: string) => {
    e.stopPropagation();
    const newFavorites = toggleFavorite(checkpoint);
    setFavorites(newFavorites);
  };

  const handleSelect = (checkpoint: string) => {
    recordUsage(checkpoint);
    setUsage(getUsage()); // Refresh usage data
    onSelect(checkpoint);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
      style={{ zIndex: 9999 }}
    >
      <div
        className="bg-white border border-gray-200 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-8 py-5 border-b border-gray-200 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white">
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-1">Select Checkpoint</h2>
            <p className="text-sm text-gray-500">Choose a model checkpoint to load</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors text-2xl leading-none w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Search */}
        <div className="px-8 py-5 border-b border-gray-200 bg-white">
          {/* Tabs */}
          <div className="mb-5">
            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl border border-gray-200">
              <button
                onClick={() => setActiveTab('all')}
                className={clsx(
                  'flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2',
                  activeTab === 'all'
                    ? 'bg-white text-primary shadow-sm border border-primary/20'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                )}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
                <span>All</span>
              </button>
              <button
                onClick={() => setActiveTab('favorites')}
                className={clsx(
                  'flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2 relative',
                  activeTab === 'favorites'
                    ? 'bg-white text-primary shadow-sm border border-primary/20'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                )}
              >
                <svg className="w-4 h-4" fill={activeTab === 'favorites' ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
                <span>Favorites</span>
                {favorites.size > 0 && (
                  <span className={clsx(
                    'px-1.5 py-0.5 rounded-full text-xs font-bold min-w-[1.25rem] text-center',
                    activeTab === 'favorites' 
                      ? 'bg-primary/10 text-primary' 
                      : 'bg-yellow-100 text-yellow-700'
                  )}>
                    {favorites.size}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('most-used')}
                className={clsx(
                  'flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2',
                  activeTab === 'most-used'
                    ? 'bg-white text-primary shadow-sm border border-primary/20'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                )}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                <span>Most Used</span>
              </button>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search checkpoints..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-gray-300 bg-white text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all shadow-sm"
              autoFocus
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6 bg-gray-50">
          {loading ? (
            <div className="text-center py-16">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
              <p className="text-gray-500 text-sm">Loading checkpoints...</p>
            </div>
          ) : error ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
                <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-red-600 font-medium mb-2">{error}</p>
              <button
                onClick={loadCheckpoints}
                className="px-6 py-2.5 bg-primary text-white rounded-lg hover:opacity-90 transition-opacity font-medium text-sm shadow-sm"
              >
                Retry
              </button>
            </div>
          ) : filteredCheckpoints.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-gray-600 font-medium mb-1">
                {searchQuery ? 'No checkpoints found' : 'No checkpoints available'}
              </p>
              <p className="text-gray-400 text-sm">
                {searchQuery ? `No checkpoints match "${searchQuery}"` : 'Checkpoints will appear here when available'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4">
              {paginatedCheckpoints.map((checkpoint) => {
                const isSelected = currentValue === checkpoint;
                // Use generated thumbnail if available, otherwise use placeholder
                const hasThumbnail = thumbnails.has(checkpoint);
                const isGenerating = generatingThumbnails.has(checkpoint);
                const thumbnailUrl = hasThumbnail 
                  ? thumbnails.get(checkpoint)!
                  : `https://ui-avatars.com/api/?name=${encodeURIComponent(checkpoint.split('.')[0])}&background=${(checkpoint.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % 360)},70%,50%&color=fff&size=128&bold=true`;
                const firstLetter = checkpoint.charAt(0).toUpperCase();
                
                return (
                  <div
                    key={checkpoint}
                    className={clsx(
                      'group relative aspect-square rounded-xl border-2 transition-all duration-200',
                      'hover:scale-[1.02] hover:shadow-xl',
                      isSelected
                        ? 'border-primary shadow-lg ring-2 ring-primary/30 ring-offset-2'
                        : 'border-gray-200 hover:border-primary/60 bg-white'
                    )}
                    title={checkpoint}
                  >
                    {/* Clickable area for selection */}
                    <button
                      onClick={() => handleSelect(checkpoint)}
                      className="absolute inset-0 w-full h-full rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary z-0"
                      aria-label={`Select ${checkpoint}`}
                    />
                    
                    {/* Thumbnail Container */}
                    <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none">
                      {imageErrors.has(checkpoint) ? (
                        <div className="absolute inset-0 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 flex items-center justify-center">
                          <span className="text-white text-5xl font-bold drop-shadow-lg">
                            {firstLetter}
                          </span>
                        </div>
                      ) : (
                        <>
                          <img
                            src={thumbnailUrl}
                            alt={checkpoint}
                            className="w-full h-full object-contain object-top transition-transform duration-200 group-hover:scale-110"
                            onError={() => {
                              setImageErrors(prev => new Set(prev).add(checkpoint));
                            }}
                          />
                          {isGenerating && !hasThumbnail && (
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                              <div className="w-10 h-10 border-[3px] border-white border-t-transparent rounded-full animate-spin"></div>
                            </div>
                          )}
                        </>
                      )}
                      
                      {/* Gradient overlay for better text readability */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                    </div>
                    
                    {/* Hover overlay with full checkpoint name */}
                    <div className={clsx(
                      'absolute inset-0 rounded-xl bg-gradient-to-t from-black/95 via-black/70 to-transparent',
                      'opacity-0 group-hover:opacity-100 transition-opacity duration-200',
                      'flex items-end p-4 z-10 pointer-events-none'
                    )}>
                      <div className="text-white text-sm font-semibold leading-tight line-clamp-2">
                        {checkpoint}
                      </div>
                    </div>
                    
                    {/* Favorite button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleFavorite(e, checkpoint);
                      }}
                      className={clsx(
                        'absolute top-2 left-2 w-8 h-8 rounded-full flex items-center justify-center z-20 transition-all',
                        'backdrop-blur-sm shadow-lg',
                        favorites.has(checkpoint)
                          ? 'bg-yellow-400 text-yellow-900'
                          : 'bg-white/80 text-gray-400 hover:bg-white hover:text-yellow-500'
                      )}
                      title={favorites.has(checkpoint) ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      <svg className="w-5 h-5" fill={favorites.has(checkpoint) ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                      </svg>
                    </button>

                    {/* Selected indicator */}
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-7 h-7 bg-primary rounded-full flex items-center justify-center shadow-lg z-20 ring-2 ring-white">
                        <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}

                    {/* Usage count badge (only show if used and not selected) */}
                    {!isSelected && usage.get(checkpoint) && usage.get(checkpoint)! > 0 && (
                      <div className="absolute top-2 right-2 w-7 h-7 bg-blue-500 rounded-full flex items-center justify-center shadow-lg z-10 text-white text-xs font-bold">
                        {usage.get(checkpoint)!}
                      </div>
                    )}
                    
                    {/* Checkpoint name badge at bottom */}
                    <div className={clsx(
                      'absolute bottom-0 left-0 right-0 rounded-b-xl px-3 py-2.5',
                      'bg-white/98 backdrop-blur-sm border-t',
                      isSelected ? 'border-primary/30' : 'border-gray-200',
                      'transition-colors duration-200'
                    )}>
                      <div className={clsx(
                        'text-xs font-semibold truncate text-center',
                        isSelected ? 'text-primary' : 'text-gray-900'
                      )}>
                        {checkpoint.split('.')[0].substring(0, 18)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {filteredCheckpoints.length > itemsPerPage && (
            <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-200">
              <div className="text-sm text-gray-600">
                Showing <span className="font-medium text-gray-900">{startIndex + 1}</span> to{' '}
                <span className="font-medium text-gray-900">
                  {Math.min(endIndex, filteredCheckpoints.length)}
                </span>{' '}
                of <span className="font-medium text-gray-900">{filteredCheckpoints.length}</span> checkpoints
              </div>
              
              <div className="flex items-center gap-2">
                {/* Previous button */}
                <button
                  onClick={goToPreviousPage}
                  disabled={currentPage === 1}
                  className={clsx(
                    'px-3 py-2 rounded-lg text-sm font-medium transition-all',
                    currentPage === 1
                      ? 'text-gray-400 cursor-not-allowed'
                      : 'text-gray-700 hover:bg-gray-100'
                  )}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                {/* Page numbers */}
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => goToPage(pageNum)}
                        className={clsx(
                          'px-3 py-2 rounded-lg text-sm font-medium transition-all min-w-[2.5rem]',
                          currentPage === pageNum
                            ? 'bg-primary text-white shadow-sm'
                            : 'text-gray-700 hover:bg-gray-100'
                        )}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                {/* Next button */}
                <button
                  onClick={goToNextPage}
                  disabled={currentPage === totalPages}
                  className={clsx(
                    'px-3 py-2 rounded-lg text-sm font-medium transition-all',
                    currentPage === totalPages
                      ? 'text-gray-400 cursor-not-allowed'
                      : 'text-gray-700 hover:bg-gray-100'
                  )}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-8 py-4 border-t border-gray-200 flex items-center justify-between bg-white rounded-b-2xl">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary"></div>
            <span className="text-sm font-medium text-gray-700">
              {filteredCheckpoints.length} {filteredCheckpoints.length === 1 ? 'checkpoint' : 'checkpoints'}
            </span>
            {searchQuery && (
              <span className="text-sm text-gray-400">
                • matching "{searchQuery}"
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors font-medium text-sm"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

