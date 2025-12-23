/**
 * Gallery component to display workflow execution outputs
 * Redesigned with improved visual hierarchy and industry-standard patterns
 */

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGalleryStore, type GalleryImage } from '../stores/galleryStore';
import {
  X, Download, Trash2, Image as ImageIcon, Calendar, Clock, ArrowLeft,
  Search, Grid3x3, List, SortAsc, ChevronRight,
  Eye, FileImage, RefreshCw, Filter, Layout, Maximize2, Share2, ChevronLeft
} from 'lucide-react';
import { ROUTES } from '../routes/config';
import { Button } from './ui/Button';
import { ParameterDisplay } from './ParameterDisplay';
import { SyncStatusBadge } from './SyncStatusBadge';

type SortOption = 'newest' | 'oldest' | 'largest' | 'smallest';
type ViewLayout = 'grid' | 'masonry';

export const Gallery: React.FC = () => {
  const navigate = useNavigate();
  const { executions, getLatestImages, removeExecution, clearGallery, loadFromBackend } = useGalleryStore();
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);
  const [selectedExecutionId, setSelectedExecutionId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'all' | 'execution'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [layout, setLayout] = useState<ViewLayout>('grid');
  const [itemsLimit, setItemsLimit] = useState(50);
  const ITEMS_PER_PAGE = 50;

  const images = useMemo(() => {
    let filteredImages: GalleryImage[] = [];

    if (viewMode === 'execution' && selectedExecutionId) {
      const execution = executions.find((e) => e.id === selectedExecutionId);
      filteredImages = execution?.images || [];
    } else {
      // Pass the current limit to getLatestImages to support 'Load More'
      // We start with 50 and increase by 50
      filteredImages = getLatestImages(itemsLimit);
    }

    // Apply search filter (includes parameter search)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filteredImages = filteredImages.filter((img) => {
        const matchesBasic =
          img.filename?.toLowerCase().includes(query) ||
          img.nodeLabel?.toLowerCase().includes(query) ||
          img.executionId.toLowerCase().includes(query);

        // Search in parameters
        const matchesParameters = img.parameters && (
          img.parameters.prompt?.toLowerCase().includes(query) ||
          img.parameters.negativePrompt?.toLowerCase().includes(query) ||
          img.parameters.model?.toLowerCase().includes(query) ||
          img.parameters.sampler?.toLowerCase().includes(query) ||
          img.parameters.nodeType?.toLowerCase().includes(query) ||
          JSON.stringify(img.parameters).toLowerCase().includes(query)
        );

        return matchesBasic || matchesParameters;
      });
    }

    // Apply sorting
    const sorted = [...filteredImages].sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return b.executionDate.getTime() - a.executionDate.getTime();
        case 'oldest':
          return a.executionDate.getTime() - b.executionDate.getTime();
        case 'largest':
          return (b.size || 0) - (a.size || 0);
        case 'smallest':
          return (a.size || 0) - (b.size || 0);
        default:
          return 0;
      }
    });

    return sorted;
  }, [executions, selectedExecutionId, viewMode, searchQuery, sortBy, getLatestImages, itemsLimit]);

  // Store images in ref to avoid dependency issues in useEffect
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  // Store selectedImage in ref
  const selectedImageRef = useRef(selectedImage);
  useEffect(() => {
    selectedImageRef.current = selectedImage;
  }, [selectedImage]);

  const executionsList = useMemo(() => {
    return executions
      .filter((e) => e.images.length > 0)
      .sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [executions]);

  const handleImageClick = (image: GalleryImage) => {
    setSelectedImage(image);
  };

  const handleDownload = useCallback(async (image: GalleryImage, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      // Fetch the image as a blob
      const response = await fetch(image.url);
      const blob = await response.blob();

      // Create a blob URL and trigger download
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = image.filename || 'workflow-output.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Clean up the blob URL
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error('Failed to download image:', error);
      // Fallback: try direct download (may still open in new tab for cross-origin)
      const link = document.createElement('a');
      link.href = image.url;
      link.download = image.filename || 'workflow-output.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }, []);

  const handleDownloadAll = useCallback(async () => {
    if (images.length === 0) return;

    if (!confirm(`Are you sure you want to download ${images.length} images? This might take a moment.`)) {
      return;
    }

    // Process sequentially with delay to avoid browser blocking
    let count = 0;
    for (const image of images) {
      try {
        await handleDownload(image);
        count++;
        // Small delay between downloads
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (e) {
        console.error("Failed to download image during batch:", image.id, e);
      }
    }
  }, [images, handleDownload]);

  // Keyboard navigation handler - use refs to avoid dependency issues
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const currentSelectedImage = selectedImageRef.current;
      const currentImages = imagesRef.current;

      if (!currentSelectedImage) return;

      if (e.key === 'Escape') {
        setSelectedImage(null);
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && currentImages.length > 1) {
        const currentIndex = currentImages.findIndex(img => img.id === currentSelectedImage.id);
        if (currentIndex !== -1) {
          const nextIndex = e.key === 'ArrowRight'
            ? (currentIndex + 1) % currentImages.length
            : (currentIndex - 1 + currentImages.length) % currentImages.length;
          setSelectedImage(currentImages[nextIndex]);
        }
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []); // Empty deps - use refs instead

  const handleDeleteExecution = (executionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this execution and all its images?')) {
      removeExecution(executionId);
      if (selectedExecutionId === executionId) {
        setSelectedExecutionId(null);
        setViewMode('all');
      }
    }
  };

  const handleClearAll = () => {
    if (confirm('Are you sure you want to clear all gallery images? This cannot be undone.')) {
      clearGallery();
      setSelectedExecutionId(null);
      setViewMode('all');
    }
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return 'N/A';
    if (seconds < 60) return `${seconds.toFixed(1)}s`;
    return `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(0)}s`;
  };

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Load gallery data from backend on mount (if authenticated)
  useEffect(() => {
    const loadBackendData = async () => {
      try {
        await loadFromBackend();
      } catch (error) {
        console.error('Failed to load gallery from backend:', error);
      }
    };

    loadBackendData();
  }, [loadFromBackend]);

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Enhanced Header with Better Visual Hierarchy - Responsive */}
      <header className="bg-card border-b border-border/50 shadow-sm sticky top-0 z-40">
        {/* Top Bar - Responsive */}
        <div className="h-14 sm:h-16 px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const lastPresetId = localStorage.getItem('last-preset-id');
                if (lastPresetId) {
                  navigate(`${ROUTES.EDITOR}?preset=${lastPresetId}`);
                } else {
                  navigate(ROUTES.HOME);
                }
              }}
              className="gap-1.5 sm:gap-2 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden xs:inline text-xs sm:text-sm">Back</span>
            </Button>
            <div className="h-6 sm:h-8 w-px bg-border hidden sm:block" />
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-sm shrink-0">
                <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">Gallery</h1>
                <p className="text-xs text-muted-foreground font-medium hidden sm:block">
                  {images.length} {images.length === 1 ? 'image' : 'images'}
                  {executionsList.length > 0 && ` • ${executionsList.length} ${executionsList.length === 1 ? 'execution' : 'executions'}`}
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {executionsList.length > 0 && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearAll}
                  className="gap-1.5 sm:gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden md:inline text-xs sm:text-sm">Clear All</span>
                </Button>
                {/* Mobile Sidebar Toggle */}
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="md:hidden p-2 rounded-lg border border-border hover:bg-accent transition-colors"
                  aria-label="Toggle sidebar"
                >
                  <List className="w-4 h-4" />
                </button>
              </>
            )}

            {/* Download All Button */}
            {images.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadAll}
                className="gap-1.5 sm:gap-2 hidden sm:flex"
                title="Download all visible images"
              >
                <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden md:inline text-xs sm:text-sm">Download All</span>
              </Button>
            )}


          </div>
        </div>

        {/* Simplified Toolbar - Reduced Cognitive Load */}
        <div className="h-auto sm:h-12 px-3 sm:px-4 md:px-6 py-2 border-t border-border/30 bg-muted/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Search - Primary Action */}
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search images..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-1.5 bg-card border border-border/50 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Secondary Actions - Simplified */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Sort - Compact */}
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-2.5 py-1.5 bg-card border border-border/50 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary cursor-pointer appearance-none pr-7"
              >
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="largest">Largest</option>
                <option value="smallest">Smallest</option>
              </select>
              <SortAsc className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
            </div>

            {/* Layout Toggle - Minimal */}
            <div className="flex items-center gap-0.5 bg-card border border-border/50 rounded-md p-0.5">
              <button
                onClick={() => setLayout('grid')}
                className={`p-1 rounded transition-colors ${layout === 'grid'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
                  }`}
                title="Grid"
              >
                <Grid3x3 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setLayout('masonry')}
                className={`p-1 rounded transition-colors ${layout === 'masonry'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
                  }`}
                title="Masonry"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden relative">
        {/* Enhanced Sidebar - Executions List - Responsive */}
        {executionsList.length > 0 && (
          <>
            {/* Mobile Overlay */}
            {sidebarOpen && (
              <div
                className="fixed inset-0 bg-black/50 z-40 md:hidden"
                onClick={() => setSidebarOpen(false)}
              />
            )}
            <aside className={`
              fixed md:static inset-y-0 left-0 z-50 md:z-auto
              w-72 shrink-0 bg-card border-r border-border/50 overflow-hidden flex flex-col
              transform transition-transform duration-300 ease-in-out
              ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
              ${executionsList.length > 0 ? 'block' : 'hidden'}
            `}>
              {/* Sidebar Header */}
              <div className="p-3 sm:p-4 border-b border-border/50 bg-muted/30">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Executions</h2>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                      {executionsList.length}
                    </span>
                    <button
                      onClick={() => setSidebarOpen(false)}
                      className="md:hidden p-1 rounded-md hover:bg-accent transition-colors"
                      aria-label="Close sidebar"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setViewMode('all');
                    setSelectedExecutionId(null);
                    setSidebarOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-xs rounded-lg font-medium transition-all ${viewMode === 'all'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                    }`}
                >
                  View All Images
                </button>

              </div>

              {/* Executions List */}
              <div className="flex-1 overflow-y-auto p-2 sm:p-3 space-y-2">
                {executionsList.map((execution) => (
                  <div
                    key={execution.id}
                    onClick={() => {
                      setSelectedExecutionId(execution.id);
                      setViewMode('execution');
                      setSidebarOpen(false);
                    }}
                    className={`group relative p-3 sm:p-4 rounded-xl cursor-pointer transition-all border-2 ${selectedExecutionId === execution.id
                      ? 'bg-primary/5 border-primary/30 shadow-md'
                      : 'bg-card border-border/50 hover:border-primary/20 hover:shadow-sm'
                      }`}
                  >
                    {/* Preview Thumbnail */}
                    {execution.images.length > 0 && (
                      <div className="mb-3 rounded-lg overflow-hidden bg-muted aspect-video relative">
                        <img
                          src={execution.images[0].url}
                          alt="Preview"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                        {execution.images.length > 1 && (
                          <div className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-md font-medium backdrop-blur-sm">
                            +{execution.images.length - 1}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-sm text-foreground truncate mb-1">
                            {execution.workflowName || 'Workflow Execution'}
                          </div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>{formatDate(execution.date)}</span>
                          </div>
                        </div>
                        <button
                          onClick={(e) => handleDeleteExecution(execution.id, e)}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive p-1.5 rounded-md hover:bg-destructive/10 transition-all"
                          title="Delete execution"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        <span className="flex items-center gap-1.5 text-muted-foreground bg-muted px-2 py-1 rounded-md">
                          <FileImage className="w-3.5 h-3.5" />
                          <span className="font-medium">{execution.images.length}</span>
                        </span>
                        {execution.executionTime && (
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{formatDuration(execution.executionTime)}</span>
                          </span>
                        )}
                      </div>

                      {selectedExecutionId === execution.id && (
                        <div className="flex items-center gap-1 text-xs text-primary font-medium pt-1">
                          <ChevronRight className="w-4 h-4" />
                          <span>Viewing</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          </>
        )}

        {/* Enhanced Main Gallery Grid - Responsive */}
        <main className="flex-1 overflow-y-auto overscroll-contain">
          {images.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-4 sm:px-6 py-12 sm:py-16">
              <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-3xl bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center mb-4 sm:mb-6 shadow-lg">
                <ImageIcon className="w-12 h-12 sm:w-16 sm:h-16 text-muted-foreground/40" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold mb-2 sm:mb-3 tracking-tight">No images yet</h2>
              <p className="text-muted-foreground mb-6 sm:mb-8 max-w-md text-base sm:text-lg leading-relaxed px-4">
                Execute a workflow in the editor to see generated images appear here in the gallery.
              </p>
              <Button
                onClick={() => {
                  const lastPresetId = localStorage.getItem('last-preset-id');
                  if (lastPresetId) {
                    navigate(`/editor?preset=${lastPresetId}`);
                  } else {
                    navigate('/');
                  }
                }}
                variant="default"
                size="lg"
                className="gap-2"
              >
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                Go to Editor
              </Button>
            </div>
          ) : (
            <div className={`p-3 sm:p-4 md:p-6 ${layout === 'masonry'
              ? 'columns-1 xs:columns-2 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 2xl:columns-6 gap-3 sm:gap-4 space-y-3 sm:space-y-4'
              : 'grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3 sm:gap-4'
              }`}>
              {images.map((image) => (
                <div
                  key={image.id}
                  className={`group relative bg-card border border-border/50 rounded-xl sm:rounded-2xl overflow-hidden hover:shadow-lg hover:shadow-primary/5 active:scale-[0.98] transition-all duration-200 cursor-pointer touch-manipulation ${layout === 'masonry' ? 'break-inside-avoid mb-3 sm:mb-4' : ''
                    }`}
                  onClick={() => handleImageClick(image)}
                >
                  {/* Image Container - Simplified */}
                  <div className="aspect-square relative bg-muted/30 overflow-hidden">
                    <img
                      src={image.url}
                      alt={image.filename || 'Workflow output'}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />

                    {/* Subtle overlay on hover - only for actions */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-200" />

                    {/* Single Quick Action Button - Simplified */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleImageClick(image);
                        }}
                        className="px-4 py-2 bg-white/95 backdrop-blur-sm text-black rounded-lg font-medium text-sm hover:bg-white transition-all shadow-lg flex items-center gap-2"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                        <span className="hidden sm:inline">View</span>
                      </button>
                    </div>

                    {/* Sync Status Badge */}
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <SyncStatusBadge status={image.syncStatus} />
                    </div>

                    {/* Single Essential Badge - Only show if parameters exist */}
                    {image.parameters?.model && (
                      <div className="absolute bottom-2 right-2 bg-black/70 backdrop-blur-sm text-white text-[10px] px-2 py-1 rounded-md font-medium opacity-0 group-hover:opacity-100 transition-opacity truncate max-w-[60%]">
                        {image.parameters.model.split('/').pop()?.split('.')[0] || image.parameters.model}
                      </div>
                    )}
                  </div>

                  {/* Minimal Card Footer - Only essential info */}
                  <div className="p-3 bg-card border-t border-border/30">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate min-w-0 flex-1">
                        {image.nodeLabel || 'Generated Image'}
                      </span>
                      <span className="shrink-0 text-[10px]">
                        {new Date(image.executionDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Load More Button */}
          {viewMode === 'all' && !searchQuery && images.length >= itemsLimit && (
            <div className="p-4 flex justify-center pb-8">
              <Button
                variant="outline"
                size="lg"
                onClick={() => setItemsLimit(prev => prev + ITEMS_PER_PAGE)}
                className="gap-2"
              >
                <ChevronRight className="w-4 h-4 rotate-90" />
                Load More Images
              </Button>
            </div>
          )}
        </main>
      </div>

      {/* Enhanced Image Modal with Better UX - Responsive */}
      {selectedImage && (
        <div
          className="fixed inset-0 bg-black/95 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200 overscroll-contain"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-7xl max-h-[95vh] sm:max-h-[98vh] w-full flex flex-col">
            {/* Close Button - Responsive */}
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-2 right-2 sm:top-4 sm:right-4 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/70 sm:bg-black/60 hover:bg-black/80 backdrop-blur-md flex items-center justify-center text-white transition-all shadow-lg hover:scale-110 active:scale-95 touch-manipulation"
              aria-label="Close"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            {/* Image Container - Responsive */}
            <div className="flex-1 flex items-center justify-center overflow-hidden rounded-xl sm:rounded-2xl bg-black/20 backdrop-blur-sm min-h-0">
              <img
                src={selectedImage.url}
                alt={selectedImage.filename || 'Workflow output'}
                className="max-w-full max-h-[60vh] sm:max-h-[75vh] md:max-h-[85vh] object-contain"
                onClick={(e) => e.stopPropagation()}
                loading="eager"
              />
            </div>

            {/* Navigation Arrows - Responsive */}
            {images.length > 1 && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const currentIndex = images.findIndex(img => img.id === selectedImage.id);
                    const prevIndex = (currentIndex - 1 + images.length) % images.length;
                    setSelectedImage(images[prevIndex]);
                  }}
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/70 sm:bg-black/60 hover:bg-black/80 backdrop-blur-md flex items-center justify-center text-white transition-all shadow-lg hover:scale-110 active:scale-95 touch-manipulation"
                  aria-label="Previous image"
                >
                  <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 rotate-180" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const currentIndex = images.findIndex(img => img.id === selectedImage.id);
                    const nextIndex = (currentIndex + 1) % images.length;
                    setSelectedImage(images[nextIndex]);
                  }}
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/70 sm:bg-black/60 hover:bg-black/80 backdrop-blur-md flex items-center justify-center text-white transition-all shadow-lg hover:scale-110 active:scale-95 touch-manipulation"
                  aria-label="Next image"
                >
                  <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </>
            )}

            {/* Simplified Info Panel - Reduced Cognitive Load */}
            <div className="mt-2 sm:mt-4 bg-card/95 backdrop-blur-md rounded-xl sm:rounded-2xl border border-border/50 shadow-2xl overflow-hidden">
              {/* Essential Info Bar - Always Visible */}
              <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-muted/30 border-b border-border/50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                  {selectedImage.nodeLabel && (
                    <span className="text-xs sm:text-sm font-medium text-foreground truncate">
                      {selectedImage.nodeLabel}
                    </span>
                  )}
                  <span className="text-[10px] sm:text-xs text-muted-foreground">
                    {formatDate(selectedImage.executionDate)}
                  </span>
                  {images.length > 1 && (
                    <span className="text-[10px] sm:text-xs text-muted-foreground hidden sm:inline">
                      {images.findIndex(img => img.id === selectedImage.id) + 1} / {images.length}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownload(selectedImage, e);
                    }}
                    variant="default"
                    size="sm"
                    className="gap-1.5 text-xs h-7 sm:h-8"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Download</span>
                  </Button>
                </div>
              </div>

              {/* Parameter Display - Collapsed by Default to Reduce Overload */}
              <div onClick={(e) => e.stopPropagation()} className="p-3 sm:p-4">
                <ParameterDisplay
                  parameters={selectedImage.parameters}
                  defaultExpanded={false}
                  showExportButtons={true}
                />
              </div>

              {/* Keyboard Hints - Subtle */}
              {images.length > 1 && (
                <div className="px-3 sm:px-4 pb-2 sm:pb-3 border-t border-border/30 pt-2 sm:pt-3">
                  <div className="text-[10px] text-muted-foreground/70 text-center">
                    <kbd className="px-1.5 py-0.5 bg-muted/50 rounded text-[10px]">←</kbd> <kbd className="px-1.5 py-0.5 bg-muted/50 rounded text-[10px]">→</kbd> Navigate • <kbd className="px-1.5 py-0.5 bg-muted/50 rounded text-[10px]">Esc</kbd> Close
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

