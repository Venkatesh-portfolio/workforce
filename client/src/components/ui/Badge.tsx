import React from 'react';
import { twMerge } from 'tailwind-merge';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'error' | 'info' | 'neutral';
  size?: 'sm' | 'md';
  dot?: boolean;
  icon?: React.ReactNode;
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      variant = 'neutral',
      size = 'md',
      dot = false,
      icon,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const variants = {
      success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      warning: 'bg-amber-50 text-amber-700 border-amber-200',
      error: 'bg-red-50 text-red-700 border-red-200',
      info: 'bg-blue-50 text-blue-700 border-blue-200',
      neutral: 'bg-slate-100 text-slate-600 border-slate-200',
    };

    const dotColors = {
      success: 'bg-emerald-500',
      warning: 'bg-amber-500',
      error: 'bg-red-500',
      info: 'bg-blue-500',
      neutral: 'bg-slate-400',
    };

    const sizes = {
      sm: 'text-[10px] px-1.5 py-0.5',
      md: 'text-xs px-2 py-0.5',
    };

    const classes = twMerge(
      'inline-flex items-center justify-center rounded-full border font-medium',
      variants[variant],
      sizes[size],
      className
    );

    return (
      <span ref={ref} className={classes} {...props}>
        {dot && (
          <span className={twMerge('mr-1.5 h-1.5 w-1.5 rounded-full', dotColors[variant])} />
        )}
        {!dot && icon && <span className="mr-1">{icon}</span>}
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';
