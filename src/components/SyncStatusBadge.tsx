/**
 * Sync Status Badge Component
 * Displays the sync status of gallery images
 */

import React from 'react';
import { CheckCircle2, Clock, AlertCircle, RefreshCw, XCircle, AlertTriangle } from 'lucide-react';
import type { SyncStatus } from '../stores/galleryStore';
import { useGalleryStore } from '../stores/galleryStore';
import { Button } from './ui/Button';

interface SyncStatusBadgeProps {
  status?: SyncStatus;
  className?: string;
  showLabel?: boolean;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  status,
  className = '',
  showLabel = false,
}) => {
  if (!status || status === 'synced') {
    return (
      <div className={`inline-flex items-center gap-1 ${className}`} title="Synced to backend">
        <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
        {showLabel && <span className="text-xs text-green-600">Synced</span>}
      </div>
    );
  }

  if (status === 'syncing') {
    return (
      <div className={`inline-flex items-center gap-1 ${className}`} title="Syncing to backend...">
        <RefreshCw className="w-3.5 h-3.5 text-blue-500 animate-spin" />
        {showLabel && <span className="text-xs text-blue-600">Syncing</span>}
      </div>
    );
  }

  if (status === 'pending') {
    return (
      <div className={`inline-flex items-center gap-1 ${className}`} title="Pending sync">
        <Clock className="w-3.5 h-3.5 text-yellow-500" />
        {showLabel && <span className="text-xs text-yellow-600">Pending</span>}
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div className={`inline-flex items-center gap-1 ${className}`} title="Sync failed">
        <XCircle className="w-3.5 h-3.5 text-red-500" />
        {showLabel && <span className="text-xs text-red-600">Failed</span>}
      </div>
    );
  }

  if (status === 'conflict') {
    return (
      <div className={`inline-flex items-center gap-1 ${className}`} title="Sync conflict detected">
        <AlertCircle className="w-3.5 h-3.5 text-orange-500" />
        {showLabel && <span className="text-xs text-orange-600">Conflict</span>}
      </div>
    );
  }

  return null;
};

/**
 * Sync Status Panel Component
 * Shows overall sync statistics and allows manual sync
 */
export const SyncStatusPanel: React.FC = () => {
  const { getSyncStats, getUnsyncedImages, processSyncQueue, isBatchSyncing } = useGalleryStore();
  const stats = getSyncStats();
  const unsyncedCount = getUnsyncedImages().length;

  const handleManualSync = async () => {
    await processSyncQueue();
  };

  if (stats.total === 0) {
    return null;
  }

  const syncPercentage = stats.total > 0 ? Math.round((stats.synced / stats.total) * 100) : 0;

  return (
    <div className="bg-card border border-border/50 rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">Sync Status</h3>
          {isBatchSyncing && (
            <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          {syncPercentage}% synced
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
          <span className="text-muted-foreground">Synced:</span>
          <span className="font-medium">{stats.synced}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-yellow-500" />
          <span className="text-muted-foreground">Pending:</span>
          <span className="font-medium">{stats.pending}</span>
        </div>
        {stats.failed > 0 && (
          <div className="flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5 text-red-500" />
            <span className="text-muted-foreground">Failed:</span>
            <span className="font-medium">{stats.failed}</span>
          </div>
        )}
        {stats.conflicts > 0 && (
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
            <span className="text-muted-foreground">Conflicts:</span>
            <span className="font-medium">{stats.conflicts}</span>
          </div>
        )}
      </div>

      {unsyncedCount > 0 && (
        <Button
          onClick={handleManualSync}
          disabled={isBatchSyncing}
          variant="outline"
          size="sm"
          className="w-full gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isBatchSyncing ? 'animate-spin' : ''}`} />
          Sync {unsyncedCount} {unsyncedCount === 1 ? 'image' : 'images'}
        </Button>
      )}
    </div>
  );
};
