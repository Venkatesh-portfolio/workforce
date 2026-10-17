import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AdminSidebar } from './AdminSidebar';
import { TopBar } from './TopBar';

export const AdminShell: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-slate-100 font-sans">
      {/* Desktop Sidebar */}
      <AdminSidebar 
        collapsed={collapsed} 
        onToggle={() => setCollapsed(!collapsed)} 
      />

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full flex flex-col bg-[#1A2847]">
            <AdminSidebar 
              collapsed={false} 
              onToggle={() => setMobileMenuOpen(false)} 
              onNavigate={() => setMobileMenuOpen(false)}
              className="w-full !flex h-full"
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Mobile Topbar */}
        <div className="md:hidden">
          <TopBar 
            title="ADMIN" 
            showNotifications 
            showMenu
            onMenuClick={() => setMobileMenuOpen(true)}
          />
        </div>

        {/* Desktop Topbar */}
        <div className="hidden md:block">
           <TopBar 
            title="Dashboard" 
            showNotifications 
          />
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-100">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
