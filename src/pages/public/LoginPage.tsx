import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, RefreshCw, ShieldCheck, Stethoscope, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { API_DISPLAY_HOST } from '../../services/api';
import type { UserRole } from '../../types/models';

const ROLE_META: Record<
  UserRole,
  {
    icon: typeof User;
    titleKey: 'patientLoginTitle' | 'doctorLoginTitle' | 'adminLoginTitle';
    descKey: 'patientLoginDesc' | 'doctorLoginDesc' | 'adminLoginDesc';
    portalPath: string;
    loginPath: string;
  }
> = {
  patient: {
    icon: User,
    titleKey: 'patientLoginTitle',
    descKey: 'patientLoginDesc',
    portalPath: '/patient',
    loginPath: '/login/patient',
  },
  doctor: {
    icon: Stethoscope,
    titleKey: 'doctorLoginTitle',
    descKey: 'doctorLoginDesc',
    portalPath: '/doctor',
    loginPath: '/login/doctor',
  },
  admin: {
    icon: ShieldCheck,
    titleKey: 'adminLoginTitle',
    descKey: 'adminLoginDesc',
    portalPath: '/admin',
    loginPath: '/login/admin',
  },
};

export function LoginRoleSelectPage() {
  const { t } = useLanguage();
  const { backendReachable, databaseConnected, healthError, recheckBackend } = useAuth();
  const [checking, setChecking] = useState(false);
  const [showHealthDetail, setShowHealthDetail] = useState(false);

  const isHealthy = backendReachable && databaseConnected;

  const handleRecheck = async () => {
    setChecking(true);
    const ok = await recheckBackend();
    setShowHealthDetail(!ok);
    setChecking(false);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-[#521D32]">
          {t('chooseRoleTitle')}
        </h1>
        <p className="mt-3 text-base text-[#6B5F66] leading-relaxed">{t('chooseRoleDesc')}</p>

        <div className="mt-5 inline-flex items-center gap-3 text-xs bg-white border border-[#E9DCE2] rounded-xl px-4 py-2">
          <span className={isHealthy ? 'text-[#521D32] font-semibold' : 'text-[#6B5F66]'}>
            {isHealthy
              ? t('apiConnected')
              : backendReachable
                ? t('apiDbOffline')
                : `${t('apiOffline')} (${API_DISPLAY_HOST})`}
          </span>
          <button
            type="button"
            onClick={() => void handleRecheck()}
            disabled={checking}
            className="inline-flex items-center gap-1 font-semibold text-[#A34F6B] hover:underline whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{t('recheckBtn')}</span>
          </button>
        </div>
        {showHealthDetail && !isHealthy && healthError && (
          <p className="mt-3 text-xs text-[#9F1239] bg-[#FDECEF] border border-[#F5C6CE] rounded-xl px-4 py-2.5 leading-relaxed">
            {healthError}
          </p>
        )}
      </div>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
        {(['patient', 'doctor', 'admin'] as UserRole[]).map((role) => {
          const meta = ROLE_META[role];
          const Icon = meta.icon;
          return (
            <Link
              key={role}
              to={meta.loginPath}
              className="group bg-white border border-[#E9DCE2] rounded-2xl p-7 flex flex-col justify-between shadow-[0_1px_3px_rgba(82,29,50,0.04)] hover:border-[#A34F6B] hover:shadow-[0_6px_20px_rgba(82,29,50,0.08)] transition-all"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-[#F6E9EE] text-[#521D32] flex items-center justify-center">
                  <Icon className="w-6 h-6" />
                </div>
                <h2 className="mt-5 text-xl font-bold text-[#521D32]">{t(meta.titleKey)}</h2>
                <p className="mt-2 text-sm text-[#6B5F66] leading-relaxed">{t(meta.descKey)}</p>
              </div>
              <div className="mt-7 pt-4 border-t border-[#F0E5EA] flex items-center justify-between text-sm font-semibold text-[#A34F6B]">
                <span>{t('loginBtn')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-8 bg-[#F6E9EE]/70 border border-[#E9DCE2] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#521D32]">{t('noAccount')}</p>
          <p className="text-xs text-[#6B5F66] mt-0.5">{t('noPublicStaffSignup')}</p>
        </div>
        <Link
          to="/register"
          className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#A34F6B] rounded-xl hover:bg-[#8E415B] transition-colors inline-flex items-center justify-center whitespace-nowrap"
        >
          {t('registerTitle')}
        </Link>
      </div>
    </div>
  );
}

export function RoleLoginPage({ role }: { role: UserRole }) {
  const { t } = useLanguage();
  const {
    backendReachable,
    databaseConnected,
    healthError,
    loading,
    recheckBackend,
    loginWithApi,
    enterLocalPreview,
  } = useAuth();
  const navigate = useNavigate();

  const meta = ROLE_META[role];
  const Icon = meta.icon;
  const isHealthy = backendReachable && databaseConnected;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaStep, setMfaStep] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [checkingApi, setCheckingApi] = useState(false);

  const handleRecheck = async () => {
    setCheckingApi(true);
    const ok = await recheckBackend();
    if (ok) {
      setError('');
    }
    setCheckingApi(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('errInvalidEmail'));
      return;
    }
    if (!password) {
      setError(t('errAuthFailed'));
      return;
    }

    const res = await loginWithApi(
      email.trim(),
      password,
      role,
      mfaStep ? mfaCode.trim() : undefined,
    );
    if (res.ok && res.role === role) {
      navigate(meta.portalPath);
      return;
    }
    if (res.mfaRequired) {
      setMfaStep(true);
    }
    setError(res.error || t('errAuthFailed'));
  };

  const handlePreview = () => {
    enterLocalPreview(role);
    navigate(meta.portalPath);
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <Link
        to="/login"
        className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-[#6B5F66] hover:text-[#521D32] mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('switchRolePortal')}</span>
      </Link>

      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-6 sm:p-8 shadow-[0_2px_10px_rgba(82,29,50,0.05)]">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#521D32] text-[#F6E9EE] flex items-center justify-center shrink-0">
            <Icon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
              {t(meta.titleKey)}
            </h1>
            <p className="mt-1 text-sm text-[#6B5F66] leading-relaxed">{t(meta.descKey)}</p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 text-xs bg-[#FAF8F9] border border-[#E9DCE2] rounded-xl px-3.5 py-2.5">
          <span className={isHealthy ? 'text-[#521D32] font-semibold' : 'text-[#6B5F66]'}>
            {isHealthy
              ? t('apiConnected')
              : backendReachable
                ? t('apiDbOffline')
                : `${t('apiOffline')} (${API_DISPLAY_HOST})`}
          </span>
          <button
            type="button"
            onClick={() => void handleRecheck()}
            disabled={checkingApi}
            className="inline-flex items-center gap-1 font-semibold text-[#A34F6B] hover:underline whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingApi ? 'animate-spin' : ''}`} />
            <span>{t('recheckBtn')}</span>
          </button>
        </div>

        {(error || (!isHealthy && healthError)) && (
          <p className="mt-4 text-sm text-[#9F1239] bg-[#FDECEF] border border-[#F5C6CE] rounded-xl px-4 py-3 leading-relaxed">
            {error || healthError}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor={`login-email-${role}`}>
              {t('emailAddress')}
            </label>
            <input
              id={`login-email-${role}`}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={role === 'patient' ? 'name@example.com' : `${role}@medicaresecure.demo`}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#521D32]" htmlFor={`login-pw-${role}`}>
                {t('password')}
              </label>
              <Link to="/forgot-password" className="text-xs font-medium text-[#A34F6B] hover:underline">
                {t('forgotPassword')}
              </Link>
            </div>
            <div className="relative">
              <input
                id={`login-pw-${role}`}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] pl-3.5 pr-20 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] px-2.5 rounded-lg text-xs font-semibold text-[#6B5F66] hover:bg-[#F6E9EE] hover:text-[#521D32] inline-flex items-center gap-1"
                aria-label={showPassword ? t('hidePassword') : t('showPassword')}
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPassword ? t('hidePassword') : t('showPassword')}</span>
              </button>
            </div>
          </div>

          {mfaStep && (
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor={`login-mfa-${role}`}>
                {t('mfaLabel')}
              </label>
              <input
                id={`login-mfa-${role}`}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono tracking-widest border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors disabled:opacity-60"
          >
            {loading ? t('signingIn') : t('loginBtn')}
          </button>
        </form>

        {!isHealthy && (
          <div className="mt-6 pt-5 border-t border-[#F0E5EA]">
            <p className="text-xs text-[#6B5F66] leading-relaxed mb-3">{t('previewDesc')}</p>
            <button
              type="button"
              onClick={handlePreview}
              className="w-full min-h-[44px] py-2.5 text-sm font-semibold text-[#521D32] bg-[#F6E9EE] border border-[#E2CCD6] rounded-xl hover:bg-[#EEDBE3] transition-colors"
            >
              {t('previewThisRole')}
            </button>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-[#F0E5EA] text-center text-xs text-[#6B5F66]">
          {role === 'patient' ? (
            <p>
              {t('noAccount')}{' '}
              <Link to="/register" className="font-semibold text-[#A34F6B] hover:underline">
                {t('registerTitle')}
              </Link>
            </p>
          ) : (
            <p>{t('noPublicStaffSignup')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
