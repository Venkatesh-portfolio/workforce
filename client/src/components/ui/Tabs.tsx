import React from 'react';
import { twMerge } from 'tailwind-merge';

export interface TabItem {
  key: string;
  label: string;
  count?: number;
}

export interface TabsProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  items: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  variant?: 'underline' | 'pill';
}

export const Tabs = React.forwardRef<HTMLDivElement, TabsProps>(
  (
    {
      items,
      activeKey,
      onChange,
      variant = 'underline',
      className,
      ...props
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        className={twMerge('flex w-full overflow-x-auto hide-scrollbar', className)}
        {...props}
      >
        <div
          className={twMerge(
            'flex',
            variant === 'underline' ? 'border-b border-slate-200 min-w-full' : 'gap-2'
          )}
        >
          {items.map((item) => {
            const isActive = activeKey === item.key;
            
            if (variant === 'pill') {
              return (
                <button
                  key={item.key}
                  onClick={() => onChange(item.key)}
                  className={twMerge(
                    'flex items-center whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors min-h-[44px]',
                    isActive
                      ? 'bg-brand-blue text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  )}
                >
                  {item.label}
                  {item.count !== undefined && (
                    <span
                      className={twMerge(
                        'ml-2 flex h-5 items-center justify-center rounded-full px-2 text-[10px]',
                        isActive ? 'bg-white/20' : 'bg-slate-200'
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            }

            return (
              <button
                key={item.key}
                onClick={() => onChange(item.key)}
                className={twMerge(
                  'flex items-center whitespace-nowrap border-b-2 px-4 text-sm font-medium transition-colors min-h-[44px]',
                  isActive
                    ? 'border-brand-blue text-brand-blue'
                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                )}
              >
                {item.label}
                {item.count !== undefined && (
                  <span
                    className={twMerge(
                      'ml-2 flex h-5 items-center justify-center rounded-full px-2 text-[10px]',
                      isActive ? 'bg-blue-50 text-brand-blue' : 'bg-slate-100 text-slate-500'
                    )}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }
);

Tabs.displayName = 'Tabs';
