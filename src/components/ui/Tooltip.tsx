import React, { useState, useRef, useEffect } from 'react';
import { clsx } from 'clsx';

interface TooltipProps {
  children: React.ReactElement;
  content: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  maxWidth?: number;
}

export const Tooltip: React.FC<TooltipProps> = ({
  children,
  content,
  side = 'top',
  delay = 300,
  maxWidth = 200,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const showTooltip = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      setIsVisible(true);
    }, delay);
  };

  const hideTooltip = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsVisible(false);
  };

  useEffect(() => {
    if (isVisible && triggerRef.current && tooltipRef.current) {
      // Use requestAnimationFrame to ensure tooltip is rendered and measured correctly
      requestAnimationFrame(() => {
        if (!triggerRef.current || !tooltipRef.current) return;
        
        const triggerRect = triggerRef.current.getBoundingClientRect();
        const tooltipRect = tooltipRef.current.getBoundingClientRect();
        const gap = 6;
        const padding = 8;

        let top = 0;
        let left = 0;

        switch (side) {
          case 'top':
            top = triggerRect.top - tooltipRect.height - gap;
            left = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
            // Keep tooltip within viewport
            if (left < padding) left = padding;
            if (left + tooltipRect.width > window.innerWidth - padding) {
              left = window.innerWidth - tooltipRect.width - padding;
            }
            break;
          case 'bottom':
            top = triggerRect.bottom + gap;
            left = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
            // Keep tooltip within viewport
            if (left < padding) left = padding;
            if (left + tooltipRect.width > window.innerWidth - padding) {
              left = window.innerWidth - tooltipRect.width - padding;
            }
            break;
          case 'left':
            top = triggerRect.top + (triggerRect.height - tooltipRect.height) / 2;
            left = triggerRect.left - tooltipRect.width - gap;
            // Keep tooltip within viewport
            if (top < padding) top = padding;
            if (top + tooltipRect.height > window.innerHeight - padding) {
              top = window.innerHeight - tooltipRect.height - padding;
            }
            break;
          case 'right':
            top = triggerRect.top + (triggerRect.height - tooltipRect.height) / 2;
            left = triggerRect.right + gap;
            // Keep tooltip within viewport
            if (top < padding) top = padding;
            if (top + tooltipRect.height > window.innerHeight - padding) {
              top = window.innerHeight - tooltipRect.height - padding;
            }
            break;
        }

        setPosition({ top, left });
      });
    }
  }, [isVisible, side, maxWidth]);

  return (
    <div
      ref={wrapperRef}
      className="relative inline-block"
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
      onFocus={showTooltip}
      onBlur={hideTooltip}
    >
      <div
        ref={(node) => {
          triggerRef.current = node?.firstElementChild as HTMLElement | null;
        }}
      >
        {children}
      </div>
      {isVisible && (
        <div
          ref={tooltipRef}
          className={clsx(
            'fixed z-50 px-2 py-1.5 text-xs font-medium text-white bg-gray-900 dark:bg-gray-800 rounded-md shadow-lg pointer-events-none',
            'animate-in fade-in-0 zoom-in-95 duration-200',
            'break-words leading-relaxed'
          )}
          style={{
            top: isVisible && position.top > 0 ? `${position.top}px` : '-9999px',
            left: isVisible && position.left > 0 ? `${position.left}px` : '-9999px',
            maxWidth: `${maxWidth}px`,
            minWidth: '80px',
          }}
        >
          {content}
          <div
            className={clsx(
              'absolute w-1.5 h-1.5 bg-gray-900 dark:bg-gray-800 rotate-45',
              side === 'top' && 'bottom-[-3px] left-1/2 -translate-x-1/2',
              side === 'bottom' && 'top-[-3px] left-1/2 -translate-x-1/2',
              side === 'left' && 'right-[-3px] top-1/2 -translate-y-1/2',
              side === 'right' && 'left-[-3px] top-1/2 -translate-y-1/2'
            )}
          />
        </div>
      )}
    </div>
  );
};

