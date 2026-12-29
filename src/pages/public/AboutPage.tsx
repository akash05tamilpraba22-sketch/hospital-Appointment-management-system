import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

export function AboutPage() {
  const { t } = useLanguage();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-8 sm:p-10 lg:p-12">
        <div className="max-w-3xl">
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-[#521D32] leading-tight">
            {t('aboutTitle')}
          </h1>
          <p className="mt-4 text-base text-[#6B5F66] leading-relaxed">{t('aboutLead')}</p>
          <p className="mt-3 text-sm text-[#6B5F66] leading-relaxed">{t('aboutBody')}</p>
          <div className="mt-7">
            <Link
              to="/doctors"
              className="min-h-[44px] inline-flex items-center px-6 py-3 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors"
            >
              {t('heroCtaSecondary')}
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { num: '01', title: t('aboutPillar1Title'), text: t('aboutPillar1Desc') },
          { num: '02', title: t('aboutPillar2Title'), text: t('aboutPillar2Desc') },
          { num: '03', title: t('aboutPillar3Title'), text: t('aboutPillar3Desc') },
        ].map((item) => (
          <div key={item.num} className="bg-white border border-[#E9DCE2] rounded-2xl p-6">
            <p className="text-xs font-mono font-semibold text-[#A34F6B]">{item.num}</p>
            <h2 className="mt-2 text-base font-semibold text-[#521D32]">{item.title}</h2>
            <p className="mt-2 text-sm text-[#6B5F66] leading-relaxed">{item.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
