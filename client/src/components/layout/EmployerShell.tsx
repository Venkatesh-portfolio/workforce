import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from '../Navbar';
import { BottomNav } from './BottomNav';
import { Home, Users, Clock, Building2 } from 'lucide-react';

export const EmployerShell: React.FC = () => {
  const navItems = [
    { key: 'home', label: 'Home', icon: <Home size={21} />, path: '/employer', end: true },
    { key: 'workers', label: 'Find Workers', icon: <Users size={21} />, path: '/employer/find-workers' },
    { key: 'activity', label: 'Activity', icon: <Clock size={21} />, path: '/employer/activity' },
    { key: 'profile', label: 'Profile', icon: <Building2 size={21} />, path: '/employer/profile' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans">
      <Navbar />
      <main className="flex-1 overflow-y-auto pb-20 md:pb-0 flex flex-col">
        <Outlet />
      </main>
      <BottomNav items={navItems} />
    </div>
  );
};
