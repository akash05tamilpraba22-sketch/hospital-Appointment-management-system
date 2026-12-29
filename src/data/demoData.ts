import type {
  Appointment,
  AuditLog,
  Department,
  Doctor,
  DoctorSchedule,
  FailedLoginAttempt,
  MedicalRecord,
  NotificationItem,
  Patient,
  Prescription,
  QueueToken,
} from '../types/models';


const nowIso = new Date().toISOString();
const todayStr = new Date().toISOString().slice(0, 10);
const addDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

// Clearly labelled synthetic demonstration data (used strictly in offline Local Preview mode
// when the standalone FastAPI + PostgreSQL backend is unreachable).
export const DEMO_DEPARTMENTS: Department[] = [
  { id: 'dept-car', name: 'Cardiology', code: 'CAR', description: 'Non-invasive diagnostics, heart rhythm evaluation, hypertension, and preventive vascular care.', floor_location: 'Chennai — Anna Nagar, Floor 3', head_name: 'Dr. Sarah Adams', is_active: true },
  { id: 'dept-neu', name: 'Neurology', code: 'NEU', description: 'Evaluation and management of migraine, epilepsy, movement disorders, and peripheral neuropathy.', floor_location: 'Chennai — Anna Nagar, Floor 2', head_name: 'Dr. Andrew Finch', is_active: true },
  { id: 'dept-ort', name: 'Orthopedics', code: 'ORT', description: 'Joint preservation, fracture care, sports injury rehabilitation, and spinal consultation.', floor_location: 'Madurai — KK Nagar, Floor 2', head_name: 'Dr. Karthikeyan Sundaram', is_active: true },
  { id: 'dept-ped', name: 'Pediatrics', code: 'PED', description: 'Well-child visits, immunizations, developmental screenings, and acute care from infancy to age 18.', floor_location: 'Coimbatore — RS Puram, Floor 1', head_name: 'Dr. Priya Sharma', is_active: true },
  { id: 'dept-der', name: 'Dermatology', code: 'DER', description: 'Medical skin exams, chronic inflammatory conditions, and early melanoma screening.', floor_location: 'Coimbatore — RS Puram, Floor 3', head_name: 'Dr. Kavitha Ramanathan', is_active: true },
  { id: 'dept-gen', name: 'General Medicine', code: 'GEN', description: 'Comprehensive adult primary care, metabolic health, diabetes care, and specialist referrals.', floor_location: 'Chennai — Anna Nagar, Floor 1', head_name: 'Dr. Senthil Nathan', is_active: true },
  { id: 'dept-gyn', name: 'Gynecology', code: 'GYN', description: "Women's health, prenatal care, hormonal wellness, and preventive screenings.", floor_location: 'Chennai — Anna Nagar, Floor 4', head_name: null, is_active: true },
  { id: 'dept-ent', name: 'ENT', code: 'ENT', description: 'Ear, nose, throat, sinus care, and audiology consultation.', floor_location: 'Madurai — KK Nagar, Floor 1', head_name: null, is_active: true },
  { id: 'dept-oph', name: 'Ophthalmology', code: 'OPH', description: 'Vision testing, cataract evaluation, glaucoma care, and retinal screening.', floor_location: 'Coimbatore — RS Puram, Floor 2', head_name: null, is_active: true },
  { id: 'dept-den', name: 'Dentistry', code: 'DEN', description: 'Restorative dental care, orthodontics, root canal treatment, and oral hygiene.', floor_location: 'Chennai — Anna Nagar, Ground Wing', head_name: null, is_active: true },
  { id: 'dept-uro', name: 'Urology', code: 'URO', description: 'Kidney health, urinary tract diagnostics, and minimally invasive care.', floor_location: 'Madurai — KK Nagar, Floor 3', head_name: null, is_active: true },
  { id: 'dept-emg', name: 'Emergency Medicine', code: 'EMG', description: '24/7 acute stabilization, trauma triage, and urgent care services.', floor_location: 'Chennai — Anna Nagar, Ground Emergency', head_name: null, is_active: true },
];

