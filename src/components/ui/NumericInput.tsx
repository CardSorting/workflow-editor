import React, { useRef, useState, useCallback, useEffect } from 'react';
import { clsx } from 'clsx';
import { ChevronUp, ChevronDown } from 'lucide-react';

interface NumericInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  value: number | string;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  showButtons?: boolean;
  compact?: boolean;
}

export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  min,
  max,
  step = 1,
  showButtons = true,
  compact = false,
  className,
  onKeyDown: parentOnKeyDown,
  onWheel: parentOnWheel,
  onClick: parentOnClick,
  onMouseDown: parentOnMouseDown,
  onKeyUp: parentOnKeyUp,
  ...props
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const lastAdjustTimeRef = useRef<number>(0);
  const wheelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Parse current value
  const numValue = typeof value === 'string' ? parseFloat(value) || 0 : value;

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (wheelTimeoutRef.current) {
        clearTimeout(wheelTimeoutRef.current);
      }
    };
  }, []);

  // Increment/decrement with step (rate limited)
  const adjustValue = useCallback((delta: number, useLargeStep = false) => {
    const now = Date.now();
    const timeSinceLastAdjust = now - lastAdjustTimeRef.current;
    
    // Rate limit: minimum 50ms between adjustments for normal steps, 100ms for large steps
    const minInterval = useLargeStep ? 100 : 50;
    if (timeSinceLastAdjust < minInterval) {
      return;
    }
    
    lastAdjustTimeRef.current = now;
    
    // Calculate step size (limit large steps to prevent excessive jumps)
    let stepSize: number;
    if (!useLargeStep) {
      stepSize = step;
    } else {
      // For large steps, use a multiplier but cap it based on the step size
      // Small steps (0.01, 0.1) can use 10x multiplier
      // Larger steps (1+) should use smaller multiplier (5x max)
      const multiplier = step < 0.1 ? 10 : step < 1 ? 5 : 3;
      const largeStep = step * multiplier;
      
      // Cap the maximum step size to prevent huge jumps
      // For very large ranges, limit step to 1% of the range or 100, whichever is smaller
      if (min !== undefined && max !== undefined) {
        const range = max - min;
        const maxStep = Math.min(range * 0.01, 100);
        stepSize = Math.min(largeStep, maxStep);
      } else {
        // Absolute cap of 100 for any single step
        stepSize = Math.min(largeStep, 100);
      }
    }
    
    // Clamp value to min/max
    let newValue = numValue + delta * stepSize;
    if (min !== undefined && newValue < min) newValue = min;
    if (max !== undefined && newValue > max) newValue = max;
    
    // Only update if value actually changed
    if (newValue !== numValue) {
      onChange(newValue);
    }
  }, [numValue, min, max, step, onChange]);

  // Handle keyboard events (with repeat rate limiting)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const delta = e.key === 'ArrowUp' ? 1 : -1;
      adjustValue(delta, e.shiftKey);
    }
    parentOnKeyDown?.(e);
  };

  // Handle mouse wheel (with debouncing to prevent excessive scrolling)
  const handleWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    if (isFocused && document.activeElement === inputRef.current) {
      e.preventDefault();
      
      // Clear any pending wheel adjustment
      if (wheelTimeoutRef.current) {
        clearTimeout(wheelTimeoutRef.current);
      }
      
      // Debounce wheel events - only process after a short delay
      wheelTimeoutRef.current = setTimeout(() => {
        const delta = e.deltaY < 0 ? 1 : -1;
        adjustValue(delta, e.shiftKey);
        wheelTimeoutRef.current = null;
      }, 50); // Wait 50ms before processing wheel event
    }
    parentOnWheel?.(e);
  };

  // Handle input change
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    if (inputValue === '' || inputValue === '-') {
      onChange(0);
      return;
    }
    const parsed = parseFloat(inputValue);
    if (!isNaN(parsed)) {
      // Clamp value to min/max
      let clamped = parsed;
      if (min !== undefined && clamped < min) clamped = min;
      if (max !== undefined && clamped > max) clamped = max;
      onChange(clamped);
    }
  };

  // Handle increment button (rate limited)
  const handleIncrement = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    adjustValue(1, false);
    // Small delay to ensure focus works after state update
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  // Handle decrement button (rate limited)
  const handleDecrement = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    adjustValue(-1, false);
    // Small delay to ensure focus works after state update
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  // Handle input events to prevent node selection
  const handleInputClick = (e: React.MouseEvent<HTMLInputElement>) => {
    e.stopPropagation();
    parentOnClick?.(e);
  };

  const handleInputMouseDown = (e: React.MouseEvent<HTMLInputElement>) => {
    e.stopPropagation();
    parentOnMouseDown?.(e);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    handleKeyDown(e);
  };

  const handleInputKeyUp = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    parentOnKeyUp?.(e);
  };

  return (
    <div className={clsx('relative flex items-center', compact ? 'gap-0' : 'gap-1')}>
      <input
        ref={inputRef}
        type="number"
        value={value}
        onChange={handleChange}
        onKeyDown={handleInputKeyDown}
        onKeyUp={handleInputKeyUp}
        onWheel={handleWheel}
        onClick={handleInputClick}
        onMouseDown={handleInputMouseDown}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        min={min}
        max={max}
        step={step}
        className={clsx(
          'flex h-8 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm',
          'placeholder:text-muted-foreground',
          'focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary',
          'disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted',
          showButtons && 'pr-8',
          className
        )}
        {...props}
      />
      {showButtons && (
        <div className="absolute right-1 flex flex-col h-6 border border-input rounded bg-card">
          <button
            type="button"
            onClick={handleIncrement}
            onMouseDown={(e) => e.preventDefault()}
            className={clsx(
              'flex items-center justify-center h-3 w-5 rounded-t border-b border-input',
              'hover:bg-accent active:bg-accent/80',
              'transition-colors',
              'focus:outline-none',
              max !== undefined && numValue >= max && 'opacity-50 cursor-not-allowed'
            )}
            disabled={max !== undefined && numValue >= max}
            title="Increment (↑ or Shift+↑ for larger step, rate limited)"
          >
            <ChevronUp className="w-2.5 h-2.5" />
          </button>
          <button
            type="button"
            onClick={handleDecrement}
            onMouseDown={(e) => e.preventDefault()}
            className={clsx(
              'flex items-center justify-center h-3 w-5 rounded-b',
              'hover:bg-accent active:bg-accent/80',
              'transition-colors',
              'focus:outline-none',
              min !== undefined && numValue <= min && 'opacity-50 cursor-not-allowed'
            )}
            disabled={min !== undefined && numValue <= min}
            title="Decrement (↓ or Shift+↓ for larger step, rate limited)"
          >
            <ChevronDown className="w-2.5 h-2.5" />
          </button>
        </div>
      )}
    </div>
  );
};

