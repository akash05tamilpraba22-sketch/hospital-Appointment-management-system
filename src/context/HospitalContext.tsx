import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  DEMO_APPOINTMENTS,
  DEMO_AUDIT_LOGS,
  DEMO_DEPARTMENTS,
  DEMO_DOCTORS,
  DEMO_FAILED_LOGINS,
  DEMO_MEDICAL_RECORDS,
  DEMO_NOTIFICATIONS,
  DEMO_PATIENTS,
  DEMO_PRESCRIPTIONS,
  DEMO_QUEUE_TOKENS,
  DEMO_SCHEDULES,
} from '../data/demoData';
import { api, extractApiError } from '../services/api';
import { useAuth } from './AuthContext';
import type {
  AdminStats,
  Appointment,
  AuditLog,
  ConsultationType,
  Department,
  Doctor,
  DoctorSchedule,
  FailedLoginAttempt,
  MedicalRecord,
  MedicationItem,
  NotificationItem,
  Patient,
  Prescription,
  QueueStatus,
  QueueToken,
} from '../types/models';

interface HospitalContextValue {
  departments: Department[];
  doctors: Doctor[];
  patients: Patient[];
  schedules: DoctorSchedule[];
  appointments: Appointment[];
  prescriptions: Prescription[];
  medicalRecords: MedicalRecord[];
  queueTokens: QueueToken[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  failedLogins: FailedLoginAttempt[];
  dataLoading: boolean;
  dataError: string | null;
  bookAppointment: (input: {
    doctor_id: string;
    appointment_date: string;
    appointment_time: string;
    consultation_type: ConsultationType;
    reason?: string;
  }) => Promise<{ ok: boolean; error?: string; appointment?: Appointment }>;
  rescheduleAppointment: (id: string, date: string, time: string) => Promise<{ ok: boolean; error?: string }>;
  cancelAppointment: (id: string, reason: string) => Promise<void>;
  acceptAppointment: (id: string) => Promise<void>;
  rejectAppointment: (id: string, reason: string) => Promise<void>;
  completeAppointment: (id: string, notes: string, followUpDate?: string) => Promise<void>;
  createPrescription: (input: {
    appointment_id: string;
    diagnosis: string;
    medications: MedicationItem[];
    instructions?: string;
    follow_up_notes?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  generateQrToken: (appointmentId: string) => Promise<{ ok: boolean; token?: string; error?: string }>;
  verifyQrToken: (token: string) => Promise<{ ok: boolean; message: string }>;
  updateQueueStatus: (tokenId: string, status: QueueStatus) => Promise<void>;
  addScheduleBlock: (input: {
    day_of_week: number;
    start_time: string;
    end_time: string;
    slot_duration_minutes: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  verifyDoctor: (doctorId: string) => Promise<void>;
  toggleUserActive: (userId: string, role: 'patient' | 'doctor') => Promise<void>;
  addDepartment: (input: { name: string; code: string; description: string; floor_location: string; head_name?: string }) => Promise<{ ok: boolean; error?: string }>;
  updateDepartment: (id: string, patch: Partial<Department>) => Promise<{ ok: boolean; error?: string }>;
  createDoctor: (input: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    department_id: string;
    license_number: string;
    specialization: string;
    qualification: string;
    experience_years: number;
    consultation_fee: number;
    available_days: number[];
    available_start_time: string;
    available_end_time: string;
    slot_duration_minutes: number;
    accepts_video: boolean;
    is_active: boolean;
  }) => Promise<{ ok: boolean; doctor?: Doctor; error?: string }>;
  updateDoctor: (id: string, patch: {
    full_name?: string;
    phone?: string;
    department_id?: string;
    specialization?: string;
    qualification?: string;
    experience_years?: number;
    consultation_fee?: number;
    accepts_video?: boolean;
    is_verified?: boolean;
    is_active?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  adminStats: AdminStats;
  markNotificationRead: (id: string) => Promise<void>;
  updatePatientProfile: (patch: Partial<Patient> & { phone?: string }) => Promise<{ ok: boolean; error?: string }>;
}

const HospitalContext = createContext<HospitalContextValue | null>(null);

function makeRandomToken(prefix: string): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `${prefix}-${hex}`;
}

export function HospitalProvider({ children }: { children: ReactNode }) {
  const { user, backendReachable, databaseConnected, isPreviewSession } = useAuth();
  const isLiveApi = backendReachable && databaseConnected && !isPreviewSession;

  const [departments, setDepartments] = useState<Department[]>(DEMO_DEPARTMENTS);
  const [doctors, setDoctors] = useState<Doctor[]>(DEMO_DOCTORS);
  const [patients, setPatients] = useState<Patient[]>(DEMO_PATIENTS);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>(DEMO_SCHEDULES);
  const [appointments, setAppointments] = useState<Appointment[]>(DEMO_APPOINTMENTS);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(DEMO_PRESCRIPTIONS);
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>(DEMO_MEDICAL_RECORDS);
  const [queueTokens, setQueueTokens] = useState<QueueToken[]>(DEMO_QUEUE_TOKENS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(DEMO_AUDIT_LOGS);
  const [failedLogins, setFailedLogins] = useState<FailedLoginAttempt[]>(DEMO_FAILED_LOGINS);
  const [serverStats, setServerStats] = useState<AdminStats | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const appendAudit = useCallback(
    (action: string, resourceType: string, resourceId: string, status = 'success') => {
      setAuditLogs((prev) => [
        {
          id: `aud-${Date.now()}`,
          actor_user_id: user?.id || null,
          actor_role: user?.role || null,
          action,
          resource_type: resourceType,
          resource_id: resourceId,
          ip_address: 'local-preview',
          status,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    [user],
  );

  useEffect(() => {
    if (!isLiveApi) {
      return;
    }
    let active = true;
    const syncPublic = async () => {
      setDataLoading(true);
      setDataError(null);
      try {
        const [deptRes, docRes] = await Promise.all([
          api.get<Department[]>('/departments'),
          api.get<Doctor[]>('/doctors'),
        ]);
        if (!active) return;
        setDepartments(deptRes.data);
        setDoctors(docRes.data);

        if (user) {
          const [apptRes, rxRes, recRes, qRes, noteRes] = await Promise.all([
            api.get<Appointment[]>('/appointments'),
            api.get<Prescription[]>('/prescriptions'),
            api.get<MedicalRecord[]>('/medical-records'),
            api.get<QueueToken[]>('/queue'),
            api.get<NotificationItem[]>('/notifications'),
          ]);
          if (!active) return;
          setAppointments(apptRes.data);
          setPrescriptions(rxRes.data);
          setMedicalRecords(recRes.data);
          setQueueTokens(qRes.data);
          setNotifications(noteRes.data);

          if (user.role === 'patient') {
            const meRes = await api.get<Patient>('/patients/me');
            if (!active) return;
            setPatients([meRes.data]);
          } else if (user.role === 'doctor') {
            const docMeRes = await api.get<Doctor>('/doctors/me');
            const schedRes = await api.get<DoctorSchedule[]>(`/schedules/doctor/${docMeRes.data.id}`);
            if (!active) return;
            setDoctors((prev) =>
              prev.some((d) => d.id === docMeRes.data.id)
                ? prev.map((d) => (d.id === docMeRes.data.id ? docMeRes.data : d))
                : [docMeRes.data, ...prev],
            );
            setSchedules(schedRes.data);
          } else if (user.role === 'admin') {
            const [patRes, allDocRes, allDeptRes, allApptRes, audRes, flRes, statsRes] = await Promise.all([
              api.get<Patient[]>('/admin/patients'),
              api.get<Doctor[]>('/admin/doctors'),
              api.get<Department[]>('/departments', { params: { include_inactive: true } }),
              api.get<Appointment[]>('/admin/appointments'),
              api.get<AuditLog[]>('/audit-logs'),
              api.get<FailedLoginAttempt[]>('/admin/security/failed-logins'),
              api.get<AdminStats>('/admin/stats'),
            ]);
            if (!active) return;
            setPatients(patRes.data);
            setDoctors(allDocRes.data);
            setDepartments(allDeptRes.data);
            setAppointments(allApptRes.data);
            setAuditLogs(audRes.data);
            setFailedLogins(flRes.data);
            setServerStats(statsRes.data);
          }
        }
      } catch (err: unknown) {
        if (active) {
          setDataError(extractApiError(err, 'Failed to synchronize data from the FastAPI backend.').message);
        }
      } finally {
        if (active) setDataLoading(false);
      }
    };
    void syncPublic();
    return () => {
      active = false;
    };
  }, [isLiveApi, user]);

  const bookAppointment: HospitalContextValue['bookAppointment'] = async (input) => {
    const conflict = appointments.find(
      (a) =>
        a.doctor_id === input.doctor_id &&
        a.appointment_date === input.appointment_date &&
        a.appointment_time.slice(0, 5) === input.appointment_time.slice(0, 5) &&
        a.status !== 'cancelled' &&
        a.status !== 'rejected',
    );
    if (conflict) {
      return { ok: false, error: 'This time slot is already reserved. Please select another time.' };
    }

    if (isLiveApi) {
      try {
        const res = await api.post<Appointment>('/appointments', input);
        setAppointments((prev) => [res.data, ...prev]);
        return { ok: true, appointment: res.data };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Booking failed.').message };
      }
    }

    const doc = doctors.find((d) => d.id === input.doctor_id);
    const created: Appointment = {
      id: `apt-${Date.now()}`,
      reference_code: `APT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      patient_id: patients[0]?.id || 'pat-preview',
      doctor_id: input.doctor_id,
      department_id: doc?.department_id || 'dept-car',
      appointment_date: input.appointment_date,
      appointment_time: input.appointment_time.slice(0, 5),
      consultation_type: input.consultation_type,
      status: 'pending',
      reason: input.reason || null,
      created_at: new Date().toISOString(),
    };
    setAppointments((prev) => [created, ...prev]);
    setNotifications((prev) => [
      {
        id: `note-${Date.now()}`,
        title: 'Appointment Request Created (Preview)',
        message: `Reference ${created.reference_code} is pending doctor confirmation in local preview.`,
        category: 'appointment',
        delivery_channel: 'in_app',
        is_read: false,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    appendAudit('appointment.created', 'appointment', created.id);
    return { ok: true, appointment: created };
  };

  const rescheduleAppointment = async (id: string, date: string, time: string) => {
    if (isLiveApi) {
      try {
        const res = await api.patch<Appointment>(`/appointments/${id}/reschedule`, {
          appointment_date: date,
          appointment_time: time,
        });
        setAppointments((prev) => prev.map((a) => (a.id === id ? res.data : a)));
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Reschedule failed.').message };
      }
    }
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, appointment_date: date, appointment_time: time, status: 'pending' } : a,
      ),
    );
    appendAudit('appointment.rescheduled', 'appointment', id);
    return { ok: true };
  };

  const cancelAppointment = async (id: string, reason: string) => {
    if (isLiveApi) {
      const res = await api.patch<Appointment>(`/appointments/${id}/cancel`, { reason });
      setAppointments((prev) => prev.map((a) => (a.id === id ? res.data : a)));
      return;
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'cancelled', cancellation_reason: reason } : a)),
    );
    appendAudit('appointment.cancelled', 'appointment', id);
  };

  const acceptAppointment = async (id: string) => {
    if (isLiveApi) {
      const res = await api.patch<Appointment>(`/appointments/${id}/accept`);
      setAppointments((prev) => prev.map((a) => (a.id === id ? res.data : a)));
      return;
    }
    const target = appointments.find((a) => a.id === id);
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: 'confirmed',
              qr_token: a.qr_token || makeRandomToken('PREVIEW-QR'),
              qr_used: false,
            }
          : a,
      ),
    );
    if (target && !queueTokens.some((q) => q.appointment_id === id)) {
      const dept = departments.find((d) => d.id === target.department_id);
      const nextNum = queueTokens.length + 1;
      setQueueTokens((prev) => [
        ...prev,
        {
          id: `qt-${Date.now()}`,
          appointment_id: id,
          department_id: target.department_id,
          doctor_id: target.doctor_id,
          queue_date: target.appointment_date,
          token_code: `${dept?.code || 'GEN'}-${String(nextNum).padStart(3, '0')}`,
          token_number: nextNum,
          status: 'waiting',
          called_at: null,
        },
      ]);
    }
    appendAudit('appointment.accepted', 'appointment', id);
  };

  const rejectAppointment = async (id: string, reason: string) => {
    if (isLiveApi) {
      const res = await api.patch<Appointment>(`/appointments/${id}/reject`, {
        rejection_reason: reason,
      });
      setAppointments((prev) => prev.map((a) => (a.id === id ? res.data : a)));
      return;
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'rejected', cancellation_reason: reason } : a)),
    );
    appendAudit('appointment.rejected', 'appointment', id);
  };

  const completeAppointment = async (id: string, notes: string, followUpDate?: string) => {
    if (isLiveApi) {
      const res = await api.patch<Appointment>(`/appointments/${id}/complete`, {
        consultation_notes: notes,
        follow_up_date: followUpDate || null,
      });
      setAppointments((prev) => prev.map((a) => (a.id === id ? res.data : a)));
      return;
    }
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: 'completed',
              consultation_notes: notes,
              follow_up_date: followUpDate || null,
            }
          : a,
      ),
    );
    appendAudit('appointment.completed', 'appointment', id);
  };

  const createPrescription: HospitalContextValue['createPrescription'] = async (input) => {
    if (isLiveApi) {
      try {
        const res = await api.post<Prescription>('/prescriptions', input);
        setPrescriptions((prev) => [res.data, ...prev]);
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Failed to save prescription.').message };
      }
    }
    const appt = appointments.find((a) => a.id === input.appointment_id);
    if (!appt) return { ok: false, error: 'Appointment not found.' };
    if (prescriptions.some((p) => p.appointment_id === input.appointment_id)) {
      return { ok: false, error: 'A prescription already exists for this appointment.' };
    }
    const rx: Prescription = {
      id: `rx-${Date.now()}`,
      appointment_id: input.appointment_id,
      patient_id: appt.patient_id,
      doctor_id: appt.doctor_id,
      diagnosis: input.diagnosis,
      medications_json: input.medications,
      instructions: input.instructions || null,
      follow_up_notes: input.follow_up_notes || null,
      created_at: new Date().toISOString(),
    };
    setPrescriptions((prev) => [rx, ...prev]);
    appendAudit('prescription.created', 'prescription', rx.id);
    return { ok: true };
  };

  const generateQrToken = async (appointmentId: string) => {
    if (isLiveApi) {
      try {
        const res = await api.post(`/qr-checkin/appointments/${appointmentId}/generate`);
        return { ok: true, token: res.data.token };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Unable to generate QR pass.').message };
      }
    }
    const appt = appointments.find((a) => a.id === appointmentId);
    if (!appt) return { ok: false, error: 'Appointment not found.' };
    if (appt.qr_used) return { ok: false, error: 'Appointment has already been checked in.' };
    const tok = appt.qr_token || makeRandomToken('PREVIEW-OPAQUE');
    setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? { ...a, qr_token: tok } : a)));
    return { ok: true, token: tok };
  };

  const verifyQrToken = async (token: string) => {
    const clean = token.trim();
    if (!clean) return { ok: false, message: 'Enter or paste a QR check-in token.' };
    if (isLiveApi) {
      try {
        const res = await api.post('/qr-checkin/verify', { token: clean });
        return { ok: true, message: `${res.data.message} (${res.data.appointment_reference})` };
      } catch (err: unknown) {
        return { ok: false, message: extractApiError(err, 'QR token validation failed.').message };
      }
    }
    const found = appointments.find((a) => a.qr_token === clean);
    if (!found) {
      appendAudit('qr_checkin.invalid_token', 'qr_checkin', 'unknown', 'blocked');
      return { ok: false, message: 'Unrecognized QR token. Check-in denied.' };
    }
    if (found.qr_used || found.status === 'checked_in') {
      appendAudit('qr_checkin.duplicate_attempt', 'qr_checkin', found.id, 'blocked');
      return { ok: false, message: 'Duplicate check-in blocked: this QR pass has already been redeemed.' };
    }
    if (found.status !== 'confirmed') {
      return { ok: false, message: 'Only confirmed appointments are eligible for check-in.' };
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === found.id ? { ...a, status: 'checked_in', qr_used: true } : a)),
    );
    appendAudit('qr_checkin.verified', 'appointment', found.id, 'success');
    return { ok: true, message: `Checked in appointment ${found.reference_code} successfully.` };
  };

  const updateQueueStatus = async (tokenId: string, status: QueueStatus) => {
    if (isLiveApi) {
      const res = await api.patch<QueueToken>(`/queue/${tokenId}`, { status });
      setQueueTokens((prev) => prev.map((t) => (t.id === tokenId ? res.data : t)));
      return;
    }
    setQueueTokens((prev) =>
      prev.map((t) =>
        t.id === tokenId
          ? { ...t, status, called_at: status === 'called' || status === 'in_consultation' ? new Date().toISOString() : t.called_at }
          : t,
      ),
    );
    appendAudit('queue.status_updated', 'queue_token', tokenId);
  };

  const addScheduleBlock: HospitalContextValue['addScheduleBlock'] = async (input) => {
    if (isLiveApi) {
      try {
        const res = await api.post<DoctorSchedule>('/schedules/me', input);
        setSchedules((prev) => [...prev, res.data]);
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Could not add schedule block.').message };
      }
    }
    setSchedules((prev) => [
      ...prev,
      {
        id: `sch-${Date.now()}`,
        doctor_id: doctors[0]?.id || 'doc-preview',
        ...input,
        max_patients: 8,
        is_available: true,
      },
    ]);
    return { ok: true };
  };

  const verifyDoctor = async (doctorId: string) => {
    if (isLiveApi) {
      const res = await api.patch<Doctor>(`/admin/doctors/${doctorId}/verify`);
      setDoctors((prev) => prev.map((d) => (d.id === doctorId ? res.data : d)));
      return;
    }
    setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, is_verified: true } : d)));
    appendAudit('admin.doctor_verified', 'doctor', doctorId);
  };

  const toggleUserActive = async (userId: string, role: 'patient' | 'doctor') => {
    if (role === 'patient') {
      const current = patients.find((p) => p.user_id === userId)?.user.is_active ?? true;
      if (isLiveApi) {
        await api.patch(`/admin/users/${userId}/status`, null, { params: { is_active: !current } });
      }
      setPatients((prev) =>
        prev.map((p) => (p.user_id === userId ? { ...p, user: { ...p.user, is_active: !current } } : p)),
      );
    } else {
      const current = doctors.find((d) => d.user_id === userId)?.user.is_active ?? true;
      if (isLiveApi) {
        await api.patch(`/admin/users/${userId}/status`, null, { params: { is_active: !current } });
      }
      setDoctors((prev) =>
        prev.map((d) => (d.user_id === userId ? { ...d, user: { ...d.user, is_active: !current } } : d)),
      );
    }
    appendAudit('admin.user_status_changed', 'user', userId);
  };

  const addDepartment: HospitalContextValue['addDepartment'] = async (input) => {
    if (isLiveApi) {
      try {
        const res = await api.post<Department>('/departments', input);
        setDepartments((prev) => [...prev, res.data]);
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Could not create department.').message };
      }
    }
    const created: Department = {
      id: `dept-${Date.now()}`,
      name: input.name,
      code: input.code,
      description: input.description,
      floor_location: input.floor_location,
      head_name: input.head_name || null,
      is_active: true,
    };
    setDepartments((prev) => [...prev, created]);
    appendAudit('admin.department_created', 'department', input.code);
    return { ok: true };
  };

  const updateDepartment: HospitalContextValue['updateDepartment'] = async (id, patch) => {
    if (isLiveApi) {
      try {
        const res = await api.patch<Department>(`/departments/${id}`, patch);
        setDepartments((prev) => prev.map((d) => (d.id === id ? res.data : d)));
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Could not update department.').message };
      }
    }
    setDepartments((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    appendAudit('admin.department_updated', 'department', id);
    return { ok: true };
  };

  const createDoctor: HospitalContextValue['createDoctor'] = async (input) => {
    if (isLiveApi) {
      try {
        const res = await api.post<Doctor>('/admin/doctors', input);
        setDoctors((prev) => [res.data, ...prev]);
        return { ok: true, doctor: res.data };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Could not register doctor.').message };
      }
    }
    const dept = departments.find((d) => d.id === input.department_id) || departments[0];
    const randCode = `DOC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const userId = `u-doc-${Date.now()}`;
    const doctorId = `doc-${Date.now()}`;
    const newDoctor: Doctor = {
      id: doctorId,
      doctor_code: randCode,
      user_id: userId,
      department_id: dept.id,
      license_number: input.license_number,
      specialization: input.specialization,
      qualification: input.qualification,
      experience_years: input.experience_years,
      consultation_fee: input.consultation_fee,
      bio: null,
      is_verified: true,
      accepts_video: input.accepts_video,
      user: {
        id: userId,
        email: input.email.toLowerCase(),
        full_name: input.full_name,
        phone: input.phone,
        role: 'doctor',
        is_active: input.is_active,
        is_email_verified: true,
        mfa_enabled: false,
        created_at: new Date().toISOString(),
      },
      department: dept,
    };
    setDoctors((prev) => [newDoctor, ...prev]);
    const newBlocks: DoctorSchedule[] = input.available_days.map((day, i) => ({
      id: `sch-${Date.now()}-${i}`,
      doctor_id: doctorId,
      day_of_week: day,
      start_time: input.available_start_time,
      end_time: input.available_end_time,
      slot_duration_minutes: input.slot_duration_minutes,
      max_patients: 10,
      is_available: true,
    }));
    setSchedules((prev) => [...prev, ...newBlocks]);
    appendAudit('admin.doctor_created', 'doctor', randCode);
    return { ok: true, doctor: newDoctor };
  };

  const updateDoctor: HospitalContextValue['updateDoctor'] = async (id, patch) => {
    if (isLiveApi) {
      try {
        const res = await api.patch<Doctor>(`/admin/doctors/${id}`, patch);
        setDoctors((prev) => prev.map((d) => (d.id === id ? res.data : d)));
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Could not update doctor.').message };
      }
    }
    setDoctors((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const nextDept = patch.department_id
          ? departments.find((dep) => dep.id === patch.department_id) || d.department
          : d.department;
        return {
          ...d,
          department_id: nextDept.id,
          department: nextDept,
          specialization: patch.specialization ?? d.specialization,
          qualification: patch.qualification ?? d.qualification,
          experience_years: patch.experience_years ?? d.experience_years,
          consultation_fee: patch.consultation_fee ?? d.consultation_fee,
          accepts_video: patch.accepts_video ?? d.accepts_video,
          is_verified: patch.is_verified ?? d.is_verified,
          user: {
            ...d.user,
            full_name: patch.full_name ?? d.user.full_name,
            phone: patch.phone ?? d.user.phone,
            is_active: patch.is_active ?? d.user.is_active,
          },
        };
      }),
    );
    appendAudit('admin.doctor_updated', 'doctor', id);
    return { ok: true };
  };

  const markNotificationRead = async (id: string) => {
    if (isLiveApi) {
      await api.patch(`/notifications/${id}/read`);
    }
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const updatePatientProfile: HospitalContextValue['updatePatientProfile'] = async (patch) => {
    if (isLiveApi) {
      try {
        const res = await api.patch<Patient>('/patients/me', {
          phone: patch.phone,
          allergies: patch.allergies,
          address: patch.address,
          blood_group: patch.blood_group,
          gender: patch.gender,
          date_of_birth: patch.date_of_birth,
          emergency_contact_name: patch.emergency_contact_name,
          emergency_contact_phone: patch.emergency_contact_phone,
        });
        setPatients([res.data]);
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: extractApiError(err, 'Could not update profile.').message };
      }
    }
    setPatients((prev) =>
      prev.map((p, idx) =>
        idx === 0
          ? {
              ...p,
              ...patch,
              user: patch.phone !== undefined ? { ...p.user, phone: patch.phone } : p.user,
            }
          : p,
      ),
    );
    return { ok: true };
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const computedAdminStats: AdminStats =
    isLiveApi && serverStats
      ? serverStats
      : {
          total_departments: departments.length,
          total_doctors: doctors.length,
          active_doctors: doctors.filter((d) => d.user.is_active).length,
          inactive_doctors: doctors.filter((d) => !d.user.is_active).length,
          total_patients: patients.length,
          total_appointments: appointments.length,
          todays_appointments: appointments.filter((a) => a.appointment_date === todayIso).length,
          pending_appointments: appointments.filter((a) => a.status === 'pending').length,
          completed_appointments: appointments.filter((a) => a.status === 'completed').length,
          cancelled_appointments: appointments.filter(
            (a) => a.status === 'cancelled' || a.status === 'rejected',
          ).length,
          failed_logins_total: failedLogins.length,
          department_stats: departments.map((dept) => {
            const deptDocs = doctors.filter((d) => d.department_id === dept.id);
            const activeCount = deptDocs.filter((d) => d.user.is_active).length;
            return {
              id: dept.id,
              name: dept.name,
              code: dept.code,
              head_name: dept.head_name,
              is_active: dept.is_active,
              total_doctors: deptDocs.length,
              active_doctors: activeCount,
              inactive_doctors: deptDocs.length - activeCount,
            };
          }),
        };

  return (
    <HospitalContext.Provider
      value={{
        departments,
        doctors,
        patients,
        schedules,
        appointments,
        prescriptions,
        medicalRecords,
        queueTokens,
        notifications,
        auditLogs,
        failedLogins,
        dataLoading,
        dataError,
        bookAppointment,
        rescheduleAppointment,
        cancelAppointment,
        acceptAppointment,
        rejectAppointment,
        completeAppointment,
        createPrescription,
        generateQrToken,
        verifyQrToken,
        updateQueueStatus,
        addScheduleBlock,
        verifyDoctor,
        toggleUserActive,
        addDepartment,
        updateDepartment,
        createDoctor,
        updateDoctor,
        adminStats: computedAdminStats,
        markNotificationRead,
        updatePatientProfile,
      }}
    >
      {children}
    </HospitalContext.Provider>
  );
}

export function useHospital() {
  const ctx = useContext(HospitalContext);
  if (!ctx) throw new Error('useHospital must be used inside HospitalProvider');
  return ctx;
}