export const DEMO_DOCTORS: Doctor[] = [
  {
    id: 'doc-1',
    doctor_code: 'DOC-TN1001',
    user_id: 'u-doc-1',
    department_id: 'dept-car',
    license_number: 'TNMC-CAR-4021',
    specialization: 'Interventional Cardiology',
    qualification: 'MD, DM (Cardiology)',
    experience_years: 14,
    consultation_fee: 650,
    bio: 'Leads preventive cardiology and arrhythmia follow-up clinics at the Chennai branch. Supports bilingual English and Tamil consultation notes.',
    is_verified: true,
    accepts_video: true,
    user: { id: 'u-doc-1', email: 'sarah.adams@medicaresecure.demo', full_name: 'Dr. Sarah Adams', phone: '+91 44 2628 4101', role: 'doctor', is_active: true, is_email_verified: true, mfa_enabled: true, created_at: nowIso },
    department: DEMO_DEPARTMENTS[0],
  },
  {
    id: 'doc-2',
    doctor_code: 'DOC-TN1002',
    user_id: 'u-doc-2',
    department_id: 'dept-neu',
    license_number: 'TNMC-NEU-3188',
    specialization: 'Clinical Neurology',
    qualification: 'MD, DM (Neurology)',
    experience_years: 17,
    consultation_fee: 750,
    bio: 'Specializes in chronic headache medicine, sleep-related neurological symptoms, and long-term neuromuscular management in Chennai.',
    is_verified: true,
    accepts_video: true,
    user: { id: 'u-doc-2', email: 'andrew.finch@medicaresecure.demo', full_name: 'Dr. Andrew Finch', phone: '+91 44 2628 4102', role: 'doctor', is_active: true, is_email_verified: true, mfa_enabled: true, created_at: nowIso },
    department: DEMO_DEPARTMENTS[1],
  },
  {
    id: 'doc-3',
    doctor_code: 'DOC-TN1003',
    user_id: 'u-doc-3',
    department_id: 'dept-ped',
    license_number: 'TNMC-PED-5512',
    specialization: 'Developmental Pediatrics',
    qualification: 'MD (Pediatrics), FIAP',
    experience_years: 11,
    consultation_fee: 500,
    bio: 'Provides family-centered pediatric care in Coimbatore covering early milestones, asthma care, and preventive immunization schedules.',
    is_verified: true,
    accepts_video: true,
    user: { id: 'u-doc-3', email: 'priya.sharma@medicaresecure.demo', full_name: 'Dr. Priya Sharma', phone: '+91 422 254 1103', role: 'doctor', is_active: true, is_email_verified: true, mfa_enabled: false, created_at: nowIso },
    department: DEMO_DEPARTMENTS[3],
  },
  {
    id: 'doc-4',
    doctor_code: 'DOC-TN1004',
    user_id: 'u-doc-4',
    department_id: 'dept-ort',
    license_number: 'TNMC-ORT-2904',
    specialization: 'Sports Orthopedics',
    qualification: 'MS (Ortho), DNB',
    experience_years: 13,
    consultation_fee: 600,
    bio: 'Madurai branch specialist treating knee/ligament injuries, fracture recovery, and joint pain using conservative-first protocols.',
    is_verified: true,
    accepts_video: false,
    user: { id: 'u-doc-4', email: 'karthikeyan.s@medicaresecure.demo', full_name: 'Dr. Karthikeyan Sundaram', phone: '+91 452 258 3104', role: 'doctor', is_active: true, is_email_verified: true, mfa_enabled: true, created_at: nowIso },
    department: DEMO_DEPARTMENTS[2],
  },
  {
    id: 'doc-5',
    doctor_code: 'DOC-TN1005',
    user_id: 'u-doc-5',
    department_id: 'dept-der',
    license_number: 'TNMC-DER-6120',
    specialization: 'Medical Dermatology',
    qualification: 'MD (DVL)',
    experience_years: 9,
    consultation_fee: 550,
    bio: 'Focuses on eczema, psoriasis, and clinical skin screenings at the Coimbatore center.',
    is_verified: false,
    accepts_video: true,
    user: { id: 'u-doc-5', email: 'kavitha.r@medicaresecure.demo', full_name: 'Dr. Kavitha Ramanathan', phone: '+91 422 254 1105', role: 'doctor', is_active: true, is_email_verified: true, mfa_enabled: false, created_at: nowIso },
    department: DEMO_DEPARTMENTS[4],
  },
  {
    id: 'doc-6',
    doctor_code: 'DOC-TN1006',
    user_id: 'u-doc-6',
    department_id: 'dept-gen',
    license_number: 'TNMC-GEN-1749',
    specialization: 'Preventive General Medicine',
    qualification: 'MD (General Medicine)',
    experience_years: 16,
    consultation_fee: 450,
    bio: 'Coordinates longitudinal adult care, diabetes and blood pressure follow-ups, and multi-specialty treatment reviews in Chennai.',
    is_verified: true,
    accepts_video: true,
    user: { id: 'u-doc-6', email: 'senthil.n@medicaresecure.demo', full_name: 'Dr. Senthil Nathan', phone: '+91 44 2628 4106', role: 'doctor', is_active: true, is_email_verified: true, mfa_enabled: true, created_at: nowIso },
    department: DEMO_DEPARTMENTS[5],
  },
];

