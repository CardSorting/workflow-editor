import React from 'react';
import { clsx } from 'clsx';

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea: React.FC<TextareaProps> = ({ className, ...props }) => {
  return (
    <textarea
      className={clsx(
        'flex min-h-[2.5rem] w-full rounded-lg border border-input bg-card px-3 py-2 text-sm',
        'placeholder:text-muted-foreground',
        'focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted',
        'resize-none overflow-hidden',
        className
      )}
      {...props}
    />
  );
};

