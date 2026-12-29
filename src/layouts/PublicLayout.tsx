import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Globe, Menu, X } from 'lucide-react';
import { MediCareLogo } from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function PublicLayout() {
  const { user } = useAuth();
  const { toggleLang, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardPath = user ? `/${user.role}` : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F9] text-[#28242A]">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E9DCE2]">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A34F6B] rounded-md"
          >
            <MediCareLogo />
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#5A4E55]">
            <Link to="/about" className="hover:text-[#521D32] transition-colors whitespace-nowrap shrink-0">
              {t('navAbout')}
            </Link>
            <Link to="/departments" className="hover:text-[#521D32] transition-colors whitespace-nowrap shrink-0">
              {t('navDepartments')}
            </Link>
            <Link to="/doctors" className="hover:text-[#521D32] transition-colors whitespace-nowrap shrink-0">
              {t('navDoctors')}
            </Link>
            <Link to="/contact" className="hover:text-[#521D32] transition-colors whitespace-nowrap shrink-0">
              {t('navContact')}
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#521D32] bg-[#F6E9EE] hover:bg-[#EDD8E0] rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              aria-label="Switch language between English and Tamil"
            >
              <Globe className="w-4 h-4 text-[#A34F6B]" />
              <span>{t('languageLabel')}</span>
            </button>
            {!user && (
              <Link
                to="/register"
                className="px-4 py-2 text-sm font-semibold text-[#521D32] border border-[#D8C1CB] rounded-xl hover:bg-[#F6E9EE] transition-colors whitespace-nowrap shrink-0 min-h-[40px] inline-flex items-center"
              >
                {t('register')}
              </Link>
            )}
            <Link
              to={dashboardPath}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#6B2843] transition-colors whitespace-nowrap shrink-0 min-h-[40px] inline-flex items-center"
            >
              {user ? t('openDashboard') : t('signIn')}
            </Link>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[#521D32] bg-[#F6E9EE] rounded-xl min-h-[40px]"
              aria-label="Switch language"
            >
              <Globe className="w-4 h-4 text-[#A34F6B]" />
              <span>{t('languageLabel')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 text-[#521D32] rounded-xl hover:bg-[#F6E9EE] min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-[#E9DCE2] bg-white px-4 py-4 flex flex-col gap-1 text-sm font-medium">
            <Link to="/about" onClick={() => setMobileOpen(false)} className="px-3 py-3 rounded-xl text-[#28242A] hover:bg-[#F6E9EE]">
              {t('navAbout')}
            </Link>
            <Link to="/departments" onClick={() => setMobileOpen(false)} className="px-3 py-3 rounded-xl text-[#28242A] hover:bg-[#F6E9EE]">
              {t('navDepartments')}
            </Link>
            <Link to="/doctors" onClick={() => setMobileOpen(false)} className="px-3 py-3 rounded-xl text-[#28242A] hover:bg-[#F6E9EE]">
              {t('navDoctors')}
            </Link>
            <Link to="/contact" onClick={() => setMobileOpen(false)} className="px-3 py-3 rounded-xl text-[#28242A] hover:bg-[#F6E9EE]">
              {t('navContact')}
            </Link>
            {!user && (
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="mt-2 px-4 py-3 text-center font-semibold text-[#521D32] border border-[#D8C1CB] rounded-xl"
              >
                {t('register')}
              </Link>
            )}
            <Link
              to={dashboardPath}
              onClick={() => setMobileOpen(false)}
              className="mt-2 px-4 py-3 text-center font-semibold text-white bg-[#521D32] rounded-xl"
            >
              {user ? t('openDashboard') : t('signIn')}
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#521D32] text-[#F6E9EE] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
          <div className="sm:col-span-2">
            <MediCareLogo inverted />
            <p className="mt-3 text-[#E9D7DF] max-w-md leading-relaxed">
              {t('footerDesc')}
            </p>
            <p className="mt-3 text-xs text-[#DFC4CF]">{t('footerAddress')}</p>
            <p className="mt-1 text-xs text-[#DFC4CF] font-mono tabular-nums">
              {t('footerPhone')} · {t('footerHours')}
            </p>
          </div>
          <div>
            <p className="font-semibold text-white">{t('footerHospital')}</p>
            <div className="mt-3 flex flex-col gap-2.5 text-[#E9D7DF]">
              <Link to="/about" className="hover:text-white">{t('navAbout')}</Link>
              <Link to="/departments" className="hover:text-white">{t('navDepartments')}</Link>
              <Link to="/doctors" className="hover:text-white">{t('navDoctors')}</Link>
              <Link to="/contact" className="hover:text-white">{t('navContact')}</Link>
            </div>
          </div>
          <div>
            <p className="font-semibold text-white">{t('footerPortals')}</p>
            <div className="mt-3 flex flex-col gap-2.5 text-[#E9D7DF]">
              <Link to="/login/patient" className="hover:text-white">{t('patientLoginTitle')}</Link>
              <Link to="/login/doctor" className="hover:text-white">{t('doctorLoginTitle')}</Link>
              <Link to="/login/admin" className="hover:text-white">{t('adminLoginTitle')}</Link>
              <Link to="/register" className="hover:text-white">{t('registerTitle')}</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/15 py-5 px-4 text-center text-xs text-[#DFC4CF]">
          {t('footerNotice')}
        </div>
      </footer>
    </div>
  );
}
