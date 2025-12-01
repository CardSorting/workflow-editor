import React from 'react';
import { clsx } from 'clsx';

interface LoadingSkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
  animation?: 'pulse' | 'wave';
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  className,
  variant = 'rectangular',
  width,
  height,
  animation: _animation = 'pulse',
}) => {
  const baseClasses = 'relative overflow-hidden';
  
  const variantClasses = {
    text: 'rounded h-4',
    circular: 'rounded-full',
    rectangular: 'rounded-lg',
  };

  const style: React.CSSProperties = {
    width: typeof width === 'number' ? `${width}px` : width,
    height: typeof height === 'number' ? `${height}px` : height,
    backgroundColor: 'hsl(var(--muted))',
  };

  return (
    <div
      className={clsx(
        baseClasses,
        variantClasses[variant],
        className
      )}
      style={style}
    />
  );
};

// Pre-built skeleton patterns
export const NodePaletteSkeleton: React.FC = () => (
  <div className="p-4 space-y-3">
    <LoadingSkeleton height={40} className="mb-3" />
    <LoadingSkeleton height={40} className="mb-4" />
    {[...Array(8)].map((_, i) => (
      <div key={i} className="flex items-center gap-2">
        <LoadingSkeleton variant="circular" width={8} height={8} />
        <LoadingSkeleton height={20} className="flex-1" />
      </div>
    ))}
  </div>
);

export const PropertiesPanelSkeleton: React.FC = () => (
  <div className="p-4 space-y-4">
    <div className="space-y-2 mb-6">
      <LoadingSkeleton height={20} width="60%" />
      <LoadingSkeleton height={16} width="40%" />
    </div>
    {[...Array(4)].map((_, i) => (
      <div key={i} className="space-y-2">
        <LoadingSkeleton height={16} width="30%" />
        <LoadingSkeleton height={40} />
      </div>
    ))}
  </div>
);

export const PresetCardSkeleton: React.FC = () => (
  <div className="bg-card border border-border rounded-lg p-5 space-y-3">
    <LoadingSkeleton height={20} width="70%" />
    <LoadingSkeleton height={14} />
    <LoadingSkeleton height={14} width="90%" />
    <div className="flex gap-3">
      <LoadingSkeleton height={24} width={60} />
      <LoadingSkeleton height={24} width={80} />
    </div>
    <div className="flex gap-2">
      <LoadingSkeleton height={24} width={60} />
      <LoadingSkeleton height={24} width={60} />
    </div>
  </div>
);

