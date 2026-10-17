import React from 'react';
import { twMerge } from 'tailwind-merge';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'outlined';
  hover?: boolean;
  clickable?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    {
      variant = 'default',
      hover = false,
      clickable = false,
      padding = 'md',
      className,
      children,
      ...props
    },
    ref
  ) => {
    const variants = {
      default: 'bg-white rounded-xl shadow-sm border border-slate-100',
      elevated: 'bg-white rounded-xl shadow-md border border-transparent',
      outlined: 'bg-white rounded-xl border border-slate-200',
    };

    const paddings = {
      none: 'p-0',
      sm: 'p-3',
      md: 'p-4',
      lg: 'p-6',
    };

    const classes = twMerge(
      variants[variant],
      paddings[padding],
      hover ? 'transition-shadow hover:shadow-md' : '',
      clickable ? 'cursor-pointer hover:bg-slate-50 transition-colors' : '',
      className
    );

    return (
      <div ref={ref} className={classes} {...props}>
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';