export const DEMO_PATIENTS: Patient[] = [
  {
    id: 'pat-1',
    user_id: 'u-pat-1',
    medical_record_number: 'PAT-TN1001',
    age: 28,
    date_of_birth: '1998-05-14',
    blood_group: 'O+',
    gender: 'Female',
    reason_for_visit: 'Preventive cardiology consultation & BP review',
    address: '24 Second Avenue, Anna Nagar East, Chennai, Tamil Nadu 600102',
    emergency_contact_name: 'Rajendran K.',
    emergency_contact_phone: '+91 98401 55210',
    allergies: 'Penicillin (mild rash)',
    user: { id: 'u-pat-1', email: 'patient@medicaresecure.demo', full_name: 'Anitha Rajendran', phone: '+91 98401 55211', role: 'patient', is_active: true, is_email_verified: true, mfa_enabled: false, created_at: nowIso },
  },
  {
    id: 'pat-2',
    user_id: 'u-pat-2',
    medical_record_number: 'PAT-TN1002',
    age: 35,
    date_of_birth: '1991-11-02',
    blood_group: 'B+',
    gender: 'Male',
    reason_for_visit: 'Echocardiogram result discussion',
    address: '112 Avinashi Road, Peelamedu, Coimbatore, Tamil Nadu 641004',
    allergies: 'No known drug allergies',
    user: { id: 'u-pat-2', email: 'aravind.k@medicaresecure.demo', full_name: 'Aravind Krishnan', phone: '+91 98422 44108', role: 'patient', is_active: true, is_email_verified: true, mfa_enabled: true, created_at: nowIso },
  },
];

export const DEMO_SCHEDULES: DoctorSchedule[] = [
  { id: 'sch-1', doctor_id: 'doc-1', day_of_week: 0, start_time: '09:00', end_time: '13:00', slot_duration_minutes: 30, max_patients: 8, is_available: true },
  { id: 'sch-2', doctor_id: 'doc-1', day_of_week: 2, start_time: '10:00', end_time: '15:00', slot_duration_minutes: 30, max_patients: 10, is_available: true },
  { id: 'sch-3', doctor_id: 'doc-1', day_of_week: 4, start_time: '09:00', end_time: '12:30', slot_duration_minutes: 30, max_patients: 7, is_available: true },
  { id: 'sch-4', doctor_id: 'doc-2', day_of_week: 1, start_time: '09:00', end_time: '13:00', slot_duration_minutes: 30, max_patients: 8, is_available: true },
  { id: 'sch-5', doctor_id: 'doc-3', day_of_week: 0, start_time: '08:30', end_time: '12:30', slot_duration_minutes: 30, max_patients: 8, is_available: true },
];

export const DEMO_APPOINTMENTS: Appointment[] = [
  { id: 'apt-1', reference_code: 'APT-DEMO1001', patient_id: 'pat-1', doctor_id: 'doc-1', department_id: 'dept-car', appointment_date: todayStr, appointment_time: '10:00', consultation_type: 'video', status: 'confirmed', reason: 'Routine preventive cardiology consultation and blood pressure review.', created_at: nowIso, qr_token: 'PREVIEW-OPAQUE-9F4A2C7E1B8D6035-CAR1001', qr_used: false },
  { id: 'apt-2', reference_code: 'APT-DEMO1002', patient_id: 'pat-1', doctor_id: 'doc-2', department_id: 'dept-neu', appointment_date: addDays(4), appointment_time: '14:30', consultation_type: 'in_person', status: 'pending', reason: 'Follow-up on recurring tension headaches over the past six weeks.', created_at: nowIso },
  { id: 'apt-3', reference_code: 'APT-DEMO0984', patient_id: 'pat-1', doctor_id: 'doc-6', department_id: 'dept-gen', appointment_date: addDays(-12), appointment_time: '09:30', consultation_type: 'in_person', status: 'completed', reason: 'Annual metabolic panel and preventive health review.', consultation_notes: 'Blood pressure 118/76 mmHg. Resting heart rate 68 bpm. Lipid panel within normal reference ranges. Continue daily walking routine.', follow_up_date: addDays(180), created_at: nowIso },
  { id: 'apt-4', reference_code: 'APT-DEMO1005', patient_id: 'pat-2', doctor_id: 'doc-1', department_id: 'dept-car', appointment_date: todayStr, appointment_time: '11:00', consultation_type: 'in_person', status: 'confirmed', reason: 'Echocardiogram result discussion (synthetic record).', created_at: nowIso, qr_token: 'PREVIEW-OPAQUE-3C81D7A90E2F5412-CAR1005', qr_used: false },
];

