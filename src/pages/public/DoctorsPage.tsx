import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DoctorAvatar, EmptyState } from '../../components/ui/Primitives';
import { useHospital } from '../../context/HospitalContext';
import { useLanguage, type TranslationKey } from '../../context/LanguageContext';
import { formatINR } from '../../utils/format';

export function DoctorsPage() {
  const { doctors, departments } = useHospital();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const selectedDept = searchParams.get('department') || 'all';

  const deptLabel = (code: string, fallback: string) => {
    const key = `dept_${code}` as TranslationKey;
    const translated = t(key);
    return translated && translated !== key ? translated : fallback;
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return doctors
      .filter((d) => d.is_verified && d.user.is_active)
      .filter((d) => selectedDept === 'all' || d.department_id === selectedDept)
      .filter(
        (d) =>
          !q ||
          d.user.full_name.toLowerCase().includes(q) ||
          d.specialization.toLowerCase().includes(q) ||
          d.department.name.toLowerCase().includes(q) ||
          deptLabel(d.department.code, d.department.name).toLowerCase().includes(q),
      );
  }, [doctors, selectedDept, query, t]);

  const setDepartment = (deptId: string) => {
    const next = new URLSearchParams(searchParams);
    if (deptId === 'all') next.delete('department');
    else next.set('department', deptId);
    setSearchParams(next);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="max-w-2xl mb-8">
        <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-[#521D32]">
          {t('navDoctors')}
        </h1>
        <p className="mt-2 text-base text-[#6B5F66]">{t('featuredDesc')}</p>
      </div>

      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-4 mb-8 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#A34F6B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm text-[#28242A] border border-[#DECED6] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
          />
        </div>
        <select
          value={selectedDept}
          onChange={(e) => setDepartment(e.target.value)}
          className="min-h-[44px] px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl bg-white text-[#521D32] focus:outline-none focus:ring-2 focus:ring-[#A34F6B]/30 focus:border-[#A34F6B]"
          aria-label={t('allDepartments')}
        >
          <option value="all">{t('allDepartments')}</option>
          {departments
            .filter((d) => d.is_active)
            .map((d) => (
              <option key={d.id} value={d.id}>
                {deptLabel(d.code, d.name)}
              </option>
            ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t('noDoctorsFound')}
          description={t('noDoctorsDesc')}
          action={
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDepartment('all');
              }}
              className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525]"
            >
              {t('resetFilters')}
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((doc) => (
            <div
              key={doc.id}
              className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden flex flex-col shadow-[0_1px_3px_rgba(82,29,50,0.03)]"
            >
              <DoctorAvatar doctor={doc} size="card" />
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-[#A34F6B] font-medium">
                    {deptLabel(doc.department.code, doc.department.name)} · {doc.qualification}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-[#521D32]">
                    {doc.user.full_name}
                  </h2>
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
      )}
    </div>
  );
}
