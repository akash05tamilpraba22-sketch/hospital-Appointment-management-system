import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Plus, Users } from 'lucide-react';
import {
  AppointmentStatusChart,
  EmptyState,
  LoadingState,
  StatMetric,
  StatusText,
} from '../../components/ui/Primitives';
import { useHospital } from '../../context/HospitalContext';
import { useLanguage, type TranslationKey } from '../../context/LanguageContext';
import type { Department, Doctor } from '../../types/models';
import { formatDateIN, formatDateTimeIN, formatINR, formatTimeIN } from '../../utils/format';

function useDeptLabel() {
  const { t } = useLanguage();
  return (code: string, fallback: string) => {
    const key = `dept_${code}` as TranslationKey;
    const translated = t(key);
    return translated && translated !== key ? translated : fallback;
  };
}

export function AdminOverviewPage() {
  const { appointments, auditLogs, adminStats, dataLoading } = useHospital();
  const { t } = useLanguage();
  const deptLabel = useDeptLabel();

  if (dataLoading) return <LoadingState />;

  const confirmed = appointments.filter((a) => a.status === 'confirmed').length;
  const checkedIn = appointments.filter((a) => a.status === 'checked_in').length;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('adminTitle')}</h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('adminDesc')}</p>
      </div>

      {/* Real Database / State Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatMetric label={t('totalDepartments')} value={adminStats.total_departments} />
        <StatMetric
          label={t('totalDoctors')}
          value={adminStats.total_doctors}
          detail={`${adminStats.active_doctors} ${t('active').toLowerCase()} · ${adminStats.inactive_doctors} ${t('inactiveDoctors').toLowerCase()}`}
        />
        <StatMetric label={t('activeDoctors')} value={adminStats.active_doctors} />
        <StatMetric label={t('inactiveDoctors')} value={adminStats.inactive_doctors} />
        <StatMetric label={t('totalPatients')} value={adminStats.total_patients} detail={t('registeredAccountsNote')} />
        <StatMetric label={t('totalAppointments')} value={adminStats.total_appointments} detail={t('allVisitsNote')} />
        <StatMetric label={t('todaysAppointmentsLabel')} value={adminStats.todays_appointments} />
        <StatMetric label={t('pendingAppointments')} value={adminStats.pending_appointments} detail={t('awaitingReviewNote')} />
        <StatMetric label={t('completedAppointments')} value={adminStats.completed_appointments} />
        <StatMetric
          label={t('cancelledCountLabel')}
          value={adminStats.cancelled_appointments}
          detail={`${adminStats.failed_logins_total} ${t('failedLogins').toLowerCase()}`}
        />
      </div>

      {/* Department-Wise Doctor Summary Table */}
      <div className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(82,29,50,0.03)]">
        <div className="px-6 py-4 border-b border-[#F0E5EA]">
          <h2 className="text-base font-semibold text-[#521D32]">{t('deptStatsTitle')}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
              <tr>
                <th className="px-5 py-3">{t('departmentCol')}</th>
                <th className="px-5 py-3">{t('deptHeadCol')}</th>
                <th className="px-5 py-3 text-right">{t('doctorsCountCol')}</th>
                <th className="px-5 py-3 text-right">{t('activeCountCol')}</th>
                <th className="px-5 py-3 text-right">{t('inactiveCountCol')}</th>
                <th className="px-5 py-3">{t('statusCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E5EA]">
              {adminStats.department_stats.map((ds) => (
                <tr key={ds.id} className="hover:bg-[#FAF8F9]/70">
                  <td className="px-5 py-3 whitespace-nowrap">
                    <span className="font-mono text-xs text-[#A34F6B] mr-2">{ds.code}</span>
                    <span className="font-medium text-[#521D32]">{deptLabel(ds.code, ds.name)}</span>
                  </td>
                  <td className="px-5 py-3 text-[#6B5F66] whitespace-nowrap">
                    {ds.head_name || '—'}
                  </td>
                  <td className="px-5 py-3 text-right font-mono font-semibold text-[#521D32] tabular-nums">
                    {ds.total_doctors}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-[#A34F6B] tabular-nums">
                    {ds.active_doctors}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-[#6B5F66] tabular-nums">
                    {ds.inactive_doctors}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold whitespace-nowrap">
                    <span className={ds.is_active ? 'text-[#521D32]' : 'text-[#9F1239]'}>
                      {ds.is_active ? t('active') : t('deactivated')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Conditional Chart + Recent Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#E9DCE2] rounded-2xl p-6">
          <h2 className="text-base font-semibold text-[#521D32] mb-5">{t('statusBreakdown')}</h2>
          {adminStats.total_appointments === 0 ? (
            <p className="text-sm text-[#6B5F66] py-8 text-center">{t('noAppointmentsChartNote')}</p>
          ) : (
            <AppointmentStatusChart
              counts={[
                { label: t('status_confirmed'), value: confirmed, barColor: 'bg-[#A34F6B]' },
                { label: t('status_pending'), value: adminStats.pending_appointments, barColor: 'bg-[#B45309]' },
                { label: t('status_checked_in'), value: checkedIn, barColor: 'bg-[#7A3550]' },
                { label: t('status_completed'), value: adminStats.completed_appointments, barColor: 'bg-[#521D32]' },
                { label: t('status_cancelled'), value: adminStats.cancelled_appointments, barColor: 'bg-[#9CA3AF]' },
              ]}
            />
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#F0E5EA]">
            <h2 className="text-base font-semibold text-[#521D32]">{t('recentAuditTitle')}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
                <tr>
                  <th className="px-5 py-3">{t('actionColShort')}</th>
                  <th className="px-5 py-3">{t('actorRoleCol')}</th>
                  <th className="px-5 py-3">{t('resourceCol')}</th>
                  <th className="px-5 py-3">{t('outcomeCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E5EA]">
                {auditLogs.slice(0, 6).map((log) => (
                  <tr key={log.id}>
                    <td className="px-5 py-3 font-mono text-xs text-[#521D32] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-5 py-3 text-[#6B5F66] capitalize whitespace-nowrap">
                      {log.actor_role || 'system'}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#7D6F77] whitespace-nowrap">
                      {log.resource_type}
                    </td>
                    <td className="px-5 py-3">
                      <StatusText status={log.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminDoctorsPage() {
  const {
    doctors,
    departments,
    createDoctor,
    updateDoctor,
    verifyDoctor,
    toggleUserActive,
    dataLoading,
  } = useHospital();
  const { t } = useLanguage();
  const deptLabel = useDeptLabel();

  const [tab, setTab] = useState<'list' | 'register'>('list');
  const [editingDoc, setEditingDoc] = useState<Doctor | null>(null);
  const [editFee, setEditFee] = useState('');
  const [editSpec, setEditSpec] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editActive, setEditActive] = useState(true);

  // Register Doctor Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [licenseNumber, setLicenseNumber] = useState('');
  const [qualification, setQualification] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [departmentId, setDepartmentId] = useState(departments[0]?.id || '');
  const [experienceYears, setExperienceYears] = useState('5');
  const [fee, setFee] = useState('600');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [slotMinutes, setSlotMinutes] = useState('30');
  const [acceptsVideo, setAcceptsVideo] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [formFeedback, setFormFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (dataLoading) return <LoadingState />;

  const toggleDay = (d: number) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  const handleRegisterDoctor = async (e: FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);

    if (
      password.length < 10 ||
      !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])/.test(password)
    ) {
      setFormFeedback({ ok: false, text: t('errPasswordWeak') });
      return;
    }
    const digits = phone.replace(/\D/g, '').replace(/^91/, '');
    if (digits.length !== 10) {
      setFormFeedback({ ok: false, text: t('errInvalidMobile') });
      return;
    }

    const res = await createDoctor({
      full_name: fullName.trim(),
      email: email.trim(),
      phone: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
      password,
      department_id: departmentId || departments[0]?.id,
      license_number: licenseNumber.trim().toUpperCase(),
      specialization: specialization.trim(),
      qualification: qualification.trim(),
      experience_years: Number(experienceYears) || 0,
      consultation_fee: Number(fee) || 500,
      available_days: days.length > 0 ? days : [0, 1, 2, 3, 4],
      available_start_time: startTime,
      available_end_time: endTime,
      slot_duration_minutes: Number(slotMinutes) || 30,
      accepts_video: acceptsVideo,
      is_active: isActive,
    });

    if (!res.ok) {
      setFormFeedback({ ok: false, text: res.error || t('errAuthFailed') });
      return;
    }
    setFormFeedback({
      ok: true,
      text: `${t('doctorCreatedMsg')} ${res.doctor?.doctor_code || ''}`,
    });
    setFullName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setLicenseNumber('');
    setQualification('');
    setSpecialization('');
  };

  const startEdit = (d: Doctor) => {
    setEditingDoc(d);
    setEditFee(String(d.consultation_fee));
    setEditSpec(d.specialization);
    setEditDeptId(d.department_id);
    setEditPhone(d.user.phone || '');
    setEditActive(d.user.is_active);
  };

  const saveEdit = async () => {
    if (!editingDoc) return;
    await updateDoctor(editingDoc.id, {
      department_id: editDeptId,
      specialization: editSpec.trim(),
      consultation_fee: Number(editFee) || editingDoc.consultation_fee,
      phone: editPhone.trim(),
      is_active: editActive,
    });
    setEditingDoc(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
            {t('manageDoctorsTitle')}
          </h1>
          <p className="mt-1 text-sm text-[#6B5F66]">{t('createDoctorDesc')}</p>
        </div>

        <div className="inline-flex bg-[#F6E9EE] p-1 rounded-xl border border-[#E9DCE2] self-start">
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`min-h-[38px] px-4 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors ${
              tab === 'list' ? 'bg-[#521D32] text-white' : 'text-[#521D32] hover:bg-white/60'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{t('doctorTabList')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`min-h-[38px] px-4 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors ${
              tab === 'register' ? 'bg-[#521D32] text-white' : 'text-[#521D32] hover:bg-white/60'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('doctorTabRegister')}</span>
          </button>
        </div>
      </div>

      {tab === 'register' ? (
        <form
          onSubmit={handleRegisterDoctor}
          className="bg-white border border-[#E9DCE2] rounded-2xl p-6 sm:p-8 space-y-5 shadow-[0_1px_3px_rgba(82,29,50,0.03)]"
        >
          <div>
            <h2 className="text-lg font-semibold text-[#521D32]">{t('createDoctorTitle')}</h2>
            <p className="mt-1 text-xs text-[#6B5F66] bg-[#F6E9EE] border border-[#E9DCE2] rounded-lg px-3.5 py-2 inline-block">
              {t('autoDoctorIdNote')}
            </p>
          </div>

          {formFeedback && (
            <p
              className={`text-sm px-4 py-3 rounded-xl border ${
                formFeedback.ok
                  ? 'bg-[#F6E9EE] border-[#E2CCD6] text-[#521D32] font-medium'
                  : 'bg-[#FDECEF] border-[#F5C6CE] text-[#9F1239]'
              }`}
            >
              {formFeedback.text}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('doctorNameLabel')}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dr. Meenakshi Sundaram"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('emailAddress')}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('mobileLabel')}
              </label>
              <input
                type="tel"
                required
                placeholder="+91 98400 11223"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('departmentCol')}
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl bg-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {deptLabel(d.code, d.name)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('qualificationLabel')}
              </label>
              <input
                type="text"
                required
                placeholder="MD, DM"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('specializationLabel')}
              </label>
              <input
                type="text"
                required
                placeholder="Interventional Cardiology"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('licenseCol')}
              </label>
              <input
                type="text"
                required
                placeholder="TNMC-CAR-8821"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('experienceYearsLabel')}
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('consultationFeeLabel')}
              </label>
              <input
                type="number"
                min={0}
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('startTimeLabel')}
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('endTimeLabel')}
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('slotDurationLabel')}
              </label>
              <input
                type="number"
                min={10}
                max={120}
                value={slotMinutes}
                onChange={(e) => setSlotMinutes(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-2">
              {t('availableDaysLabel')}
            </label>
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                const selected = days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-xl border transition-colors ${
                      selected
                        ? 'bg-[#521D32] text-white border-[#521D32]'
                        : 'bg-white text-[#521D32] border-[#DECED6] hover:bg-[#F6E9EE]'
                    }`}
                  >
                    {t(`day_${d}` as TranslationKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#521D32] mb-1">
                {t('initialPasswordLabel')}
              </label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-3.5 pr-16 py-2 text-sm border border-[#DECED6] rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6B5F66]"
                  aria-label={showPw ? t('hidePassword') : t('showPassword')}
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-[#7D6F77]">{t('passwordRuleNote')}</p>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#521D32] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptsVideo}
                  onChange={(e) => setAcceptsVideo(e.target.checked)}
                  className="accent-[#521D32]"
                />
                <span>{t('videoConsultLabel')}</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#521D32] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#521D32]"
                />
                <span>{t('active')}</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[46px] px-6 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors"
          >
            {t('registerDoctorBtn')}
          </button>
        </form>
      ) : (
        <>
          {editingDoc && (
            <div className="bg-[#F6E9EE]/60 border border-[#E2CCD6] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#521D32]">
                  {t('editBtn')}: {editingDoc.user.full_name} ({editingDoc.doctor_code || editingDoc.license_number})
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="text-xs font-semibold text-[#6B5F66] hover:text-[#521D32]"
                >
                  {t('close')}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={editDeptId}
                  onChange={(e) => setEditDeptId(e.target.value)}
                  className="min-h-[42px] px-3 text-sm bg-white border border-[#DECED6] rounded-xl"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {deptLabel(d.code, d.name)}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editSpec}
                  onChange={(e) => setEditSpec(e.target.value)}
                  placeholder={t('specializationLabel')}
                  className="min-h-[42px] px-3 text-sm bg-white border border-[#DECED6] rounded-xl"
                />
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="min-h-[42px] px-3 text-sm bg-white border border-[#DECED6] rounded-xl"
                />
                <input
                  type="number"
                  value={editFee}
                  onChange={(e) => setEditFee(e.target.value)}
                  placeholder="Fee (₹)"
                  className="min-h-[42px] px-3 text-sm bg-white border border-[#DECED6] rounded-xl"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#521D32]">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                    className="accent-[#521D32]"
                  />
                  <span>{t('active')}</span>
                </label>
                <button
                  type="button"
                  onClick={() => void saveEdit()}
                  className="min-h-[40px] px-5 text-xs font-semibold text-white bg-[#521D32] rounded-xl"
                >
                  {t('save')}
                </button>
              </div>
            </div>
          )}

          <div className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(82,29,50,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
                  <tr>
                    <th className="px-5 py-3">{t('doctorIdLabel')}</th>
                    <th className="px-5 py-3">{t('doctorCol')}</th>
                    <th className="px-5 py-3">{t('departmentCol')}</th>
                    <th className="px-5 py-3">{t('consultationFee')}</th>
                    <th className="px-5 py-3">{t('verificationCol')}</th>
                    <th className="px-5 py-3">{t('accountCol')}</th>
                    <th className="px-5 py-3 text-right">{t('actionCol')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E5EA]">
                  {doctors.map((d) => (
                    <tr key={d.id} className="hover:bg-[#FAF8F9]/60">
                      <td className="px-5 py-3.5 font-mono text-xs text-[#A34F6B] font-semibold whitespace-nowrap">
                        {d.doctor_code || d.license_number}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="font-medium text-[#521D32]">{d.user.full_name}</p>
                        <p className="text-xs text-[#6B5F66]">
                          {d.user.email} {d.user.phone ? `· ${d.user.phone}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-[#6B5F66] whitespace-nowrap">
                        <p className="text-[#521D32]">{deptLabel(d.department.code, d.department.name)}</p>
                        <p className="text-xs">{d.specialization}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#521D32] tabular-nums whitespace-nowrap">
                        {formatINR(d.consultation_fee)}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold whitespace-nowrap">
                        <span className={d.is_verified ? 'text-[#521D32]' : 'text-[#B45309]'}>
                          {d.is_verified ? t('verified') : t('pendingReview')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold whitespace-nowrap">
                        <span className={d.user.is_active ? 'text-[#A34F6B]' : 'text-[#9F1239]'}>
                          {d.user.is_active ? t('active') : t('deactivated')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => startEdit(d)}
                          className="min-h-[34px] px-3 py-1 text-xs font-semibold text-[#521D32] bg-[#F6E9EE] rounded-lg hover:bg-[#EEDBE3]"
                        >
                          {t('editBtn')}
                        </button>
                        {!d.is_verified && (
                          <button
                            type="button"
                            onClick={() => void verifyDoctor(d.id)}
                            className="min-h-[34px] px-3 py-1 text-xs font-semibold text-white bg-[#A34F6B] rounded-lg"
                          >
                            {t('verify')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void toggleUserActive(d.user_id, 'doctor')}
                          className="min-h-[34px] px-3 py-1 text-xs font-semibold border border-[#DECED6] rounded-lg hover:bg-[#FAF8F9]"
                        >
                          {d.user.is_active ? t('deactivate') : t('activate')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function AdminPatientsPage() {
  const { patients, toggleUserActive, dataLoading } = useHospital();
  const { t } = useLanguage();

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
          {t('managePatientsTitle')}
        </h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('adminDesc')}</p>
      </div>
      <div className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(82,29,50,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
              <tr>
                <th className="px-5 py-3">{t('patientIdLabel')}</th>
                <th className="px-5 py-3">{t('nameCol')}</th>
                <th className="px-5 py-3">{t('ageLabel')} / {t('genderLabel')}</th>
                <th className="px-5 py-3">{t('emailCol')}</th>
                <th className="px-5 py-3">{t('visitReasonLabel')}</th>
                <th className="px-5 py-3">{t('accountCol')}</th>
                <th className="px-5 py-3 text-right">{t('actionCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E5EA]">
              {patients.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#A34F6B] whitespace-nowrap">
                    {p.medical_record_number}
                  </td>
                  <td className="px-5 py-3.5 font-medium text-[#521D32] whitespace-nowrap">
                    {p.user.full_name}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#6B5F66] whitespace-nowrap">
                    {p.age ?? '—'} · {p.gender || '—'}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#6B5F66] whitespace-nowrap">
                    <p>{p.user.email}</p>
                    {p.user.phone && <p className="font-mono text-[11px]">{p.user.phone}</p>}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#6B5F66] max-w-[200px] truncate">
                    {p.reason_for_visit || '—'}
                  </td>
                  <td className="px-5 py-3.5 text-xs font-semibold whitespace-nowrap">
                    <span className={p.user.is_active ? 'text-[#521D32]' : 'text-[#9F1239]'}>
                      {p.user.is_active ? t('active') : t('deactivated')}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void toggleUserActive(p.user_id, 'patient')}
                      className="min-h-[34px] px-3 py-1 text-xs font-semibold border border-[#DECED6] rounded-lg hover:bg-[#FAF8F9]"
                    >
                      {p.user.is_active ? t('deactivate') : t('activate')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminDepartmentsPage() {
  const { departments, adminStats, addDepartment, updateDepartment } = useHospital();
  const { t } = useLanguage();
  const deptLabel = useDeptLabel();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [location, setLocation] = useState('');
  const [headName, setHeadName] = useState('');
  const [desc, setDesc] = useState('');

  const [editing, setEditing] = useState<Department | null>(null);
  const [editName, setEditName] = useState('');
  const [editHead, setEditHead] = useState('');
  const [editLoc, setEditLoc] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const res = await addDepartment({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      floor_location: location.trim(),
      head_name: headName.trim() || undefined,
      description: desc.trim(),
    });
    if (res.ok) {
      setName('');
      setCode('');
      setLocation('');
      setHeadName('');
      setDesc('');
    }
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setEditName(d.name);
    setEditHead(d.head_name || '');
    setEditLoc(d.floor_location || '');
    setEditDesc(d.description || '');
  };

  const saveEdit = async () => {
    if (!editing) return;
    await updateDepartment(editing.id, {
      name: editName.trim(),
      head_name: editHead.trim() || null,
      floor_location: editLoc.trim(),
      description: editDesc.trim(),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
          {t('manageDeptsTitle')}
        </h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('deptDesc')}</p>
      </div>

      <form
        onSubmit={handleAdd}
        className="bg-white border border-[#E9DCE2] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
      >
        <input
          type="text"
          required
          placeholder={t('deptNamePlaceholder')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
        />
        <input
          type="text"
          required
          maxLength={8}
          placeholder={t('deptCodePlaceholder')}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          className="min-h-[44px] px-3.5 py-2 text-sm font-mono border border-[#DECED6] rounded-xl"
        />
        <input
          type="text"
          placeholder={t('deptHeadPlaceholder')}
          value={headName}
          onChange={(e) => setHeadName(e.target.value)}
          className="min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
        />
        <input
          type="text"
          required
          placeholder={t('deptLocPlaceholder')}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
        />
        <input
          type="text"
          required
          placeholder={t('deptDescPlaceholder')}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          className="min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl lg:col-span-2"
        />
        <div className="md:col-span-2 lg:col-span-3">
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525]"
          >
            {t('addDepartmentBtn')}
          </button>
        </div>
      </form>

      {editing && (
        <div className="bg-[#F6E9EE]/70 border border-[#E2CCD6] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#521D32]">
              {t('editDepartmentTitle')}: {editing.code}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs font-semibold text-[#6B5F66]"
            >
              {t('close')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder={t('deptNamePlaceholder')}
              className="min-h-[42px] px-3 text-sm bg-white border border-[#DECED6] rounded-xl"
            />
            <input
              type="text"
              value={editHead}
              onChange={(e) => setEditHead(e.target.value)}
              placeholder={t('deptHeadPlaceholder')}
              className="min-h-[42px] px-3 text-sm bg-white border border-[#DECED6] rounded-xl"
            />
            <input
              type="text"
              value={editLoc}
              onChange={(e) => setEditLoc(e.target.value)}
              placeholder={t('deptLocPlaceholder')}
              className="min-h-[42px] px-3 text-sm bg-white border border-[#DECED6] rounded-xl"
            />
            <input
              type="text"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              placeholder={t('deptDescPlaceholder')}
              className="min-h-[42px] px-3 text-sm bg-white border border-[#DECED6] rounded-xl"
            />
          </div>
          <button
            type="button"
            onClick={() => void saveEdit()}
            className="min-h-[40px] px-5 text-xs font-semibold text-white bg-[#521D32] rounded-xl"
          >
            {t('save')}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {departments.map((d) => {
          const stat = adminStats.department_stats.find((s) => s.id === d.id);
          return (
            <div
              key={d.id}
              className="bg-white border border-[#E9DCE2] rounded-2xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-mono font-semibold text-[#A34F6B]">{d.code}</p>
                  <span
                    className={`text-[11px] font-semibold ${
                      d.is_active ? 'text-[#521D32]' : 'text-[#9F1239]'
                    }`}
                  >
                    {d.is_active ? t('active') : t('deactivated')}
                  </span>
                </div>
                <h2 className="mt-1 text-base font-semibold text-[#521D32]">
                  {deptLabel(d.code, d.name)}
                </h2>
                <p className="text-xs text-[#7D6F77] mt-0.5">{d.floor_location}</p>
                {d.head_name && (
                  <p className="mt-1.5 text-xs text-[#521D32]">
                    {t('deptHeadCol')}: <span className="font-medium">{d.head_name}</span>
                  </p>
                )}
                <p className="mt-2 text-xs text-[#6B5F66] leading-relaxed">{d.description}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#F0E5EA] flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#521D32] tabular-nums">
                  {stat?.total_doctors ?? 0} {t('doctorsCountCol').toLowerCase()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(d)}
                    className="min-h-[32px] px-2.5 text-xs font-semibold text-[#521D32] bg-[#F6E9EE] rounded-lg"
                  >
                    {t('editBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void updateDepartment(d.id, { is_active: !d.is_active })}
                    className="min-h-[32px] px-2.5 text-xs font-semibold border border-[#DECED6] rounded-lg"
                  >
                    {d.is_active ? t('deactivate') : t('activate')}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminAppointmentsPage() {
  const { appointments, patients, doctors, departments, dataLoading } = useHospital();
  const { t } = useLanguage();
  const deptLabel = useDeptLabel();

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
          {t('navAppointmentsAdmin')}
        </h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('adminDesc')}</p>
      </div>

      {appointments.length === 0 ? (
        <EmptyState title={t('noAppointmentsTitle')} description={t('noAppointmentsChartNote')} />
      ) : (
        <div className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(82,29,50,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
                <tr>
                  <th className="px-5 py-3">{t('referenceCol')}</th>
                  <th className="px-5 py-3">{t('patientCol')}</th>
                  <th className="px-5 py-3">{t('doctorCol')}</th>
                  <th className="px-5 py-3">{t('departmentCol')}</th>
                  <th className="px-5 py-3">{t('dateTimeCol')}</th>
                  <th className="px-5 py-3">{t('typeCol')}</th>
                  <th className="px-5 py-3">{t('statusCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E5EA]">
                {appointments.map((a) => {
                  const pat = patients.find((p) => p.id === a.patient_id);
                  const doc = doctors.find((d) => d.id === a.doctor_id);
                  const dept = departments.find((d) => d.id === a.department_id);
                  return (
                    <tr key={a.id}>
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#521D32] whitespace-nowrap">
                        {a.reference_code}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="font-medium text-[#521D32]">{pat?.user.full_name || '—'}</p>
                        <p className="font-mono text-[11px] text-[#7D6F77]">
                          {pat?.medical_record_number || ''}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-[#521D32] whitespace-nowrap">
                        {doc?.user.full_name || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-[#6B5F66] whitespace-nowrap">
                        {dept ? deptLabel(dept.code, dept.name) : '—'}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#6B5F66] tabular-nums whitespace-nowrap">
                        {formatDateIN(a.appointment_date)} · {formatTimeIN(a.appointment_time)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#6B5F66] whitespace-nowrap">
                        {a.consultation_type === 'video' ? t('videoCall') : t('inPerson')}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusText status={a.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminQRScannerPage() {
  const { appointments, verifyQrToken } = useHospital();
  const { t } = useLanguage();
  const [tokenInput, setTokenInput] = useState('');
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const sampleToken = appointments.find((a) => a.qr_token && !a.qr_used)?.qr_token;

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    const res = await verifyQrToken(tokenInput);
    setResult(res);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
          {t('qrValidatorTitle')}
        </h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('qrValidatorDesc')}</p>
      </div>

      <form
        onSubmit={handleVerify}
        className="bg-white border border-[#E9DCE2] rounded-2xl p-6 space-y-4"
      >
        {result && (
          <div
            className={`text-sm px-4 py-3 rounded-xl border ${
              result.ok
                ? 'bg-[#F6E9EE] border-[#E2CCD6] text-[#521D32]'
                : 'bg-[#FDECEF] border-[#F5C6CE] text-[#9F1239]'
            }`}
          >
            {result.message}
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-[#521D32] mb-1.5">
            {t('qrTokenLabel')}
          </label>
          <input
            type="text"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder={t('qrTokenPlaceholder')}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono border border-[#DECED6] rounded-xl"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525]"
          >
            {t('validateCheckInBtn')}
          </button>
          {sampleToken ? (
            <button
              type="button"
              onClick={() => setTokenInput(sampleToken)}
              className="min-h-[44px] px-4 py-2.5 text-xs font-semibold text-[#A34F6B] border border-[#E2CCD6] rounded-xl hover:bg-[#F6E9EE]"
            >
              {t('loadSampleToken')}
            </button>
          ) : (
            <span className="text-xs text-[#7D6F77]">{t('qrNotConfiguredMsg')}</span>
          )}
        </div>
      </form>
    </div>
  );
}

export function AdminSecurityPage() {
  const { failedLogins, auditLogs, dataLoading } = useHospital();
  const { t } = useLanguage();

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('securityTitle')}</h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('adminDesc')}</p>
      </div>

      <section className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#F0E5EA]">
          <h2 className="text-base font-semibold text-[#521D32]">{t('failedLoginsTitle')}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
              <tr>
                <th className="px-5 py-3">{t('emailCol')}</th>
                <th className="px-5 py-3">{t('ipCol')}</th>
                <th className="px-5 py-3">{t('reasonCol')}</th>
                <th className="px-5 py-3">{t('timestampCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E5EA]">
              {failedLogins.map((f) => (
                <tr key={f.id}>
                  <td className="px-5 py-3 text-[#521D32] whitespace-nowrap">{f.email}</td>
                  <td className="px-5 py-3 font-mono text-xs text-[#6B5F66] tabular-nums whitespace-nowrap">
                    {f.ip_address}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-[#9F1239] whitespace-nowrap">
                    {f.failure_reason.replace(/_/g, ' ')}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#7D6F77] tabular-nums whitespace-nowrap">
                    {formatDateTimeIN(f.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#F0E5EA]">
          <h2 className="text-base font-semibold text-[#521D32]">{t('auditLogTitle')}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
              <tr>
                <th className="px-5 py-3">{t('actionColShort')}</th>
                <th className="px-5 py-3">{t('actorRoleCol')}</th>
                <th className="px-5 py-3">{t('resourceCol')}</th>
                <th className="px-5 py-3">{t('ipCol')}</th>
                <th className="px-5 py-3">{t('statusCol')}</th>
                <th className="px-5 py-3">{t('timestampCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E5EA]">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-5 py-3 font-mono text-xs text-[#521D32] whitespace-nowrap">
                    {l.action}
                  </td>
                  <td className="px-5 py-3 text-[#6B5F66] capitalize whitespace-nowrap">
                    {l.actor_role || 'system'}
                  </td>
                  <td className="px-5 py-3 text-xs text-[#7D6F77] whitespace-nowrap">
                    {l.resource_type}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#7D6F77] tabular-nums whitespace-nowrap">
                    {l.ip_address || '—'}
                  </td>
                  <td className="px-5 py-3">
                    <StatusText status={l.status} />
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#7D6F77] tabular-nums whitespace-nowrap">
                    {formatDateTimeIN(l.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
