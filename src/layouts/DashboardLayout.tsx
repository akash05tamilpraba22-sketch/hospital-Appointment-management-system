import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Globe, LogOut, Menu, X } from 'lucide-react';
import { MediCareLogo } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export function DashboardLayout({
  portalTitle,
  items,
}: {
  portalTitle: string;
  items: NavItem[];
}) {
  const { user, logout, isPreviewSession } = useAuth();
  const { toggleLang, t } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-white text-[#28242A]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#3A1222]/55 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Dark Maroon Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#521D32] text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/15 shrink-0">
          <Link to="/" className="shrink-0">
            <MediCareLogo inverted />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 text-[#F6E9EE] rounded-lg hover:bg-white/10"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 border-b border-white/12 bg-[#3A1222]/45">
          <p className="text-[11px] font-semibold tracking-wide uppercase text-[#F6E9EE]/80">
            {portalTitle}
          </p>
          <p className="mt-1 text-sm font-semibold text-white truncate">{user?.full_name}</p>
          <p className="text-xs text-[#E9D7DF] truncate">{user?.email}</p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#A34F6B] text-white shadow-sm'
                      : 'text-[#F6E9EE]/85 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/15">
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#F6E9EE] hover:bg-white/12 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t('signOut')}</span>
          </button>
        </div>
      </aside>

      {/* White Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-white">
        {isPreviewSession && (
          <div className="bg-[#F6E9EE] border-b border-[#E5CCD6] px-4 sm:px-6 py-2 text-xs text-[#521D32]">
            {t('previewBanner')}
          </div>
        )}

        <header className="h-16 bg-white border-b border-[#E9DCE2] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-[#521D32] rounded-xl hover:bg-[#F6E9EE] min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-[#521D32] truncate">{portalTitle}</span>
          </div>

          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#521D32] bg-[#F6E9EE] hover:bg-[#EDD8E0] rounded-xl transition-colors whitespace-nowrap min-h-[38px]"
              aria-label="Switch language between English and Tamil"
            >
              <Globe className="w-4 h-4 text-[#A34F6B]" />
              <span>{t('languageLabel')}</span>
            </button>
            <Link
              to="/"
              className="hidden sm:inline-block text-sm font-medium text-[#6B5F66] hover:text-[#521D32] whitespace-nowrap"
            >
              {t('publicWebsite')}
            </Link>
          </div>
        </header>

        <main className="flex-1 bg-[#FAF8F9] p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl w-full mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
