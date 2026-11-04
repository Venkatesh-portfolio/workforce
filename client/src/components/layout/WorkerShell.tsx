import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from '../Navbar';
import { BottomNav } from './BottomNav';
import { IncomingOfferAlert } from '../realtime/IncomingOfferAlert';
import { Home, Search, Clock, User } from 'lucide-react';

export const WorkerShell: React.FC = () => {
  const navItems = [
    { key: 'home', label: 'Home', icon: <Home size={21} />, path: '/worker', end: true },
    { key: 'discover', label: 'Discover', icon: <Search size={21} />, path: '/worker/discover' },
    { key: 'activity', label: 'Activity', icon: <Clock size={21} />, path: '/worker/activity' },
    { key: 'profile', label: 'Profile', icon: <User size={21} />, path: '/worker/profile' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans">
      <Navbar />
      <main className="flex-1 overflow-y-auto pb-20 md:pb-0 flex flex-col">
        <Outlet />
      </main>
      <BottomNav items={navItems} />
      <IncomingOfferAlert />
    </div>
  );
};