export const DEMO_PRESCRIPTIONS: Prescription[] = [
  {
    id: 'rx-1',
    appointment_id: 'apt-3',
    patient_id: 'pat-1',
    doctor_id: 'doc-6',
    diagnosis: 'Mild Vitamin D insufficiency (synthetic demo)',
    medications_json: [
      { name: 'Cholecalciferol (Vitamin D3)', dosage: '2000 IU', frequency: 'Once daily with meal', duration: '90 days' },
      { name: 'Omega-3 Fatty Acids', dosage: '1000 mg', frequency: 'Once daily', duration: '90 days' },
    ],
    instructions: 'Repeat serum 25-OH Vitamin D test in 3 months. Stay hydrated and maintain balanced diet.',
    follow_up_notes: 'Schedule preventive review after lab results return.',
    valid_until: addDays(78),
    created_at: nowIso,
  },
];

export const DEMO_MEDICAL_RECORDS: MedicalRecord[] = [
  { id: 'rec-1', patient_id: 'pat-1', doctor_id: 'doc-6', appointment_id: 'apt-3', record_type: 'Lab Panel', title: 'Comprehensive Metabolic & Lipid Panel', summary: 'Fasting glucose 89 mg/dL, HbA1c 5.2%, LDL 98 mg/dL, HDL 62 mg/dL. Synthetic demonstration record.', diagnosis: 'Within normal adult reference range', file_original_name: 'metabolic_panel_demo.pdf', file_content_type: 'application/pdf', created_at: nowIso },
  { id: 'rec-2', patient_id: 'pat-1', doctor_id: 'doc-1', record_type: 'Diagnostic Report', title: 'Baseline 12-Lead Electrocardiogram', summary: 'Normal sinus rhythm at 68 bpm. No ST-T wave abnormalities observed. Synthetic demonstration record.', diagnosis: 'Normal sinus rhythm', created_at: nowIso },
];

export const DEMO_QUEUE_TOKENS: QueueToken[] = [
  { id: 'qt-1', appointment_id: 'apt-1', department_id: 'dept-car', doctor_id: 'doc-1', queue_date: todayStr, token_code: 'CAR-001', token_number: 1, status: 'in_consultation', called_at: nowIso },
  { id: 'qt-2', appointment_id: 'apt-4', department_id: 'dept-car', doctor_id: 'doc-1', queue_date: todayStr, token_code: 'CAR-002', token_number: 2, status: 'waiting', called_at: null },
];

export const DEMO_NOTIFICATIONS: NotificationItem[] = [
  { id: 'note-1', title: 'Appointment Confirmed', message: 'Your video consultation APT-DEMO1001 with Dr. Sarah Adams is confirmed. Your QR check-in pass is ready.', category: 'appointment', delivery_channel: 'in_app', is_read: false, created_at: nowIso },
  { id: 'note-2', title: 'Prescription Available', message: 'Dr. Senthil Nathan published a digital prescription following appointment APT-DEMO0984.', category: 'prescription', delivery_channel: 'in_app', is_read: true, created_at: nowIso },
];

export const DEMO_AUDIT_LOGS: AuditLog[] = [
  { id: 'aud-1', actor_user_id: 'u-pat-1', actor_role: 'patient', action: 'auth.login_success', resource_type: 'user', resource_id: 'u-pat-1', ip_address: '127.0.0.1', status: 'success', created_at: nowIso },
  { id: 'aud-2', actor_user_id: 'u-doc-1', actor_role: 'doctor', action: 'appointment.accepted', resource_type: 'appointment', resource_id: 'apt-1', ip_address: '127.0.0.1', status: 'success', created_at: nowIso },
  { id: 'aud-3', actor_user_id: 'u-pat-2', actor_role: 'patient', action: 'qr_checkin.duplicate_attempt', resource_type: 'qr_checkin', resource_id: 'qr-90', ip_address: '10.0.0.14', status: 'blocked', created_at: nowIso },
  { id: 'aud-4', actor_user_id: 'u-admin-1', actor_role: 'admin', action: 'admin.doctor_verified', resource_type: 'doctor', resource_id: 'doc-3', ip_address: '127.0.0.1', status: 'success', created_at: nowIso },
];

export const DEMO_FAILED_LOGINS: FailedLoginAttempt[] = [
  { id: 'fl-1', email: 'unknown.user@example.com', ip_address: '198.51.100.12', failure_reason: 'invalid_credentials', created_at: nowIso },
  { id: 'fl-2', email: 'patient@medicaresecure.demo', ip_address: '203.0.113.44', failure_reason: 'lockout_triggered', created_at: nowIso },
];
