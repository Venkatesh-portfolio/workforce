import React from 'react';
import { twMerge } from 'tailwind-merge';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      leadingIcon,
      trailingIcon,
      containerClassName,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <div className={twMerge('flex flex-col w-full', containerClassName)}>
        {label && (
          <label className="mb-1.5 text-sm font-medium text-slate-700">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leadingIcon && (
            <div className="absolute left-3 text-slate-400">
              {leadingIcon}
            </div>
          )}
          <input
            ref={ref}
            disabled={disabled}
            className={twMerge(
              'h-11 w-full rounded-xl border px-3 text-sm transition-colors',
              'focus:outline-none focus:ring-2',
              leadingIcon ? 'pl-10' : '',
              trailingIcon ? 'pr-10' : '',
              error
                ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                : 'border-slate-300 focus:border-brand-blue focus:ring-brand-blue',
              disabled ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white text-slate-900',
              className
            )}
            {...props}
          />
          {trailingIcon && (
            <div className="absolute right-3 text-slate-400">
              {trailingIcon}
            </div>
          )}
        </div>
        {error && (
          <p className="mt-1.5 text-xs text-red-500">{error}</p>
        )}
        {!error && helperText && (
          <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
