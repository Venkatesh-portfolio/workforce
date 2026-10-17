import React from 'react';
import { NavLink } from 'react-router-dom';

export interface BottomNavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  path: string;
  end?: boolean;
  badge?: number;
}

export interface BottomNavProps {
  items: BottomNavItem[];
  className?: string;
}

export const BottomNav: React.FC<BottomNavProps> = ({ items, className = '' }) => {
  return (
    <nav 
      className={`fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-2px_10px_rgba(0,0,0,0.05)] h-16 md:hidden pb-[env(safe-area-inset-bottom)] ${className}`}
    >
      <div className="flex h-full items-center justify-around px-2">
        {items.slice(0, 5).map((item) => (
          <NavLink
            key={item.key}
            to={item.path}
            end={item.end ?? false}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center w-full h-full gap-0.5 text-[10px] font-medium transition-colors ${
                isActive ? 'text-brand-blue' : 'text-slate-500 hover:text-slate-700'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="relative flex items-center justify-center w-8 h-8">
                  {item.icon}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute top-0 right-0 flex items-center justify-center w-3 h-3 text-[8px] text-white bg-red-500 rounded-full">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};
