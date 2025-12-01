/**
 * Zustand store for managing workflow execution gallery
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { ImageGenerationParameters } from '../utils/imageParameters';
import { apiClient } from '../services/api';

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed' | 'conflict';

export interface GalleryImage {
  id: string;
  url: string;
  thumbnailUrl?: string;
  filename?: string;
  size?: number;
  nodeId: string;
  nodeLabel?: string;
  executionId: string;
  executionDate: Date;
  workflowName?: string;
  // Comprehensive generation parameters
  parameters?: ImageGenerationParameters;
  // Sync status tracking
  syncStatus?: SyncStatus;
  backendId?: string; // ID from backend if synced
  lastSyncAttempt?: Date;
  syncError?: string;
}

export interface GalleryExecution {
  id: string;
  date: Date;
  workflowName?: string;
  images: GalleryImage[];
  promptId?: string;
  status: 'completed' | 'failed' | 'pending';
  executionTime?: number;
}

interface SyncQueueItem {
  imageId: string;
  image: GalleryImage;
  retryCount: number;
  lastAttempt?: Date;
}

interface GalleryState {
  executions: GalleryExecution[];
  syncingToBackend: boolean;
  syncQueue: SyncQueueItem[];
  isBatchSyncing: boolean;
  lastBatchSync?: Date;
  
  // Actions
  addExecution: (execution: Omit<GalleryExecution, 'id' | 'date'>) => string;
  addImagesToExecution: (executionId: string, images: Omit<GalleryImage, 'id' | 'executionId' | 'executionDate'>[]) => void;
  syncImageToBackend: (image: GalleryImage) => Promise<void>;
  queueImageForSync: (image: GalleryImage) => void;
  processSyncQueue: () => Promise<void>;
  syncBatch: (images: GalleryImage[]) => Promise<void>;
  markImageSynced: (imageId: string, backendId: string) => void;
  markImageSyncFailed: (imageId: string, error: string) => void;
  resolveConflict: (imageId: string, useBackend: boolean) => void;
  removeExecution: (executionId: string) => void;
  clearGallery: () => void;
  getExecutionImages: (executionId?: string) => GalleryImage[];
  getLatestImages: (limit?: number) => GalleryImage[];
  getUnsyncedImages: () => GalleryImage[];
  getSyncStats: () => { total: number; synced: number; pending: number; failed: number; conflicts: number };
  loadFromBackend: () => Promise<void>;
}

export const useGalleryStore = create<GalleryState>()(
  persist(
    (set, get) => ({
      executions: [],
      syncingToBackend: false,
      syncQueue: [],
      isBatchSyncing: false,
      lastBatchSync: undefined,

      addExecution: (execution) => {
        const id = `exec-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
        const newExecution: GalleryExecution = {
          ...execution,
          id,
          date: new Date(),
        };
        
        set((state) => ({
          executions: [newExecution, ...state.executions],
        }));
        
        return id;
      },

      addImagesToExecution: (executionId, images) => {
        set((state) => {
          const execution = state.executions.find((e) => e.id === executionId);
          if (!execution) return state;

          const newImages: GalleryImage[] = images.map((img) => ({
            ...img,
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
            executionId,
            executionDate: new Date(),
            syncStatus: 'pending' as SyncStatus,
          }));

          const updatedState = {
            executions: state.executions.map((e) =>
              e.id === executionId
                ? { ...e, images: [...e.images, ...newImages] }
                : e
            ),
          };
          
          // Queue images for batch sync instead of immediate sync
          newImages.forEach((image) => {
            get().queueImageForSync(image);
          });

          // Process sync queue after a short delay (batch sync)
          setTimeout(() => {
            get().processSyncQueue().catch((error) => {
              console.error('Failed to process sync queue:', error);
            });
          }, 1000); // Wait 1 second to batch multiple images

          return updatedState;
        });
      },

      queueImageForSync: (image: GalleryImage) => {
        // Skip if already synced or syncing
        if (image.syncStatus === 'synced' || image.syncStatus === 'syncing') {
          return;
        }

        set((state) => {
          const existingInQueue = state.syncQueue.find((item) => item.imageId === image.id);
          if (existingInQueue) {
            return state; // Already queued
          }

          return {
            syncQueue: [
              ...state.syncQueue,
              {
                imageId: image.id,
                image,
                retryCount: 0,
              },
            ],
          };
        });
      },

      processSyncQueue: async () => {
        const state = get();
        if (state.isBatchSyncing || state.syncQueue.length === 0) {
          return;
        }

        set({ isBatchSyncing: true });

        // Get up to 10 images from queue for batch sync
        const batch = state.syncQueue.slice(0, 10);
        const batchImageIds = new Set(batch.map((b) => b.imageId));
        const imagesToSync = batch.map((item) => item.image);

        try {
          // Update sync status to 'syncing'
          set((currentState) => ({
            executions: currentState.executions.map((exec) => ({
              ...exec,
              images: exec.images.map((img) =>
                imagesToSync.some((syncImg) => syncImg.id === img.id)
                  ? { ...img, syncStatus: 'syncing' as SyncStatus, lastSyncAttempt: new Date() }
                  : img
              ),
            })),
          }));

          // Sync batch
          await get().syncBatch(imagesToSync);

          // Remove processed items from queue
          set((currentState) => ({
            syncQueue: currentState.syncQueue.filter(
              (item) => !batchImageIds.has(item.imageId)
            ),
            lastBatchSync: new Date(),
          }));
        } catch (error) {
          console.error('Batch sync failed:', error);
          // Mark failed items for retry
          set((currentState) => ({
            syncQueue: currentState.syncQueue.map((item) => {
              if (batchImageIds.has(item.imageId)) {
                return {
                  ...item,
                  retryCount: item.retryCount + 1,
                  lastAttempt: new Date(),
                };
              }
              return item;
            }),
          }));
        } finally {
          set({ isBatchSyncing: false });
        }
      },

      syncBatch: async (images: GalleryImage[]) => {
        if (images.length === 0) return;

        try {
          const imageData = images.map((image) => {
            const params = image.parameters || {};
            const execution = get().executions.find((e) => e.id === image.executionId);
            
            return {
              image_url: image.url,
              image_filename: image.filename,
              file_size: image.size,
              positive_prompt: params.prompt || '',
              negative_prompt: params.negativePrompt || '',
              steps: params.steps,
              cfg_scale: params.cfgScale,
              seed: params.seed,
              width: params.width,
              height: params.height,
              sampler: params.sampler,
              scheduler: params.scheduler,
              model: params.model,
              prompt_id: execution?.promptId,
              generation_time: execution?.executionTime,
              workflow_name: execution?.workflowName || image.workflowName,
              node_id: image.nodeId,
              node_label: image.nodeLabel,
            };
          });

          // Try batch sync first, fallback to individual syncs
          try {
            const results = await apiClient.saveGalleryImagesBatch(imageData);
            
            // Process results
            results.forEach((result, index) => {
              const image = images[index];
              if (result.success && result.id) {
                get().markImageSynced(image.id, result.id);
              } else {
                get().markImageSyncFailed(image.id, result.error || 'Unknown error');
              }
            });
          } catch (batchError) {
            // Fallback to individual syncs if batch fails
            console.warn('Batch sync failed, falling back to individual syncs:', batchError);
            for (const image of images) {
              try {
                const result = await apiClient.saveGalleryImage(imageData[images.indexOf(image)]);
                get().markImageSynced(image.id, result.id);
              } catch (error) {
                get().markImageSyncFailed(image.id, error instanceof Error ? error.message : 'Sync failed');
              }
            }
          }
        } catch (error) {
          console.error('Batch sync error:', error);
          throw error;
        }
      },

      syncImageToBackend: async (image: GalleryImage) => {
        // Use queue system instead
        get().queueImageForSync(image);
        await get().processSyncQueue();
      },

      markImageSynced: (imageId: string, backendId: string) => {
        set((state) => ({
          executions: state.executions.map((exec) => ({
            ...exec,
            images: exec.images.map((img) =>
              img.id === imageId
                ? {
                    ...img,
                    syncStatus: 'synced' as SyncStatus,
                    backendId,
                    lastSyncAttempt: new Date(),
                    syncError: undefined,
                  }
                : img
            ),
          })),
        }));
      },

      markImageSyncFailed: (imageId: string, error: string) => {
        set((state) => ({
          executions: state.executions.map((exec) => ({
            ...exec,
            images: exec.images.map((img) =>
              img.id === imageId
                ? {
                    ...img,
                    syncStatus: 'failed' as SyncStatus,
                    lastSyncAttempt: new Date(),
                    syncError: error,
                  }
                : img
            ),
          })),
        }));
      },

      resolveConflict: (imageId: string, useBackend: boolean) => {
        set((state) => ({
          executions: state.executions.map((exec) => ({
            ...exec,
            images: exec.images.map((img) => {
              if (img.id === imageId) {
                if (useBackend) {
                  // Use backend version - mark as synced
                  return {
                    ...img,
                    syncStatus: 'synced' as SyncStatus,
                    syncError: undefined,
                  };
                } else {
                  // Use local version - mark as conflict resolved, queue for sync
                  const updated = {
                    ...img,
                    syncStatus: 'pending' as SyncStatus,
                    syncError: undefined,
                  };
                  get().queueImageForSync(updated);
                  return updated;
                }
              }
              return img;
            }),
          })),
        }));
      },

      loadFromBackend: async () => {
        try {
          const backendImages = await apiClient.getGalleryImages();
          const state = get();
          
          // Create a map of backend images by URL for conflict detection
          const backendImageMap = new Map<string, typeof backendImages[0]>();
          backendImages.forEach((img) => {
            backendImageMap.set(img.image_url, img);
          });
          
          // Check for conflicts: local images with same URL but different data
          const conflicts: Array<{ localImage: GalleryImage; backendImage: typeof backendImages[0] }> = [];
          
          state.executions.forEach((exec) => {
            exec.images.forEach((localImage) => {
              const backendImage = backendImageMap.get(localImage.url);
              if (backendImage && localImage.syncStatus !== 'synced') {
                // Check if there's a conflict (different metadata)
                const localParams = localImage.parameters || {};
                const backendParams = {
                  prompt: backendImage.positive_prompt,
                  steps: backendImage.steps,
                  cfgScale: backendImage.cfg_scale,
                };
                
                // Simple conflict detection: different prompts or parameters
                if (
                  localParams.prompt !== backendParams.prompt ||
                  localParams.steps !== backendParams.steps ||
                  localParams.cfgScale !== backendParams.cfgScale
                ) {
                  conflicts.push({ localImage, backendImage });
                } else {
                  // No conflict - mark as synced
                  get().markImageSynced(localImage.id, backendImage.id);
                }
              }
            });
          });
          
          // Mark conflicts
          conflicts.forEach(({ localImage }) => {
            set((currentState) => ({
              executions: currentState.executions.map((exec) => ({
                ...exec,
                images: exec.images.map((img) =>
                  img.id === localImage.id
                    ? { ...img, syncStatus: 'conflict' as SyncStatus }
                    : img
                ),
              })),
            }));
          });
          
          // Convert backend images to gallery format
          // Group by creation date to create executions
          const imageMap = new Map<string, GalleryImage[]>();
          
          backendImages.forEach((img) => {
            // Skip if already exists locally
            const existsLocally = state.executions.some((exec) =>
              exec.images.some((localImg) => localImg.url === img.image_url)
            );
            if (existsLocally) return;
            
            const dateKey = new Date(img.created_at).toISOString().split('T')[0];
            if (!imageMap.has(dateKey)) {
              imageMap.set(dateKey, []);
            }
            
            const galleryImage: GalleryImage = {
              id: img.id,
              url: img.image_url,
              filename: img.image_filename,
              size: img.file_size,
              nodeId: 'backend',
              nodeLabel: 'Backend Generation',
              executionId: `backend-${dateKey}`,
              executionDate: new Date(img.created_at),
              syncStatus: 'synced' as SyncStatus,
              backendId: img.id,
              parameters: {
                prompt: img.positive_prompt,
                negativePrompt: img.negative_prompt,
                steps: img.steps,
                cfgScale: img.cfg_scale,
                seed: img.seed,
                width: img.width,
                height: img.height,
                sampler: img.sampler,
                scheduler: img.scheduler,
                model: img.model,
              },
            };
            
            imageMap.get(dateKey)!.push(galleryImage);
          });
          
          // Create executions from backend images
          const backendExecutions: GalleryExecution[] = Array.from(imageMap.entries()).map(([dateKey, images]) => ({
            id: `backend-${dateKey}`,
            date: new Date(dateKey),
            images,
            status: 'completed' as const,
          }));
          
          // Merge with existing executions (avoid duplicates)
          set((currentState) => {
            const existingIds = new Set(currentState.executions.map((e) => e.id));
            const newExecutions = backendExecutions.filter((e) => !existingIds.has(e.id));
            
            return {
              executions: [...newExecutions, ...currentState.executions],
            };
          });
        } catch (error) {
          console.error('Failed to load gallery from backend:', error);
          // Don't throw - allow local storage to continue working
        }
      },

      getUnsyncedImages: () => {
        return get()
          .executions.flatMap((exec) => exec.images)
          .filter((img) => !img.syncStatus || img.syncStatus === 'pending' || img.syncStatus === 'failed');
      },

      getSyncStats: () => {
        const allImages = get().executions.flatMap((exec) => exec.images);
        return {
          total: allImages.length,
          synced: allImages.filter((img) => img.syncStatus === 'synced').length,
          pending: allImages.filter((img) => img.syncStatus === 'pending' || !img.syncStatus).length,
          failed: allImages.filter((img) => img.syncStatus === 'failed').length,
          conflicts: allImages.filter((img) => img.syncStatus === 'conflict').length,
        };
      },

      removeExecution: (executionId) => {
        set((state) => ({
          executions: state.executions.filter((e) => e.id !== executionId),
        }));
      },

      clearGallery: () => {
        set({ executions: [] });
      },

      getExecutionImages: (executionId) => {
        if (executionId) {
          const execution = get().executions.find((e) => e.id === executionId);
          return execution?.images || [];
        }
        // Return all images from all executions
        return get().executions.flatMap((e) => e.images);
      },

      getLatestImages: (limit = 50) => {
        const allImages = get().getExecutionImages();
        return allImages
          .sort((a, b) => b.executionDate.getTime() - a.executionDate.getTime())
          .slice(0, limit);
      },
    }),
    {
      name: 'workflow-gallery-storage',
      storage: createJSONStorage(() => localStorage),
      // Convert dates to ISO strings for storage and back to Dates on load
      // Exclude transient state from persistence
      partialize: (state) => ({
        executions: state.executions.map((exec) => ({
          ...exec,
          date: exec.date.toISOString(),
          images: exec.images.map((img) => ({
            ...img,
            executionDate: img.executionDate.toISOString(),
            lastSyncAttempt: img.lastSyncAttempt?.toISOString(),
          })),
        })),
        // Don't persist sync queue or batch sync state
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Restore Date objects
          state.executions = state.executions.map((exec) => ({
            ...exec,
            date: new Date(exec.date as unknown as string),
            images: exec.images.map((img) => ({
              ...img,
              executionDate: new Date(img.executionDate as unknown as string),
              lastSyncAttempt: img.lastSyncAttempt ? new Date(img.lastSyncAttempt as unknown as string) : undefined,
            })),
          }));
          
          // Initialize sync queue with unsynced images
          const unsyncedImages = state.executions
            .flatMap((exec) => exec.images)
            .filter((img) => !img.syncStatus || img.syncStatus === 'pending' || img.syncStatus === 'failed');
          
          if (unsyncedImages.length > 0) {
            // Queue unsynced images for sync
            setTimeout(() => {
              const store = useGalleryStore.getState();
              unsyncedImages.forEach((img) => {
                store.queueImageForSync(img);
              });
              store.processSyncQueue().catch(console.error);
            }, 2000); // Wait 2 seconds after hydration
          }
        }
      },
    }
  )
);

