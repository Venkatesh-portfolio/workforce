import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LayoutDashboard, Users, UserCheck, Scale, FileText, ChevronLeft, ChevronRight } from 'lucide-react';

export interface AdminSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  className?: string;
  onNavigate?: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({ collapsed, onToggle, className = '', onNavigate }) => {
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';
  const navItems = [
    { key: 'overview', label: 'Overview', icon: <LayoutDashboard size={20} /> },
    { key: 'users', label: 'Users', icon: <Users size={20} /> },
    { key: 'verifications', label: 'Verifications', icon: <UserCheck size={20} /> },
    { key: 'disputes', label: 'Disputes', icon: <Scale size={20} /> },
    { key: 'audit', label: 'Audit Logs', icon: <FileText size={20} /> },
  ];

  return (
    <aside 
      className={`hidden md:flex flex-col bg-[#1A2847] text-white transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-64'
      } ${className}`}
    >
      <div className="flex items-center justify-between h-14 px-4 border-b border-white/10 shrink-0">
        {!collapsed && (
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="font-bold text-lg tracking-tight truncate">WORKFORCE</span>
            <span className="bg-[#0066FF] text-[10px] px-1.5 py-0.5 rounded font-bold tracking-wider shrink-0">ADMIN</span>
          </div>
        )}
        {collapsed && (
          <span className="bg-[#0066FF] text-[10px] px-1.5 py-0.5 rounded font-bold mx-auto">ADM</span>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-4">
        <ul className="space-y-1 px-2">
          {navItems.map((item) => (
              <li key={item.key || 'overview'}>
                <Link
                  to={item.key === 'overview' ? '/admin' : `/admin?tab=${item.key}`}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors whitespace-nowrap ${
                    activeTab === item.key
                      ? 'bg-white/10 text-white border-l-2 border-sky-400'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800 border-l-2 border-transparent'
                  }`}
                  title={collapsed ? item.label : undefined}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="text-sm font-medium">{item.label}</span>}
                </Link>
              </li>
          ))}
        </ul>
      </nav>

      <div className="p-4 border-t border-white/10 shrink-0">
        <button 
          onClick={onToggle}
          className="w-full flex items-center justify-center p-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>
    </aside>
  );
};
