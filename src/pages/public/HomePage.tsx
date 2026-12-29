import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, FileText, MapPin, Phone, QrCode, ShieldCheck, Video } from 'lucide-react';
import { DoctorAvatar } from '../../components/ui/Primitives';
import { useHospital } from '../../context/HospitalContext';
import { useLanguage, type TranslationKey } from '../../context/LanguageContext';
import { formatINR } from '../../utils/format';

export function HomePage() {
  const { departments, doctors } = useHospital();
  const { t } = useLanguage();

  const activeDepts = departments.filter((d) => d.is_active);
  const featuredDoctors = doctors.filter((d) => d.is_verified && d.user.is_active).slice(0, 3);

  const deptLabel = (code: string, fallback: string) => {
    const key = `dept_${code}` as TranslationKey;
    const translated = t(key);
    return translated && translated !== key ? translated : fallback;
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-[#E9DCE2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="max-w-3xl">
            <p className="inline-block text-xs font-semibold tracking-wide text-[#A34F6B] bg-[#F6E9EE] px-3 py-1.5 rounded-lg">
              {t('heroKicker')}
            </p>
            <h1 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#521D32] leading-[1.15]">
              {t('heroTitle')}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#6B5F66] leading-relaxed max-w-2xl">
              {t('heroSubtitle')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/login"
                className="min-h-[46px] px-6 py-3 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>{t('signIn')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register"
                className="min-h-[46px] px-6 py-3 text-sm font-semibold text-white bg-[#A34F6B] rounded-xl hover:bg-[#8E415B] transition-colors inline-flex items-center whitespace-nowrap"
              >
                {t('registerTitle')}
              </Link>
              <Link
                to="/doctors"
                className="min-h-[46px] px-6 py-3 text-sm font-semibold text-[#521D32] border border-[#DECED6] rounded-xl hover:bg-[#F6E9EE] transition-colors inline-flex items-center whitespace-nowrap"
              >
                {t('heroCtaSecondary')}
              </Link>
            </div>
            <p className="mt-6 text-xs text-[#7D6F77]">{t('heroMeta')}</p>
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="max-w-2xl mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#521D32]">
            {t('servicesTitle')}
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#6B5F66]">{t('servicesDesc')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: CalendarCheck, title: t('svc1Title'), desc: t('svc1Desc') },
            { icon: QrCode, title: t('svc2Title'), desc: t('svc2Desc') },
            { icon: Video, title: t('svc3Title'), desc: t('svc3Desc') },
            { icon: FileText, title: t('svc4Title'), desc: t('svc4Desc') },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white border border-[#E9DCE2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(82,29,50,0.03)]"
              >
                <div className="w-10 h-10 rounded-xl bg-[#F6E9EE] text-[#521D32] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#521D32]">{item.title}</h3>
                <p className="mt-2 text-sm text-[#6B5F66] leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 12 Medical Departments */}
      <section className="bg-white border-y border-[#E9DCE2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#521D32]">
                {t('deptTitle')}
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#6B5F66]">{t('deptDesc')}</p>
            </div>
            <Link
              to="/departments"
              className="text-sm font-semibold text-[#A34F6B] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t('viewAllDepts')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {activeDepts.map((dept) => {
              const docCount = doctors.filter(
                (d) => d.department_id === dept.id && d.is_verified && d.user.is_active,
              ).length;
              return (
                <Link
                  key={dept.id}
                  to={`/doctors?department=${dept.id}`}
                  className="bg-[#FAF8F9] border border-[#E9DCE2] rounded-2xl p-5 hover:border-[#A34F6B] hover:bg-[#F6E9EE]/60 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <p className="text-[11px] font-mono font-semibold text-[#A34F6B]">{dept.code}</p>
                    <h3 className="mt-1 text-base font-semibold text-[#521D32]">
                      {deptLabel(dept.code, dept.name)}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#6B5F66] line-clamp-2 leading-relaxed">
                      {dept.description}
                    </p>
                  </div>
                  <p className="mt-4 text-xs font-medium text-[#521D32] tabular-nums">
                    {docCount} {docCount === 1 ? t('verifiedSpecialist') : t('verifiedSpecialists')}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Doctors */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#521D32]">
              {t('featuredTitle')}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#6B5F66]">{t('featuredDesc')}</p>
          </div>
          <Link
            to="/doctors"
            className="text-sm font-semibold text-[#A34F6B] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>{t('viewAllDoctors')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredDoctors.map((doc) => (
            <div
              key={doc.id}
              className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden flex flex-col shadow-[0_1px_3px_rgba(82,29,50,0.04)]"
            >
              <DoctorAvatar doctor={doc} size="card" />
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-[#A34F6B]">
                    {deptLabel(doc.department.code, doc.department.name)} · {doc.qualification}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-[#521D32]">{doc.user.full_name}</h3>
                  <p className="text-sm text-[#6B5F66]">{doc.specialization}</p>
                  <p className="mt-2 text-xs text-[#7D6F77]">
                    {doc.experience_years} {t('yearsExp')} ·{' '}
                    {doc.accepts_video ? t('videoAvailable') : t('inPersonOnly')}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-[#F0E5EA] flex items-center justify-between gap-3">
                  <span className="text-sm font-mono font-semibold text-[#521D32] tabular-nums">
                    {formatINR(doc.consultation_fee)}
                  </span>
                  <Link
                    to={`/doctors/${doc.id}`}
                    className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] inline-flex items-center whitespace-nowrap"
                  >
                    {t('viewSchedule')}
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Portal Entry & Contact Band */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-[#521D32] text-white rounded-3xl p-8 sm:p-10 lg:p-12">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F6E9EE] mb-3">
              <ShieldCheck className="w-4 h-4" />
              <span>{t('brand')}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{t('ctaTitle')}</h2>
            <p className="mt-3 text-sm sm:text-base text-[#F6E9EE]/85 leading-relaxed max-w-xl">
              {t('ctaDesc')}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/login"
                className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-[#521D32] bg-[#F6E9EE] rounded-xl hover:bg-white transition-colors inline-flex items-center whitespace-nowrap"
              >
                {t('ctaPrimary')}
              </Link>
              <Link
                to="/contact"
                className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white border border-white/30 rounded-xl hover:bg-white/10 transition-colors inline-flex items-center whitespace-nowrap"
              >
                {t('ctaSecondary')}
              </Link>
            </div>
            <div className="mt-7 pt-6 border-t border-white/15 flex flex-col sm:flex-row gap-4 text-xs text-[#F6E9EE]/85">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 shrink-0" />
                {t('footerAddress')}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums whitespace-nowrap">
                <Phone className="w-4 h-4 shrink-0" />
                {t('footerPhone')}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
