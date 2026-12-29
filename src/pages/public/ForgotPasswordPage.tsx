import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { api, extractApiError } from '../../services/api';

export function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [step, setStep] = useState<'request' | 'confirm' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('errInvalidEmail'));
      return;
    }
    try {
      await api.post('/auth/password-reset/request', { email: email.trim() });
      setStatus(t('resetRequestedNote'));
      setStep('confirm');
    } catch (err: unknown) {
      setError(extractApiError(err, t('resetOfflineError')).message);
    }
  };

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (
      newPassword.length < 10 ||
      !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])/.test(newPassword)
    ) {
      setError(t('errPasswordWeak'));
      return;
    }
    try {
      await api.post('/auth/password-reset/confirm', {
        email: email.trim(),
        otp_code: otpCode,
        new_password: newPassword,
      });
      setStep('done');
    } catch (err: unknown) {
      setError(extractApiError(err, t('errAuthFailed')).message);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-6 sm:p-8 shadow-[0_2px_10px_rgba(82,29,50,0.05)]">
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('resetTitle')}</h1>
        <p className="mt-1.5 text-sm text-[#6B5F66]">{t('resetSubtitle')}</p>

        {error && (
          <p className="mt-4 text-sm text-[#9F1239] bg-[#FDECEF] border border-[#F5C6CE] rounded-xl px-4 py-3 leading-relaxed">
            {error}
          </p>
        )}
        {status && step === 'confirm' && (
          <p className="mt-4 text-sm text-[#521D32] bg-[#F6E9EE] border border-[#E2CCD6] rounded-xl px-4 py-3 leading-relaxed">
            {status}
          </p>
        )}

        {step === 'request' && (
          <form onSubmit={handleRequest} noValidate className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="fp-email">
                {t('emailAddress')}
              </label>
              <input
                id="fp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors"
            >
              {t('requestOtpBtn')}
            </button>
          </form>
        )}

        {step === 'confirm' && (
          <form onSubmit={handleConfirm} noValidate className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="fp-otp">
                {t('otpLabel')}
              </label>
              <input
                id="fp-otp"
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono tracking-widest border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="fp-newpw">
                {t('newPasswordLabel')}
              </label>
              <div className="relative">
                <input
                  id="fp-newpw"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-3.5 pr-20 py-2.5 text-sm border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] px-2.5 rounded-lg text-xs font-semibold text-[#6B5F66] hover:bg-[#F6E9EE] inline-flex items-center gap-1"
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPassword ? t('hidePassword') : t('showPassword')}</span>
                </button>
              </div>
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors"
            >
              {t('confirmResetBtn')}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-6 text-sm">
            <p className="font-semibold text-[#521D32]">{t('resetDoneTitle')}</p>
            <p className="mt-1 text-[#6B5F66]">{t('resetDoneDesc')}</p>
            <Link
              to="/login"
              className="inline-flex items-center min-h-[44px] mt-4 px-5 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl"
            >
              {t('backToSignIn')}
            </Link>
          </div>
        )}

        <p className="mt-6 text-xs text-[#6B5F66] text-center">
          <Link to="/login" className="text-[#A34F6B] font-semibold hover:underline">
            {t('backToSignIn')}
          </Link>
        </p>
      </div>
    </div>
  );
}
