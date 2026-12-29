export type UserRole = 'patient' | 'doctor' | 'admin';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type QueueStatus =
  | 'waiting'
  | 'called'
  | 'in_consultation'
  | 'completed'
  | 'skipped';

export type ConsultationType = 'in_person' | 'video';

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
  is_active: boolean;
  is_email_verified: boolean;
  mfa_enabled: boolean;
  created_at: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  floor_location?: string | null;
  head_name?: string | null;
  doctor_count?: number;
  is_active: boolean;
}

export interface Doctor {
  id: string;
  doctor_code?: string;
  user_id: string;
  department_id: string;
  license_number: string;
  specialization: string;
  qualification: string;
  experience_years: number;
  consultation_fee: number;
  bio?: string | null;
  is_verified: boolean;
  accepts_video: boolean;
  avatar_url?: string;
  user: User;
  department: Department;
}

export interface DoctorSchedule {
  id: string;
  doctor_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  max_patients: number;
  is_available: boolean;
}

export interface Patient {
  id: string;
  user_id: string;
  medical_record_number: string;
  age?: number | null;
  date_of_birth?: string | null;
  blood_group?: string | null;
  gender?: string | null;
  reason_for_visit?: string | null;
  address?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  allergies?: string | null;
  user: User;
}

export interface Appointment {
  id: string;
  reference_code: string;
  patient_id: string;
  doctor_id: string;
  department_id: string;
  appointment_date: string;
  appointment_time: string;
  consultation_type: ConsultationType;
  status: AppointmentStatus;
  reason?: string | null;
  consultation_notes?: string | null;
  follow_up_date?: string | null;
  cancellation_reason?: string | null;
  created_at: string;
  qr_token?: string;
  qr_used?: boolean;
}

export interface MedicationItem {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export interface Prescription {
  id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  diagnosis: string;
  medications_json: MedicationItem[];
  instructions?: string | null;
  follow_up_notes?: string | null;
  valid_until?: string | null;
  created_at: string;
}

export interface MedicalRecord {
  id: string;
  patient_id: string;
  doctor_id?: string | null;
  appointment_id?: string | null;
  record_type: string;
  title: string;
  summary: string;
  diagnosis?: string | null;
  file_original_name?: string | null;
  file_content_type?: string | null;
  created_at: string;
}

export interface QueueToken {
  id: string;
  appointment_id: string;
  department_id: string;
  doctor_id: string;
  queue_date: string;
  token_code: string;
  token_number: number;
  status: QueueStatus;
  called_at?: string | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  delivery_channel: 'in_app' | 'email_sent' | string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_user_id?: string | null;
  actor_role?: string | null;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  ip_address?: string | null;
  status: string;
  metadata_json?: Record<string, unknown> | null;
  created_at: string;
}

export interface FailedLoginAttempt {
  id: string;
  email: string;
  ip_address: string;
  failure_reason: string;
  created_at: string;
}

export interface DepartmentStat {
  id: string;
  name: string;
  code: string;
  head_name?: string | null;
  is_active: boolean;
  total_doctors: number;
  active_doctors: number;
  inactive_doctors: number;
}

export interface AdminStats {
  total_departments: number;
  total_doctors: number;
  active_doctors: number;
  inactive_doctors: number;
  total_patients: number;
  total_appointments: number;
  todays_appointments: number;
  pending_appointments: number;
  completed_appointments: number;
  cancelled_appointments: number;
  failed_logins_total: number;
  department_stats: DepartmentStat[];
}
