import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarPlus, Download, Search, Video } from 'lucide-react';
import {
  DoctorAvatar,
  EmptyState,
  LoadingState,
  QRCodeCanvas,
  StatMetric,
  StatusText,
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { useHospital } from '../../context/HospitalContext';
import { useLanguage, type TranslationKey } from '../../context/LanguageContext';
import type { ConsultationType } from '../../types/models';
import { formatDateIN, formatINR, formatTimeIN } from '../../utils/format';

const TIME_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '14:30', '15:00'];

function useDeptLabel() {
  const { t } = useLanguage();
  return (code: string, fallback: string) => {
    const key = `dept_${code}` as TranslationKey;
    const translated = t(key);
    return translated && translated !== key ? translated : fallback;
  };
}

export function PatientOverviewPage() {
  const { user } = useAuth();
  const { appointments, patients, doctors, dataLoading } = useHospital();
  const { t } = useLanguage();

  const profile = patients.find((p) => p.user_id === user?.id) || patients[0];
  const myAppointments = appointments.filter(
    (a) => !profile || a.patient_id === profile.id || !user?.id.startsWith('u-pat'),
  );
  const upcoming = myAppointments.filter(
    (a) => a.status === 'confirmed' || a.status === 'pending' || a.status === 'checked_in',
  );
  const completedCount = myAppointments.filter((a) => a.status === 'completed').length;
  const pendingCount = myAppointments.filter((a) => a.status === 'pending').length;
  const cancelledCount = myAppointments.filter(
    (a) => a.status === 'cancelled' || a.status === 'rejected',
  ).length;

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
            {t('welcomeBack')}, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-[#6B5F66]">{t('patientSummarySubtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/patient/book"
            className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>{t('navBook')}</span>
          </Link>
          <Link
            to="/doctors"
            className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-[#521D32] bg-white border border-[#DECED6] rounded-xl hover:bg-[#F6E9EE] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            <span>{t('navDoctors')}</span>
          </Link>
        </div>
      </div>

      {/* 5 Patient Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatMetric label={t('totalAppointments')} value={myAppointments.length} detail={t('allVisitsNote')} />
        <StatMetric label={t('upcomingAppointments')} value={upcoming.length} detail={t('activeVisitsNote')} />
        <StatMetric label={t('completedAppointments')} value={completedCount} detail={t('notesRecordedNote')} />
        <StatMetric label={t('pendingAppointments')} value={pendingCount} detail={t('awaitingReviewNote')} />
        <StatMetric label={t('cancelledAppointments')} value={cancelledCount} detail={t('cancelledVisitsNote')} />
      </div>

      {/* Patient Profile Summary */}
      {profile && (
        <div className="bg-white border border-[#E9DCE2] rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#F0E5EA]">
            <h2 className="text-sm font-semibold text-[#521D32]">{t('profileSummary')}</h2>
            <Link to="/patient/profile" className="text-xs font-semibold text-[#A34F6B] hover:underline">
              {t('navProfile')}
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#7D6F77]">{t('patientIdLabel')}</p>
              <p className="mt-0.5 font-mono font-semibold text-[#A34F6B]">
                {profile.medical_record_number}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#7D6F77]">{t('ageLabel')}</p>
              <p className="mt-0.5 font-semibold text-[#521D32]">{profile.age ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-[#7D6F77]">{t('genderLabel')}</p>
              <p className="mt-0.5 font-semibold text-[#521D32]">{profile.gender || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-[#7D6F77]">{t('bloodGroupLabel')}</p>
              <p className="mt-0.5 font-semibold text-[#521D32]">{profile.blood_group || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-[#7D6F77]">{t('allergiesLabel')}</p>
              <p className="mt-0.5 font-medium text-[#521D32]">{profile.allergies || '—'}</p>
            </div>
          </div>
          {profile.reason_for_visit && (
            <div className="mt-4 pt-3 border-t border-[#F0E5EA] text-xs text-[#6B5F66]">
              <span className="font-semibold text-[#521D32]">{t('visitReasonLabel')}:</span>{' '}
              {profile.reason_for_visit}
            </div>
          )}
        </div>
      )}

      {/* Upcoming Appointments Table */}
      <div className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#F0E5EA] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#521D32]">{t('upcomingAppointments')}</h2>
          <Link to="/patient/appointments" className="text-xs font-semibold text-[#A34F6B] hover:underline">
            {t('viewAll')}
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={t('noUpcoming')}
              description={t('noUpcomingDesc')}
              action={
                <Link
                  to="/patient/book"
                  className="min-h-[44px] inline-flex items-center px-5 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl"
                >
                  {t('navBook')}
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
                <tr>
                  <th className="px-5 py-3">{t('referenceCol')}</th>
                  <th className="px-5 py-3">{t('doctorCol')}</th>
                  <th className="px-5 py-3">{t('dateTimeCol')}</th>
                  <th className="px-5 py-3">{t('typeCol')}</th>
                  <th className="px-5 py-3">{t('statusCol')}</th>
                  <th className="px-5 py-3 text-right">{t('actionCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E5EA]">
                {upcoming.map((appt) => {
                  const doc = doctors.find((d) => d.id === appt.doctor_id);
                  return (
                    <tr key={appt.id} className="hover:bg-[#FAF8F9]/70">
                      <td className="px-5 py-3.5 font-mono text-xs text-[#521D32] whitespace-nowrap">
                        {appt.reference_code}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#521D32] whitespace-nowrap">
                        {doc?.user.full_name || t('specialistLabel')}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#6B5F66] tabular-nums whitespace-nowrap">
                        {formatDateIN(appt.appointment_date)} · {formatTimeIN(appt.appointment_time)}
                      </td>
                      <td className="px-5 py-3.5 text-[#6B5F66] whitespace-nowrap">
                        {appt.consultation_type === 'video' ? t('videoCall') : t('inPerson')}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusText status={appt.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {appt.consultation_type === 'video' && appt.status === 'confirmed' ? (
                          <Link
                            to={`/patient/video/${appt.id}`}
                            className="text-xs font-semibold text-[#A34F6B] hover:underline"
                          >
                            {t('joinCall')}
                          </Link>
                        ) : (
                          <Link
                            to="/patient/qr"
                            className="text-xs font-semibold text-[#A34F6B] hover:underline"
                          >
                            {t('navQrPass')}
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function PatientBookPage() {
  const { departments, doctors, appointments, bookAppointment } = useHospital();
  const { t } = useLanguage();
  const deptLabel = useDeptLabel();
  const [params] = useSearchParams();
  const verifiedDoctors = doctors.filter((d) => d.is_verified && d.user.is_active);

  const [deptId, setDeptId] = useState('all');
  const [doctorId, setDoctorId] = useState(params.get('doctor') || verifiedDoctors[0]?.id || '');
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [slot, setSlot] = useState('10:00');
  const [type, setType] = useState<ConsultationType>('in_person');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const filteredDocs = useMemo(
    () => verifiedDoctors.filter((d) => deptId === 'all' || d.department_id === deptId),
    [verifiedDoctors, deptId],
  );

  const selectedDoc = doctors.find((d) => d.id === doctorId) || filteredDocs[0];

  const isSlotTaken = (time: string) =>
    appointments.some(
      (a) =>
        a.doctor_id === selectedDoc?.id &&
        a.appointment_date === date &&
        a.appointment_time.slice(0, 5) === time &&
        a.status !== 'cancelled' &&
        a.status !== 'rejected',
    );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDoc) return;
    setFeedback(null);
    if (isSlotTaken(slot)) {
      setFeedback({ ok: false, text: t('errDuplicateSlot') });
      return;
    }
    const res = await bookAppointment({
      doctor_id: selectedDoc.id,
      appointment_date: date,
      appointment_time: slot,
      consultation_type: type,
      reason: reason.trim() || undefined,
    });
    if (res.ok) {
      setFeedback({
        ok: true,
        text: `${t('bookingSuccessPrefix')} ${res.appointment?.reference_code} · ${formatDateIN(date)} · ${formatTimeIN(slot)}`,
      });
      setReason('');
    } else {
      setFeedback({ ok: false, text: res.error || t('errDuplicateSlot') });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('bookTitle')}</h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('bookDesc')}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E9DCE2] rounded-2xl p-5 sm:p-8 space-y-6"
      >
        {feedback && (
          <div
            className={`text-sm px-4 py-3 rounded-xl border ${
              feedback.ok
                ? 'bg-[#F6E9EE] border-[#E2CCD6] text-[#521D32]'
                : 'bg-[#FDECEF] border-[#F5C6CE] text-[#9F1239]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-1.5">
              {t('departmentLabel')}
            </label>
            <select
              value={deptId}
              onChange={(e) => setDeptId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl bg-white"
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
          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-1.5">
              {t('specialistLabel')}
            </label>
            <select
              value={selectedDoc?.id || ''}
              onChange={(e) => setDoctorId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl bg-white"
            >
              {filteredDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.user.full_name} — {d.specialization} ({formatINR(d.consultation_fee)})
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedDoc && (
          <div className="flex items-center gap-4 p-4 rounded-xl bg-[#FAF8F9] border border-[#E9DCE2]">
            <DoctorAvatar doctor={selectedDoc} size="md" />
            <div>
              <p className="text-sm font-semibold text-[#521D32]">{selectedDoc.user.full_name}</p>
              <p className="text-xs text-[#6B5F66] mt-0.5">
                {deptLabel(selectedDoc.department.code, selectedDoc.department.name)} ·{' '}
                {selectedDoc.qualification} · {formatINR(selectedDoc.consultation_fee)}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-1.5">
              {t('chooseDate')}
            </label>
            <input
              type="date"
              min={new Date().toISOString().slice(0, 10)}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-1.5">
              {t('visitTypeLabel')}
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#F6E9EE] rounded-xl">
              {(['in_person', 'video'] as ConsultationType[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setType(mode)}
                  className={`min-h-[38px] text-xs font-semibold rounded-lg transition-colors ${
                    type === mode ? 'bg-[#521D32] text-white shadow-sm' : 'text-[#521D32]'
                  }`}
                >
                  {mode === 'in_person' ? t('inPerson') : t('videoCall')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#521D32] mb-2">
            {t('availableSlots')}
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {TIME_SLOTS.map((time) => {
              const taken = isSlotTaken(time);
              const active = slot === time;
              return (
                <button
                  key={time}
                  type="button"
                  disabled={taken}
                  onClick={() => setSlot(time)}
                  className={`min-h-[44px] px-2 text-xs font-mono rounded-xl border transition-colors tabular-nums whitespace-nowrap ${
                    taken
                      ? 'bg-[#FAF8F9] text-[#A89CA2] border-[#E9DCE2] line-through cursor-not-allowed'
                      : active
                        ? 'bg-[#521D32] text-white border-[#521D32]'
                        : 'bg-white text-[#521D32] border-[#DECED6] hover:border-[#A34F6B] hover:bg-[#F6E9EE]'
                  }`}
                >
                  {formatTimeIN(time)}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#521D32] mb-1.5">
            {t('reasonLabel')}
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('reasonPlaceholder')}
            className="w-full px-3.5 py-2.5 text-sm border border-[#DECED6] rounded-xl"
          />
        </div>

        <button
          type="submit"
          className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525] transition-colors"
        >
          {t('confirmBookingBtn')}
        </button>
      </form>
    </div>
  );
}

export function PatientAppointmentsPage() {
  const { appointments, doctors, cancelAppointment, rescheduleAppointment, dataLoading } =
    useHospital();
  const { t } = useLanguage();
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('11:00');

  const downloadReceipt = (
    refCode: string,
    doctorName: string,
    date: string,
    time: string,
    fee: number,
  ) => {
    const content = [
      'MEDICARE SECURE — APPOINTMENT RECEIPT',
      `Reference: ${refCode}`,
      `Doctor: ${doctorName}`,
      `Scheduled: ${formatDateIN(date)} ${formatTimeIN(time)}`,
      `Consultation Fee: ${formatINR(fee)} (INR)`,
      'Branch Network: Tamil Nadu (Chennai · Madurai · Coimbatore)',
      'Note: Synthetic receipt generated from local session data.',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${refCode}-receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
          {t('navAppointments')}
        </h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('patientSummarySubtitle')}</p>
      </div>

      {appointments.length === 0 ? (
        <EmptyState
          title={t('noAppointmentsTitle')}
          description={t('noAppointmentsDesc')}
          action={
            <Link
              to="/patient/book"
              className="min-h-[44px] inline-flex items-center px-5 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl"
            >
              {t('navBook')}
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {appointments.map((appt) => {
            const doc = doctors.find((d) => d.id === appt.doctor_id);
            return (
              <div key={appt.id} className="bg-white border border-[#E9DCE2] rounded-2xl p-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#7D6F77]">
                      <span className="font-mono font-semibold text-[#521D32]">
                        {appt.reference_code}
                      </span>
                      <span>·</span>
                      <StatusText status={appt.status} />
                      <span>·</span>
                      <span>{appt.consultation_type === 'video' ? t('videoCall') : t('inPerson')}</span>
                    </div>
                    <h2 className="mt-1.5 text-base font-semibold text-[#521D32]">
                      {doc?.user.full_name || t('specialistLabel')}
                    </h2>
                    <p className="text-xs font-mono text-[#6B5F66] tabular-nums mt-0.5">
                      {formatDateIN(appt.appointment_date)} · {formatTimeIN(appt.appointment_time)}
                    </p>
                    {appt.reason && <p className="mt-2 text-sm text-[#6B5F66]">{appt.reason}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {appt.consultation_type === 'video' && appt.status === 'confirmed' && (
                      <Link
                        to={`/patient/video/${appt.id}`}
                        className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-[#A34F6B] rounded-xl inline-flex items-center gap-1.5"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>{t('joinCall')}</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        downloadReceipt(
                          appt.reference_code,
                          doc?.user.full_name || t('specialistLabel'),
                          appt.appointment_date,
                          appt.appointment_time,
                          doc?.consultation_fee || 0,
                        )
                      }
                      className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#521D32] border border-[#DECED6] rounded-xl hover:bg-[#F6E9EE] inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('receipt')}</span>
                    </button>
                    {(appt.status === 'pending' || appt.status === 'confirmed') && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleId(appt.id);
                            setNewDate(appt.appointment_date);
                            setNewTime(appt.appointment_time.slice(0, 5));
                          }}
                          className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#521D32] border border-[#DECED6] rounded-xl hover:bg-[#F6E9EE]"
                        >
                          {t('reschedule')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void cancelAppointment(appt.id, 'Cancelled by patient')}
                          className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#9F1239] border border-[#F5C6CE] rounded-xl hover:bg-[#FDECEF]"
                        >
                          {t('cancel')}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {rescheduleId === appt.id && (
                  <div className="mt-4 pt-4 border-t border-[#F0E5EA] flex flex-wrap items-end gap-3">
                    <div>
                      <label className="block text-xs text-[#6B5F66] mb-1">{t('newDateLabel')}</label>
                      <input
                        type="date"
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="min-h-[40px] px-3 py-1.5 text-sm border border-[#DECED6] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#6B5F66] mb-1">{t('newTimeLabel')}</label>
                      <select
                        value={newTime}
                        onChange={(e) => setNewTime(e.target.value)}
                        className="min-h-[40px] px-3 py-1.5 text-sm border border-[#DECED6] rounded-xl bg-white"
                      >
                        {TIME_SLOTS.map((time) => (
                          <option key={time} value={time}>
                            {formatTimeIN(time)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await rescheduleAppointment(appt.id, newDate, newTime);
                        setRescheduleId(null);
                      }}
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#521D32] rounded-xl"
                    >
                      {t('saveNewTime')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRescheduleId(null)}
                      className="min-h-[40px] px-3 py-2 text-xs text-[#6B5F66]"
                    >
                      {t('close')}
                    </button>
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

export function PatientQRPassPage() {
  const { appointments, doctors, generateQrToken, dataLoading } = useHospital();
  const { t } = useLanguage();
  const [issuedMsg, setIssuedMsg] = useState('');

  if (dataLoading) return <LoadingState />;

  const eligible = appointments.filter(
    (a) => a.status === 'confirmed' || a.status === 'checked_in',
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('qrTitle')}</h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('qrDesc')}</p>
      </div>
      {issuedMsg && (
        <p className="text-sm bg-[#F6E9EE] border border-[#E2CCD6] rounded-xl px-4 py-3 text-[#521D32]">
          {issuedMsg}
        </p>
      )}

      {eligible.length === 0 ? (
        <EmptyState title={t('noQrReadyTitle')} description={t('noQrReadyDesc')} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {eligible.map((appt) => {
            const doc = doctors.find((d) => d.id === appt.doctor_id);
            return (
              <div
                key={appt.id}
                className="bg-white border border-[#E9DCE2] rounded-2xl p-6 flex flex-col items-center text-center"
              >
                <p className="text-xs font-mono text-[#7D6F77]">
                  {appt.reference_code} · <StatusText status={appt.status} />
                </p>
                <h2 className="mt-1 text-base font-semibold text-[#521D32]">
                  {doc?.user.full_name}
                </h2>
                <p className="text-xs font-mono text-[#6B5F66] tabular-nums mt-0.5">
                  {formatDateIN(appt.appointment_date)} · {formatTimeIN(appt.appointment_time)}
                </p>

                <div className="my-5">
                  {appt.qr_token ? (
                    <QRCodeCanvas value={appt.qr_token} size={184} />
                  ) : (
                    <div className="w-[184px] h-[184px] rounded-xl border border-dashed border-[#DECED6] flex items-center justify-center text-xs text-[#7D6F77] p-4">
                      {t('qrEmptyHint')}
                    </div>
                  )}
                </div>

                {appt.qr_token && (
                  <p className="text-[11px] font-mono text-[#7D6F77] break-all max-w-xs mb-3">
                    {appt.qr_token}
                  </p>
                )}

                {appt.status === 'checked_in' ? (
                  <p className="text-xs font-semibold text-[#A34F6B]">{t('qrUsedLabel')}</p>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await generateQrToken(appt.id);
                      setIssuedMsg(
                        res.ok
                          ? `${t('qrIssuedPrefix')} ${appt.reference_code}.`
                          : res.error || t('errAuthFailed'),
                      );
                    }}
                    className="min-h-[44px] px-5 py-2.5 text-xs font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525]"
                  >
                    {appt.qr_token ? t('rotateQrBtn') : t('generateQrBtn')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PatientRecordsPage() {
  const { medicalRecords, prescriptions, doctors, dataLoading } = useHospital();
  const { t } = useLanguage();

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('recordsTitle')}</h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('recordsDesc')}</p>
      </div>

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[#521D32]">{t('prescriptionsTitle')}</h2>
        {prescriptions.length === 0 ? (
          <EmptyState title={t('noPrescriptionsTitle')} description={t('noPrescriptionsDesc')} />
        ) : (
          prescriptions.map((rx) => {
            const doc = doctors.find((d) => d.id === rx.doctor_id);
            return (
              <div key={rx.id} className="bg-white border border-[#E9DCE2] rounded-2xl p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#F0E5EA]">
                  <div>
                    <h3 className="text-base font-semibold text-[#521D32]">{rx.diagnosis}</h3>
                    <p className="text-xs text-[#7D6F77] mt-0.5">
                      {t('prescribedBy')}: {doc?.user.full_name || t('specialistLabel')}
                    </p>
                  </div>
                  {rx.valid_until && (
                    <p className="text-xs font-mono text-[#7D6F77]">
                      {t('validUntil')} {formatDateIN(rx.valid_until)}
                    </p>
                  )}
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-[#6B5F66] border-b border-[#F0E5EA]">
                      <tr>
                        <th className="py-2 pr-4">{t('medicationCol')}</th>
                        <th className="py-2 pr-4">{t('dosageCol')}</th>
                        <th className="py-2 pr-4">{t('frequencyCol')}</th>
                        <th className="py-2">{t('durationCol')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F6E9EE]">
                      {rx.medications_json.map((m, i) => (
                        <tr key={i}>
                          <td className="py-2.5 pr-4 font-medium text-[#521D32]">{m.name}</td>
                          <td className="py-2.5 pr-4 text-[#6B5F66] font-mono text-xs">{m.dosage}</td>
                          <td className="py-2.5 pr-4 text-[#6B5F66]">{m.frequency}</td>
                          <td className="py-2.5 text-[#6B5F66]">{m.duration}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {rx.instructions && <p className="mt-4 text-sm text-[#6B5F66]">{rx.instructions}</p>}
              </div>
            );
          })
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[#521D32]">{t('clinicalHistoryTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {medicalRecords.map((rec) => (
            <div key={rec.id} className="bg-white border border-[#E9DCE2] rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#A34F6B]">{rec.record_type}</p>
              <h3 className="mt-1 text-base font-semibold text-[#521D32]">{rec.title}</h3>
              <p className="mt-2 text-sm text-[#6B5F66] leading-relaxed">{rec.summary}</p>
              {rec.file_original_name && (
                <p className="mt-3 text-xs font-mono text-[#7D6F77]">
                  {t('attachmentLabel')}: {rec.file_original_name}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function PatientQueuePage() {
  const { queueTokens, departments, dataLoading } = useHospital();
  const { t } = useLanguage();
  const deptLabel = useDeptLabel();
  const serving = queueTokens.find(
    (q) => q.status === 'in_consultation' || q.status === 'called',
  );

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('queueTitle')}</h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('queueDesc')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <StatMetric
          label={t('currentlyServing')}
          value={serving?.token_code || t('noServing')}
          detail={serving ? undefined : t('awaitingCall')}
        />
        <StatMetric
          label={t('issuedToday')}
          value={queueTokens.length}
          detail={t('duplicatePrevented')}
        />
      </div>

      <div className="bg-white border border-[#E9DCE2] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF8F9] text-xs font-medium text-[#6B5F66] border-b border-[#E9DCE2]">
              <tr>
                <th className="px-5 py-3">{t('tokenCol')}</th>
                <th className="px-5 py-3">{t('departmentCol')}</th>
                <th className="px-5 py-3">{t('dateCol')}</th>
                <th className="px-5 py-3">{t('statusCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E5EA]">
              {queueTokens.map((q) => {
                const dept = departments.find((d) => d.id === q.department_id);
                return (
                  <tr key={q.id}>
                    <td className="px-5 py-3.5 font-mono font-semibold text-[#521D32] tabular-nums">
                      {q.token_code}
                    </td>
                    <td className="px-5 py-3.5 text-[#6B5F66]">
                      {dept ? deptLabel(dept.code, dept.name) : q.department_id}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#7D6F77] tabular-nums">
                      {formatDateIN(q.queue_date)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusText status={q.status} />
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

export function PatientNotificationsPage() {
  const { notifications, markNotificationRead, dataLoading } = useHospital();
  const { t } = useLanguage();

  if (dataLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">
          {t('notificationsTitle')}
        </h1>
        <p className="mt-1 text-sm text-[#6B5F66]">{t('notificationsDesc')}</p>
      </div>
      <div className="space-y-3">
        {notifications.map((n) => (
          <div
            key={n.id}
            className="bg-white border border-[#E9DCE2] rounded-2xl p-5 flex items-start justify-between gap-4"
          >
            <div>
              <p className="text-xs text-[#7D6F77]">
                {n.category} · {n.delivery_channel === 'email_sent' ? t('emailSent') : t('inAppOnly')} ·{' '}
                {n.is_read ? t('read') : t('unread')}
              </p>
              <h2 className="mt-1 text-sm font-semibold text-[#521D32]">{n.title}</h2>
              <p className="mt-1 text-sm text-[#6B5F66]">{n.message}</p>
            </div>
            {!n.is_read && (
              <button
                type="button"
                onClick={() => void markNotificationRead(n.id)}
                className="min-h-[36px] text-xs font-semibold text-[#A34F6B] hover:underline whitespace-nowrap shrink-0"
              >
                {t('markRead')}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PatientProfilePage() {
  const { user, togglePreviewMfa, isPreviewSession } = useAuth();
  const { patients, updatePatientProfile } = useHospital();
  const { t } = useLanguage();
  const profile = patients.find((p) => p.user_id === user?.id) || patients[0];
  const [phone, setPhone] = useState(profile?.user.phone || '');
  const [allergies, setAllergies] = useState(profile?.allergies || '');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setError('');
    setSaved(false);
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (phone.trim() && !/^[6-9]\d{9}$/.test(digits)) {
      setError(t('editProfilePhoneError'));
      return;
    }
    const res = await updatePatientProfile({
      phone: phone.trim() || undefined,
      allergies,
    });
    if (!res.ok) {
      setError(res.error || t('errAuthFailed'));
      return;
    }
    setSaved(true);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#521D32]">{t('profileTitle')}</h1>
        <p className="mt-1 text-sm text-[#6B5F66]">
          {t('patientIdLabel')}:{' '}
          <span className="font-mono font-semibold text-[#A34F6B]">
            {profile?.medical_record_number}
          </span>
        </p>
      </div>

      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-6 space-y-4">
        {error && (
          <p className="text-xs text-[#9F1239] bg-[#FDECEF] border border-[#F5C6CE] rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}
        {saved && <p className="text-xs text-[#521D32] font-semibold">{t('profileUpdatedMsg')}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-1.5">{t('fullName')}</label>
            <input
              type="text"
              value={user?.full_name || ''}
              disabled
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#FAF8F9] border border-[#E9DCE2] rounded-xl text-[#6B5F66]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#521D32] mb-1.5">
              {t('ageLabel')} / {t('genderLabel')}
            </label>
            <input
              type="text"
              value={`${profile?.age ?? '—'} · ${profile?.gender || '—'}`}
              disabled
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#FAF8F9] border border-[#E9DCE2] rounded-xl text-[#6B5F66]"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#521D32] mb-1.5">{t('mobileLabel')}</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#521D32] mb-1.5">
            {t('allergiesLabel')}
          </label>
          <textarea
            rows={2}
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-[#DECED6] rounded-xl"
          />
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#521D32] rounded-xl hover:bg-[#3D1525]"
        >
          {t('saveProfileBtn')}
        </button>
      </div>

      <div className="bg-white border border-[#E9DCE2] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#521D32]">{t('mfaTitle')}</h2>
          <p className="mt-1 text-xs text-[#6B5F66]">
            {t('statusCol')}:{' '}
            <span className="font-semibold text-[#521D32]">
              {user?.mfa_enabled ? t('enabled') : t('disabled')}
            </span>
          </p>
        </div>
        {isPreviewSession ? (
          <button
            type="button"
            onClick={togglePreviewMfa}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-[#521D32] border border-[#DECED6] rounded-xl hover:bg-[#F6E9EE]"
          >
            {user?.mfa_enabled ? t('disablePreviewBtn') : t('enablePreviewBtn')}
          </button>
        ) : (
          <span className="text-xs text-[#7D6F77]">{t('mfaServerManaged')}</span>
        )}
      </div>
    </div>
  );
}
