import React from 'react';
import { Bell, MapPin, ArrowLeft, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export interface TopBarProps {
  title?: string;
  showLocation?: boolean;
  showNotifications?: boolean;
  showBack?: boolean;
  onBack?: () => void;
  className?: string;
  onMenuClick?: () => void;
  showMenu?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  title,
  showLocation,
  showNotifications,
  showBack,
  onBack,
  className = '',
  onMenuClick,
  showMenu
}) => {
  const { user, profile } = useAuth();
  return (
    <header className={`sticky top-0 z-30 h-14 bg-white border-b border-slate-100 shadow-sm flex items-center justify-between px-4 ${className}`}>
      <div className="flex items-center gap-3">
        {showMenu && (
          <button onClick={onMenuClick} className="p-1 -ml-1 text-slate-600 hover:text-slate-900 md:hidden">
            <Menu size={24} />
          </button>
        )}
        {showBack ? (
          <button onClick={onBack} className="p-1 -ml-1 text-slate-600 hover:text-slate-900">
            <ArrowLeft size={24} />
          </button>
        ) : showLocation ? (
          <div className="flex items-center gap-1.5 text-slate-700">
            <MapPin size={18} className="text-[#0066FF]" />
            <span className="text-sm font-medium">Karimnagar</span>
          </div>
        ) : null}
        
        {title && (
          <h1 className="text-base font-semibold text-slate-900">{title}</h1>
        )}
      </div>

      <div className="flex items-center gap-3">
        {showNotifications && user && (
          <button className="relative p-2 text-slate-600 hover:text-slate-900" aria-label="Notifications">
            <Bell size={20} />
          </button>
        )}
        {user && (
          <button className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200 overflow-hidden">
            {profile?.photo_url ? (
              <img
                src={profile.photo_url}
                alt={profile.name || profile.business_name || user.email}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-semibold text-slate-600">
                {(profile?.name || profile?.business_name || user.email).charAt(0).toUpperCase()}
              </span>
            )}
          </button>
        )}
      </div>
    </header>
  );
};
