import {
  Bell,
  CheckCircle2,
  Globe,
  LogOut,
  PhoneCall,
  Shield,
  User as UserIcon,
  Moon,
  Sun,
  LifeBuoy,
  Settings
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { closeSocket, getSocket } from '../lib/socket';

export const Navbar: React.FC = () => {
  const { user, profile, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    if (user) {
      api.getNotifications(true).then((res) => {
        setUnreadCount(res.length);
        setNotifications(res);
      }).catch(() => {});
    }
  }, [user]);

  // Realtime notification badge
  useEffect(() => {
    if (!user) return;
    const s = getSocket();
    const onNotif = (n: any) => {
      setUnreadCount((c) => c + 1);
      setNotifications((list) => [n, ...list].slice(0, 50));
    };
    s?.on('notification', onNotif);
    return () => {
      s?.off('notification', onNotif);
    };
  }, [user]);

  const [dark, setDark] = useState(() => localStorage.getItem('workforce_theme') === 'dark');
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('workforce_theme', dark ? 'dark' : 'light');
  }, [dark]);

  const handleLangChange = (lang: string) => {
    i18n.changeLanguage(lang);
  };

  const handleMarkAllRead = async () => {
    await api.markAllNotificationsRead().catch(() => {});
    setUnreadCount(0);
    setNotifications([]);
  };

  return (
    <header className="sticky top-0 z-40 bg-navy-800 text-white shadow-md border-b border-navy-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo & Tagline */}
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-brand-blue flex items-center justify-center font-black text-xl tracking-wider text-white shadow-sm">
            W
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
              WORKFORCE
              <span className="text-[10px] uppercase font-semibold bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-500/30">
                BETA
              </span>
            </span>
            <span className="hidden sm:block text-[11px] text-slate-400 font-medium -mt-1">
              {t('tagline')}
            </span>
          </div>
        </Link>

        {/* Center Navigation Links based on Role */}
        {user && (
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {user.role === 'WORKER' && (
              <>
                <Link to="/worker" className="text-slate-200 hover:text-white transition">
                  Home
                </Link>
                <Link to="/worker/discover" className="text-slate-200 hover:text-white transition">
                  Discover
                </Link>
                <Link to="/worker/activity" className="text-slate-200 hover:text-white transition">
                  Activity
                </Link>
                <Link to="/worker/profile" className="text-slate-200 hover:text-white transition">
                  Profile
                </Link>
                <Link to="/ivr" className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-semibold transition">
                  <PhoneCall size={14} />
                  {t('ivr_simulation')}
                </Link>
              </>
            )}

            {user.role === 'EMPLOYER' && (
              <>
                <Link to="/employer" className="text-slate-200 hover:text-white transition">
                  Home
                </Link>
                <Link to="/employer/find-workers" className="text-slate-200 hover:text-white transition">
                  Find Workers
                </Link>
                <Link to="/employer/activity" className="text-slate-200 hover:text-white transition">
                  Activity
                </Link>
                <Link to="/employer/profile" className="text-slate-200 hover:text-white transition">
                  Profile
                </Link>
                <Link to="/employer/activity?tab=post" className="text-sky-300 font-semibold hover:text-sky-200 transition">
                  + {t('post_job')}
                </Link>
                <Link to="/telephone" className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-semibold transition">
                  <PhoneCall size={14} />
                  Phone Access
                </Link>
              </>
            )}

            {user.role === 'SUPER_ADMIN' && (
              <Link to="/superadmin" className="text-amber-300 font-semibold hover:text-amber-200 transition">
                Founder Centre
              </Link>
            )}
            <Link to="/support" className="text-slate-200 hover:text-white transition flex items-center gap-1"><LifeBuoy size={14} />Support</Link>
            {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
              <>
                <Link to="/admin" className="text-amber-400 font-semibold hover:text-amber-300 transition flex items-center gap-1">
                  <Shield size={14} />
                  Live Admin Dashboard
                </Link>
                <Link to="/admin?tab=verifications" className="text-slate-200 hover:text-white transition">
                  Verifications
                </Link>
                <Link to="/admin?tab=disputes" className="text-slate-200 hover:text-white transition">
                  Disputes
                </Link>
                <Link to="/admin?tab=audit" className="text-slate-200 hover:text-white transition">
                  Audit Trail
                </Link>
                <Link to="/telephone" className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-semibold transition">
                  <PhoneCall size={14} />
                  Phone Access
                </Link>
              </>
            )}
          </nav>
        )}

        {/* Right Section: Language, Notifications, User Menu */}
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            onClick={() => setDark(!dark)}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            data-testid="theme-toggle"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-navy-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {/* Language Switcher */}
          <div className="relative flex items-center bg-navy-700 rounded-lg p-1 text-xs border border-navy-600">
            <Globe size={14} className="text-slate-400 ml-1 mr-1" />
            <button
              onClick={() => handleLangChange('en')}
              className={`px-2 py-1 rounded font-medium transition ${
                i18n.language.startsWith('en')
                  ? 'bg-brand-blue text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              onClick={() => handleLangChange('te')}
              className={`px-2 py-1 rounded font-medium transition ${
                i18n.language.startsWith('te')
                  ? 'bg-brand-blue text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              తెలుగు
            </button>
            <button
              onClick={() => handleLangChange('hi')}
              className={`px-2 py-1 rounded font-medium transition ${
                i18n.language.startsWith('hi')
                  ? 'bg-brand-blue text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              हिंदी
            </button>
          </div>

          {user ? (
            <>
              {/* Notification Bell */}
              <div className="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-navy-700 transition relative min-h-[44px] min-w-[44px] flex items-center justify-center"
                  aria-label="Notifications"
                >
                  <Bell size={20} />
                  {unreadCount > 0 && (
                    <span className="absolute top-2 right-2 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                    <div className="p-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                      <span className="font-semibold text-sm">Notifications ({unreadCount} new)</span>
                      {unreadCount > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          className="text-xs text-brand-blue font-medium hover:underline"
                        >
                          Mark all as read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-500">
                          No unread notifications.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className="p-3 hover:bg-slate-50 transition">
                            <p className="text-xs font-medium text-slate-800">{n.message}</p>
                            <span className="text-[10px] text-slate-400 mt-1 block">
                              {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User Role Tag & Logout */}
              <div className="flex items-center gap-2 pl-2 border-l border-navy-700">
                <div className="hidden sm:block text-right">
                  <div className="text-xs font-semibold text-white truncate max-w-[120px]">
                    {profile?.name || profile?.business_name || user.email.split('@')[0]}
                  </div>
                  <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold tracking-wider uppercase bg-blue-500/20 text-blue-300">
                    {user.role}
                  </span>
                </div>

                <Link to="/account" title="Account settings" className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-navy-700 min-h-[44px] min-w-[44px] flex items-center justify-center">
                  <Settings size={18} />
                </Link>
                <button
                  onClick={() => {
                    closeSocket();
                    logout();
                    navigate('/');
                  }}
                  className="p-2 rounded-lg text-slate-300 hover:text-red-400 hover:bg-navy-700 transition min-h-[44px] min-w-[44px] flex items-center justify-center"
                  title={t('logout')}
                >
                  <LogOut size={18} />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/telephone"
                className="px-2.5 py-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 rounded-lg transition min-h-[44px] flex items-center gap-1.5 bg-emerald-950/60 border border-emerald-700/50"
              >
                <PhoneCall size={13} />
                <span className="hidden sm:inline">Phone Access</span>
              </Link>
              <Link
                to="/login"
                className="px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-white rounded-lg transition min-h-[44px] flex items-center"
              >
                {t('login')}
              </Link>
              <Link
                to="/register"
                className="px-3 py-1.5 text-xs font-semibold bg-brand-blue hover:bg-blue-600 text-white rounded-lg transition shadow-sm min-h-[44px] flex items-center"
              >
                {t('register')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
