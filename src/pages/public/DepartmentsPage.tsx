import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { useLanguage, type TranslationKey } from '../../context/LanguageContext';

export function DepartmentsPage() {
  const { departments, doctors } = useHospital();
  const { t } = useLanguage();

  const deptLabel = (code: string, fallback: string) => {
    const key = `dept_${code}` as TranslationKey;
    const translated = t(key);
    return translated && translated !== key ? translated : fallback;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="max-w-2xl mb-10">
        <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-[#521D32]">
          {t('deptTitle')}
        </h1>
        <p className="mt-3 text-base text-[#6B5F66]">{t('deptDesc')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {departments
          .filter((d) => d.is_active)
          .map((dept) => {
            const count = doctors.filter(
              (d) => d.department_id === dept.id && d.is_verified && d.user.is_active,
            ).length;
            return (
              <div
                key={dept.id}
                className="bg-white border border-[#E9DCE2] rounded-2xl p-6 flex flex-col justify-between shadow-[0_1px_3px_rgba(82,29,50,0.03)]"
              >
                <div>
                  <p className="text-xs font-mono text-[#A34F6B]">
                    {dept.code} · {dept.floor_location}
                  </p>
                  <h2 className="mt-2 text-lg font-semibold text-[#521D32]">
                    {deptLabel(dept.code, dept.name)}
                  </h2>
                  <p className="mt-2 text-sm text-[#6B5F66] leading-relaxed">{dept.description}</p>
                  {dept.head_name && (
                    <p className="mt-3 text-xs text-[#7D6F77]">
                      {t('deptHeadCol')}: <span className="font-medium text-[#521D32]">{dept.head_name}</span>
                    </p>
                  )}
                </div>
                <div className="mt-6 pt-4 border-t border-[#F0E5EA] flex items-center justify-between text-xs gap-3">
                  <span className="text-[#6B5F66] tabular-nums">
                    {count} {count === 1 ? t('verifiedSpecialist') : t('verifiedSpecialists')}
                  </span>
                  <Link
                    to={`/doctors?department=${dept.id}`}
                    className="font-semibold text-[#A34F6B] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>{t('viewDoctorsLink')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}
