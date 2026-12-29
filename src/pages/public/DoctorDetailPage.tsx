import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Video } from 'lucide-react';
import { DoctorAvatar, EmptyState } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { useLanguage, type TranslationKey } from '../../context/LanguageContext';
import { formatINR, formatTimeIN } from '../../utils/format';

export function DoctorDetailPage() {
  const { id } = useParams();
  const { doctors, schedules } = useHospital();
  const { user } = useAuth();
  const { t } = useLanguage();

  const doctor = doctors.find((d) => d.id === id);
  if (!doctor) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <EmptyState
          title={t('doctorNotFound')}
          description={t('doctorNotFoundDesc')}
          action={
            <Link
              to="/doctors"
              className="min-h-[44px] inline-flex items-center px-5 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525]"
            >
              {t('backToDoctors')}
            </Link>
          }
        />
      </div>
    );
  }

  const deptKey = `dept_${doctor.department.code}` as TranslationKey;
  const deptName = t(deptKey) !== deptKey ? t(deptKey) : doctor.department.name;
  const docSchedules = schedules.filter((s) => s.doctor_id === doctor.id && s.is_available);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <Link
        to="/doctors"
        className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-[#6B5F66] hover:text-[#521D32] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('backToDoctors')}</span>
      </Link>

      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-6 sm:p-8 lg:p-10 shadow-[0_2px_10px_rgba(82,29,50,0.04)]">
        <div className="flex flex-col md:flex-row gap-8 items-start">
          <DoctorAvatar doctor={doctor} size="lg" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#A34F6B]">
              {deptName} · {doctor.department.floor_location}
            </p>
            <h1 className="mt-1 text-2xl lg:text-3xl font-bold tracking-tight text-[#521D32]">
              {doctor.user.full_name}
            </h1>
            <p className="mt-1 text-sm text-[#6B5F66]">
              {doctor.specialization} · {doctor.qualification}
            </p>
            {doctor.bio && (
              <p className="mt-4 text-sm text-[#6B5F66] leading-relaxed max-w-2xl">{doctor.bio}</p>
            )}

            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-xs text-[#7D6F77]">{t('experienceLabel')}</p>
                <p className="font-semibold text-[#521D32] tabular-nums">
                  {doctor.experience_years} {t('yearsExp')}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7D6F77]">{t('consultationFee')}</p>
                <p className="font-semibold font-mono text-[#521D32] tabular-nums">
                  {formatINR(doctor.consultation_fee)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7D6F77]">{t('licenseLabel')}</p>
                <p className="font-mono text-sm text-[#521D32]">{doctor.license_number}</p>
              </div>
              <div>
                <p className="text-xs text-[#7D6F77]">{t('videoConsultLabel')}</p>
                <p className="font-semibold text-[#521D32] inline-flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-[#A34F6B]" />
                  <span>{doctor.accepts_video ? t('videoAvailable') : t('inPersonOnly')}</span>
                </p>
              </div>
            </div>

            <div className="mt-8">
              <Link
                to={user?.role === 'patient' ? `/patient/book?doctor=${doctor.id}` : '/login/patient'}
                className="min-h-[44px] inline-flex items-center px-6 py-3 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors"
              >
                {user?.role === 'patient' ? t('heroCtaPrimary') : t('signInToBook')}
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-[#F0E5EA]">
          <h2 className="text-lg font-semibold text-[#521D32]">{t('weeklyHoursTitle')}</h2>
          {docSchedules.length === 0 ? (
            <p className="mt-2 text-sm text-[#6B5F66]">{t('noScheduleFallback')}</p>
          ) : (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {docSchedules.map((s) => (
                <div key={s.id} className="bg-[#FAF8F9] border border-[#E9DCE2] rounded-xl p-4">
                  <p className="text-sm font-semibold text-[#521D32]">
                    {t(`day_${s.day_of_week}` as TranslationKey)}
                  </p>
                  <p className="mt-1 text-xs font-mono text-[#6B5F66] tabular-nums">
                    {formatTimeIN(s.start_time)} – {formatTimeIN(s.end_time)} ·{' '}
                    {s.slot_duration_minutes} {t('slotMinutesLabel')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
