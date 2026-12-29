import { useState, type FormEvent } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export function ContactPage() {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError(t('errNameShort'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('errInvalidEmail'));
      return;
    }
    if (message.trim().length < 10) {
      setError(t('errMessageShort'));
      return;
    }
    setError('');
    setSubmitted(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
      <div className="lg:col-span-5 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#521D32]">{t('contactTitle')}</h1>
          <p className="mt-2 text-sm text-[#6B5F66] leading-relaxed">{t('contactDesc')}</p>
        </div>

        <div className="space-y-4 text-sm text-[#28242A] bg-white border border-[#E9DCE2] rounded-2xl p-6">
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#A34F6B] mt-1 shrink-0" />
            <div>
              <p className="font-semibold text-[#521D32]">{t('campusTitle')}</p>
              <p className="text-[#6B5F66] mt-0.5">{t('footerAddress')}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-4 h-4 text-[#A34F6B] mt-1 shrink-0" />
            <div>
              <p className="font-semibold text-[#521D32]">{t('phoneTitle')}</p>
              <p className="text-[#6B5F66] font-mono tabular-nums mt-0.5">{t('footerPhone')}</p>
              <p className="text-xs text-[#7D6F77] mt-0.5">{t('footerHours')}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-4 h-4 text-[#A34F6B] mt-1 shrink-0" />
            <div>
              <p className="font-semibold text-[#521D32]">{t('emailTitle')}</p>
              <p className="text-[#6B5F66] mt-0.5">desk@medicaresecure.demo</p>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-white border border-[#E9DCE2] rounded-2xl p-6 sm:p-8">
        {submitted ? (
          <div className="py-10 text-center">
            <h2 className="text-lg font-semibold text-[#521D32]">{t('inquirySentTitle')}</h2>
            <p className="mt-2 text-sm text-[#6B5F66] max-w-md mx-auto leading-relaxed">
              {t('inquirySentDesc')}
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setName('');
                setEmail('');
                setMessage('');
              }}
              className="mt-6 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-[#521D32] border border-[#DECED6] rounded-xl hover:bg-[#F6E9EE]"
            >
              {t('sendAnother')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <h2 className="text-lg font-semibold text-[#521D32]">{t('sendMsgTitle')}</h2>
            {error && (
              <p className="text-sm text-[#9F1239] bg-[#FDECEF] border border-[#F5C6CE] rounded-xl px-4 py-3">
                {error}
              </p>
            )}
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="contact-name">
                {t('fullName')}
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="contact-email">
                {t('emailAddress')}
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1.5" htmlFor="contact-message">
                {t('messageLabel')}
              </label>
              <textarea
                id="contact-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
                required
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors"
            >
              {t('submitInquiry')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
