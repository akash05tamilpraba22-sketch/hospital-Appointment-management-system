import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Video } from 'lucide-react';
import {
  DoctorAvatar,
  EmptyState,
  LoadingState,
  StatMetric,
  StatusText,
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { useLanguage, type TranslationKey } from '../../context/LanguageContext';
import { formatDateIN, formatTimeIN } from '../../utils/format';

function useDeptLabel() {
  const { t } = useLanguage();
  return (code: string, fallback: string) => {
    const key = `dept_${code}` as TranslationKey;
    const translated = t(key);
    return translated && translated !== key ? translated : fallback;
  };
}

export function DoctorOverviewPage() {
  const { user } = useAuth();
  const { appointments, patients, queueTokens, doctors, dataLoading } = useHospital();
  const { t } = useLanguage();
  const deptLabel = useDeptLabel();

  const todayIso = new Date().toISOString().slice(0, 10);
  const todaysCount = appointments.filter((a) => a.appointment_date === todayIso).length;
  const upcomingCount = appointments.filter(
    (a) => a.status === 'confirmed' || a.status === 'checked_in' || a.status === 'pending',
  ).length;
  const pending = appointments.filter((a) => a.status === 'pending').length;
  const completed = appointments.filter((a) => a.status === 'completed').length;
  const waitingQueue = queueTokens.filter((q) => q.status === 'waiting').length;
  const profile = doctors.find((d) => d.user_id === user?.id) || doctors[0];

  const weekDays = useMemo(() => {
    const start = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const jsDay = d.getDay();
      const dayKey = `day_${(jsDay + 6) % 7}` as TranslationKey;
      const dayAppts = appointments.filter((a) => a.appointment_date === iso);
      return { iso, dayKey, dayAppts };
    });
  }, [appointments]);

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#E9DCE2] rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-4">
          {profile && <DoctorAvatar doctor={profile} size="md" />}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#521D32]">
                {t('welcomeBack')}, {user?.full_name}
              </h1>
              {profile?.doctor_code && (
                <span className="text-xs font-mono font-semibold text-[#A34F6B] bg-[#F6E9EE] px-2.5 py-0.5 rounded-md">
                  {profile.doctor_code}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-[#6B5F66]">
              {profile
                ? `${profile.specialization} · ${deptLabel(profile.department.code, profile.department.name)}`
                : t('doctorWorkspaceDesc')}
            </p>
          </div>
        </div>
        <Link
          to="/doctor/appointments"
          className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] inline-flex items-center whitespace-nowrap self-start sm:self-auto"
        >
          {t('manageAll')}
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetric label={t('todaysVisits')} value={todaysCount} detail={t('activeVisitsNote')} />
        <StatMetric
          label={t('upcomingAppointments')}
          value={upcomingCount}
          detail={`${pending} ${t('status_pending').toLowerCase()}`}
        />
        <StatMetric label={t('totalQueueTokens')} value={waitingQueue} detail={t('liveQueueNote')} />
        <StatMetric label={t('completedAppointments')} value={completed} detail={t('notesRecordedNote')} />
      </div>

      {/* Weekly Appointment Calendar */}
      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#521D32]">{t('calendarTitle')}</h2>
            <p className="text-xs text-[#7D6F77]">{t('calendarDesc')}</p>
          </div>
          <span className="text-xs font-medium text-[#7D6F77]">{t('calendarWeekRange')}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDays.map(({ iso, dayKey, dayAppts }) => (
            <div
              key={iso}
              className="rounded-xl border border-[#E9DCE2] bg-[#FAF8F9] p-3 flex flex-col min-h-[120px]"
            >
              <p className="text-xs font-semibold text-[#521D32]">{t(dayKey)}</p>
              <p className="text-[11px] font-mono text-[#7D6F77] tabular-nums">{formatDateIN(iso)}</p>
              <div className="mt-2.5 space-y-1.5 flex-1">
                {dayAppts.length === 0 ? (
                  <p className="text-[11px] text-[#9E9097]">{t('noVisitsDay')}</p>
                ) : (
                  dayAppts.map((a) => {
                    const pat = patients.find((p) => p.id === a.patient_id);
                    return (
                      <div key={a.id} className="bg-white border border-[#E9DCE2] rounded-lg p-2">
                        <p className="text-[11px] font-mono font-semibold text-[#A34F6B] tabular-nums">
                          {formatTimeIN(a.appointment_time)}
                        </p>
                        <p className="text-xs font-medium text-[#521D32] truncate">
                          {pat?.user.full_name || t('patientCol')}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Upcoming Schedule Table */}
      <div className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#F0E5EA] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#521D32]">{t('navAppointments')}</h2>
          <Link to="/doctor/appointments" className="text-xs font-semibold text-[#A34F6B] hover:underline">
            {t('manageAll')}
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
              <tr>
                <th className="px-5 py-3">{t('referenceCol')}</th>
                <th className="px-5 py-3">{t('patientCol')}</th>
                <th className="px-5 py-3">{t('dateTimeCol')}</th>
                <th className="px-5 py-3">{t('typeCol')}</th>
                <th className="px-5 py-3">{t('statusCol')}</th>
                <th className="px-5 py-3 text-right">{t('actionCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E5EA]">
              {appointments.map((a) => {
                const pat = patients.find((p) => p.id === a.patient_id);
                return (
                  <tr key={a.id}>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#521D32] whitespace-nowrap">
                      {a.reference_code}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="font-medium text-[#521D32]">{pat?.user.full_name || t('patientCol')}</p>
                      <p className="font-mono text-[11px] text-[#7D6F77]">{pat?.medical_record_number}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#6B5F66] tabular-nums whitespace-nowrap">
                      {formatDateIN(a.appointment_date)} · {formatTimeIN(a.appointment_time)}
                    </td>
                    <td className="px-5 py-3.5 text-[#6B5F66] whitespace-nowrap">
                      {a.consultation_type === 'video' ? t('videoCall') : t('inPerson')}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusText status={a.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {a.consultation_type === 'video' && a.status === 'confirmed' ? (
                        <Link
                          to={`/doctor/video/${a.id}`}
                          className="text-xs font-semibold text-[#A34F6B] hover:underline"
                        >
                          {t('joinCall')}
                        </Link>
                      ) : (
                        <span className="text-xs text-[#9E9097]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function DoctorAppointmentsPage() {
  const { appointments, patients, acceptAppointment, rejectAppointment, completeAppointment, dataLoading } =
    useHospital();
  const { t } = useLanguage();
  const [notesTarget, setNotesTarget] = useState<string | null>(null);
  const [notesText, setNotesText] = useState('');
  const [followUp, setFollowUp] = useState('');

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
          {t('navAppointments')}
        </h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('doctorWorkspaceDesc')}</p>
      </div>

      {appointments.length === 0 ? (
        <EmptyState title={t('noPatientVisits')} description={t('noUpcomingDesc')} />
      ) : (
        <div className="space-y-4">
          {appointments.map((appt) => {
            const pat = patients.find((p) => p.id === appt.patient_id);
            return (
              <div key={appt.id} className="bg-white border border-[#E9DCE2] rounded-2xl p-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#7D6F77]">
                      <span className="font-mono text-[#521D32] font-semibold">
                        {appt.reference_code}
                      </span>
                      <span>·</span>
                      <StatusText status={appt.status} />
                      <span>·</span>
                      <span>
                        {t('patientIdLabel')} {pat?.medical_record_number || '—'}
                      </span>
                      {pat?.age != null && (
                        <>
                          <span>·</span>
                          <span>
                            {pat.age} {pat.gender ? `(${pat.gender})` : ''}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-[#521D32]">
                      {pat?.user.full_name || t('assignedPatient')}
                    </h2>
                    <p className="text-xs font-mono text-[#6B5F66] tabular-nums mt-0.5">
                      {formatDateIN(appt.appointment_date)} · {formatTimeIN(appt.appointment_time)}
                    </p>
                    {appt.reason && <p className="mt-2 text-sm text-[#6B5F66]">{appt.reason}</p>}
                    {appt.consultation_notes && (
                      <p className="mt-2 text-xs text-[#521D32] bg-[#FAF8F9] border border-[#E9DCE2] rounded-xl p-3">
                        <span className="font-semibold">{t('consultationNotesLabel')}:</span>{' '}
                        {appt.consultation_notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {appt.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void acceptAppointment(appt.id)}
                          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#A34F6B] rounded-xl hover:bg-[#8E415B]"
                        >
                          {t('accept')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void rejectAppointment(appt.id, 'Doctor unavailable for this slot')
                          }
                          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-[#9F1239] border border-[#F5C6CE] rounded-xl hover:bg-[#FDECEF]"
                        >
                          {t('reject')}
                        </button>
                      </>
                    )}
                    {(appt.status === 'confirmed' || appt.status === 'checked_in') && (
                      <>
                        {appt.consultation_type === 'video' && (
                          <Link
                            to={`/doctor/video/${appt.id}`}
                            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-[#521D32] border border-[#DECED6] rounded-xl hover:bg-[#F6E9EE] inline-flex items-center gap-1.5"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>{t('videoCall')}</span>
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setNotesTarget(appt.id);
                            setNotesText(appt.consultation_notes || '');
                          }}
                          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525]"
                        >
                          {t('completeVisit')}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {notesTarget === appt.id && (
                  <div className="mt-4 pt-4 border-t border-[#F0E5EA] space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#521D32] mb-1">
                        {t('consultationNotesLabel')}
                      </label>
                      <textarea
                        rows={3}
                        value={notesText}
                        onChange={(e) => setNotesText(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
                        placeholder={t('notesPlaceholder')}
                      />
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#521D32] mb-1">
                          {t('followUpDateLabel')}
                        </label>
                        <input
                          type="date"
                          value={followUp}
                          onChange={(e) => setFollowUp(e.target.value)}
                          className="min-h-[40px] px-3 py-1.5 text-sm border border-[#DECED6] rounded-xl"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await completeAppointment(appt.id, notesText, followUp || undefined);
                          setNotesTarget(null);
                        }}
                        className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#521D32] rounded-xl"
                      >
                        {t('saveCompleteBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesTarget(null)}
                        className="min-h-[40px] px-3 py-2 text-xs text-[#6B5F66]"
                      >
                        {t('cancel')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DoctorPrescriptionsPage() {
  const { appointments, prescriptions, patients, createPrescription } = useHospital();
  const { t } = useLanguage();
  const [apptId, setApptId] = useState(appointments[0]?.id || '');
  const [diagnosis, setDiagnosis] = useState('');
  const [medName, setMedName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('');
  const [duration, setDuration] = useState('');
  const [instructions, setInstructions] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await createPrescription({
      appointment_id: apptId,
      diagnosis,
      medications: [{ name: medName, dosage, frequency, duration }],
      instructions,
    });
    if (res.ok) {
      setMsg({ ok: true, text: t('rxPublishedMsg') });
      setDiagnosis('');
      setMedName('');
      setDosage('');
      setFrequency('');
      setDuration('');
      setInstructions('');
    } else {
      setMsg({ ok: false, text: res.error || t('errAuthFailed') });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
          {t('prescriptionsTitle')}
        </h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('prescriptionCreateTitle')}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E9DCE2] rounded-2xl p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#521D32]">{t('prescriptionCreateTitle')}</h2>
        {msg && (
          <p
            className={`text-sm px-4 py-3 rounded-xl border ${
              msg.ok
                ? 'bg-[#F6E9EE] border-[#E2CCD6] text-[#521D32]'
                : 'bg-[#FDECEF] border-[#F5C6CE] text-[#9F1239]'
            }`}
          >
            {msg.text}
          </p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-1">
              {t('appointmentLabel')}
            </label>
            <select
              value={apptId}
              onChange={(e) => setApptId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl bg-white"
            >
              {appointments.map((a) => {
                const pat = patients.find((p) => p.id === a.patient_id);
                return (
                  <option key={a.id} value={a.id}>
                    {a.reference_code} — {pat?.user.full_name || t('patientCol')}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-1">
              {t('diagnosisLabel')}
            </label>
            <input
              type="text"
              required
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder={t('medNamePlaceholder')}
            value={medName}
            onChange={(e) => setMedName(e.target.value)}
            className="min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
          />
          <input
            type="text"
            required
            placeholder={t('dosagePlaceholder')}
            value={dosage}
            onChange={(e) => setDosage(e.target.value)}
            className="min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
          />
          <input
            type="text"
            required
            placeholder={t('frequencyPlaceholder')}
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            className="min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
          />
          <input
            type="text"
            required
            placeholder={t('durationPlaceholder')}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
          />
        </div>
        <textarea
          rows={2}
          placeholder={t('instructionsPlaceholder')}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl"
        />
        <button
          type="submit"
          className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525]"
        >
          {t('publishPrescriptionBtn')}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-[#521D32]">
          {t('issuedPrescriptionsTitle')} ({prescriptions.length})
        </h2>
        {prescriptions.map((rx) => (
          <div key={rx.id} className="bg-white border border-[#E9DCE2] rounded-2xl p-5">
            <p className="text-sm font-semibold text-[#521D32]">{rx.diagnosis}</p>
            <p className="mt-1 text-xs text-[#6B5F66]">
              {rx.medications_json.map((m) => `${m.name} (${m.dosage}, ${m.frequency})`).join(' · ')}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DoctorSchedulePage() {
  const { schedules, addScheduleBlock } = useHospital();
  const { t } = useLanguage();
  const [day, setDay] = useState(3);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('13:00');
  const [duration, setDuration] = useState(30);
  const [error, setError] = useState('');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('scheduleTitle')}</h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('scheduleDesc')}</p>
      </div>

      {error && (
        <p className="text-sm text-[#9F1239] bg-[#FDECEF] border border-[#F5C6CE] rounded-xl px-4 py-3">
          {error}
        </p>
      )}

      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-5 sm:p-6 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#521D32] mb-1">{t('dayLabel')}</label>
          <select
            value={day}
            onChange={(e) => setDay(Number(e.target.value))}
            className="min-h-[44px] px-3 py-2 text-sm border border-[#DECED6] rounded-xl bg-white"
          >
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <option key={i} value={i}>
                {t(`day_${i}` as TranslationKey)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#521D32] mb-1">{t('startLabel')}</label>
          <input
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="min-h-[44px] px-3 py-2 text-sm border border-[#DECED6] rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#521D32] mb-1">{t('endLabel')}</label>
          <input
            type="time"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className="min-h-[44px] px-3 py-2 text-sm border border-[#DECED6] rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#521D32] mb-1">{t('slotDurationLabel')}</label>
          <input
            type="number"
            min={10}
            max={120}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="min-h-[44px] w-24 px-3 py-2 text-sm border border-[#DECED6] rounded-xl"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setError('');
            void addScheduleBlock({
              day_of_week: day,
              start_time: start,
              end_time: end,
              slot_duration_minutes: duration,
            }).then((res) => {
              if (!res.ok) setError(res.error || 'Could not add schedule block.');
            });
          }}
          className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525]"
        >
          {t('addBlockBtn')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {schedules.map((s) => (
          <div key={s.id} className="bg-white border border-[#E9DCE2] rounded-2xl p-5">
            <p className="text-sm font-semibold text-[#521D32]">
              {t(`day_${s.day_of_week}` as TranslationKey)}
            </p>
            <p className="mt-1 text-xs font-mono text-[#6B5F66] tabular-nums">
              {formatTimeIN(s.start_time)} – {formatTimeIN(s.end_time)}
            </p>
            <p className="mt-1 text-xs text-[#7D6F77]">
              {s.slot_duration_minutes} {t('slotMinutesLabel')}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DoctorQueuePage() {
  const { queueTokens, updateQueueStatus, dataLoading } = useHospital();
  const { t } = useLanguage();

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
          {t('queueControlTitle')}
        </h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('queueControlDesc')}</p>
      </div>
      <div className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
              <tr>
                <th className="px-5 py-3">{t('tokenCol')}</th>
                <th className="px-5 py-3">{t('statusCol')}</th>
                <th className="px-5 py-3 text-right">{t('actionCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E5EA]">
              {queueTokens.map((q) => (
                <tr key={q.id}>
                  <td className="px-5 py-3.5 font-mono font-semibold text-[#521D32] tabular-nums">
                    {q.token_code}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusText status={q.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void updateQueueStatus(q.id, 'called')}
                      className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#521D32] border border-[#DECED6] rounded-lg hover:bg-[#F6E9EE]"
                    >
                      {t('callBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateQueueStatus(q.id, 'in_consultation')}
                      className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-[#A34F6B] rounded-lg"
                    >
                      {t('startBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateQueueStatus(q.id, 'completed')}
                      className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-[#521D32] rounded-lg"
                    >
                      {t('doneBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateQueueStatus(q.id, 'skipped')}
                      className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#6B5F66] border border-[#DECED6] rounded-lg"
                    >
                      {t('skipBtn')}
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

export function DoctorProfilePage() {
  const { user } = useAuth();
  const { doctors } = useHospital();
  const { t } = useLanguage();
  const deptLabel = useDeptLabel();
  const doc = doctors.find((d) => d.user_id === user?.id) || doctors[0];

  if (!doc) return <EmptyState title={t('doctorNotFound')} description={t('doctorNotFoundDesc')} />;

  return (
    <div className="max-w-2xl bg-white border border-[#E9DCE2] rounded-2xl p-6 flex flex-col sm:flex-row gap-6 items-start">
      <DoctorAvatar doctor={doc} size="lg" />
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold text-[#521D32]">{doc.user.full_name}</h1>
          {doc.doctor_code && (
            <span className="text-xs font-mono font-semibold text-[#A34F6B] bg-[#F6E9EE] px-2.5 py-0.5 rounded-md">
              {doc.doctor_code}
            </span>
          )}
        </div>
        <p className="text-sm text-[#A34F6B] font-medium">
          {doc.specialization} · {deptLabel(doc.department.code, doc.department.name)}
        </p>
        <p className="text-xs font-mono text-[#7D6F77]">
          {t('licenseLabel')}: {doc.license_number} · {doc.qualification}
        </p>
        {doc.bio && <p className="pt-2 text-sm text-[#6B5F66] leading-relaxed">{doc.bio}</p>}
      </div>
    </div>
  );
}
