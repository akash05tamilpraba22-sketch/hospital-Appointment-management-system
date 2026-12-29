import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export function RegisterPage() {
  const { t } = useLanguage();
  const { registerPatient, backendReachable, databaseConnected, databaseError, loading } = useAuth();

  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Female');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [reasonForVisit, setReasonForVisit] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [generatedPatientId, setGeneratedPatientId] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError(t('errNameShort'));
      return;
    }
    const parsedAge = Number(age);
    if (!age.trim() || Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 120) {
      setError(t('errInvalidAge'));
      return;
    }
    const digits = phone.replace(/\D/g, '').replace(/^91/, '');
    if (digits.length !== 10) {
      setError(t('errInvalidMobile'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('errInvalidEmail'));
      return;
    }
    if (
      password.length < 10 ||
      !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])/.test(password)
    ) {
      setError(t('errPasswordWeak'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('errPasswordMismatch'));
      return;
    }
    if (!consent) {
      setError(t('errConsentRequired'));
      return;
    }

    const res = await registerPatient({
      full_name: fullName.trim(),
      email: email.trim(),
      phone: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
      password,
      age: Math.floor(parsedAge),
      gender,
      reason_for_visit: reasonForVisit.trim() || undefined,
    });
    if (!res.ok) {
      setError(res.error || t('errAuthFailed'));
      return;
    }
    setGeneratedPatientId(res.patientId || null);
    setSuccess(true);
  };

  if (success) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E9DCE2] rounded-2xl p-8 text-center shadow-[0_2px_10px_rgba(82,29,50,0.05)]">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#F6E9EE] text-[#521D32] flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#521D32]">{t('regSuccessTitle')}</h1>
          {generatedPatientId && (
            <p className="mt-3 inline-block text-sm font-mono font-semibold text-[#521D32] bg-[#F6E9EE] border border-[#E2CCD6] rounded-xl px-4 py-2">
              {t('patientIdLabel')}: {generatedPatientId}
            </p>
          )}
          <p className="mt-3 text-sm text-[#6B5F66] leading-relaxed">{t('regSuccessDesc')}</p>
          <Link
            to="/login/patient"
            className="mt-6 min-h-[44px] inline-flex items-center px-6 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors"
          >
            {t('patientLoginTitle')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-6 sm:p-8 shadow-[0_2px_10px_rgba(82,29,50,0.05)]">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#521D32]">
          {t('registerTitle')}
        </h1>
        <p className="mt-1.5 text-sm text-[#6B5F66]">{t('registerSubtitle')}</p>

        <div className="mt-4 bg-[#F6E9EE] border border-[#E9DCE2] rounded-xl px-4 py-3 text-xs text-[#521D32] leading-relaxed">
          {t('autoIdNote')}
        </div>

        {backendReachable && !databaseConnected && databaseError && (
          <p className="mt-4 text-sm text-[#9F1239] bg-[#FDECEF] border border-[#F5C6CE] rounded-xl px-4 py-3 leading-relaxed">
            {databaseError}
          </p>
        )}

        {error && (
          <p className="mt-4 text-sm text-[#9F1239] bg-[#FDECEF] border border-[#F5C6CE] rounded-xl px-4 py-3 leading-relaxed">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="reg-name">
                {t('fullName')}
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="reg-age">
                {t('ageLabel')}
              </label>
              <input
                id="reg-age"
                type="number"
                min={0}
                max={120}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="reg-gender">
                {t('genderLabel')}
              </label>
              <select
                id="reg-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              >
                <option value="Female">{t('genderFemale')}</option>
                <option value="Male">{t('genderMale')}</option>
                <option value="Other">{t('genderOther')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="reg-phone">
                {t('mobileLabel')}
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                placeholder="+91 98400 12345"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="reg-email">
                {t('emailAddress')}
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="reg-reason">
                {t('visitReasonLabel')}
              </label>
              <textarea
                id="reg-reason"
                rows={3}
                value={reasonForVisit}
                onChange={(e) => setReasonForVisit(e.target.value)}
                placeholder={t('visitReasonPlaceholder')}
                className="w-full px-3.5 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="reg-pw">
                {t('password')}
              </label>
              <div className="relative">
                <input
                  id="reg-pw"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-3.5 pr-16 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] px-2 rounded-lg text-xs font-semibold text-[#6B5F66] hover:bg-[#F6E9EE]"
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="reg-confirm">
                {t('confirmPassword')}
              </label>
              <div className="relative">
                <input
                  id="reg-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-3.5 pr-16 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] px-2 rounded-lg text-xs font-semibold text-[#6B5F66] hover:bg-[#F6E9EE]"
                  aria-label={showConfirm ? t('hidePassword') : t('showPassword')}
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#6B5F66]">{t('passwordRuleNote')}</p>

          <label className="flex items-start gap-2.5 text-xs text-[#28242A] leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 rounded border-[#DECED6] accent-[#521D32]"
            />
            <span>{t('consentLabel')}</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors disabled:opacity-60"
          >
            {loading ? t('creatingAccount') : t('createAccountBtn')}
          </button>
        </form>

        <p className="mt-6 text-xs text-center text-[#6B5F66]">
          {t('haveAccount')}{' '}
          <Link to="/login/patient" className="font-semibold text-[#A34F6B] hover:underline">
            {t('patientLoginTitle')}
          </Link>
        </p>
        <p className="mt-2 text-[11px] text-center text-[#7D6F77]">{t('noPublicStaffSignup')}</p>
      </div>
    </div>
  );
}
