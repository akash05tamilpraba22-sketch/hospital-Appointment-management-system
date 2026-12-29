import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  ClipboardList,
  Clock,
  FileText,
  LayoutDashboard,
  QrCode,
  ShieldAlert,
  Stethoscope,
  User,
  Users,
  Video,
} from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { HospitalProvider } from './context/HospitalContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { DashboardLayout, type NavItem } from './layouts/DashboardLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { DepartmentsPage } from './pages/public/DepartmentsPage';
import { DoctorDetailPage } from './pages/public/DoctorDetailPage';
import { DoctorsPage } from './pages/public/DoctorsPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { HomePage } from './pages/public/HomePage';
import { LoginRoleSelectPage, RoleLoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';

import {
  PatientAppointmentsPage,
  PatientBookPage,
  PatientNotificationsPage,
  PatientOverviewPage,
  PatientProfilePage,
  PatientQRPassPage,
  PatientQueuePage,
  PatientRecordsPage,
} from './pages/patient/PatientPages';

import {
  DoctorAppointmentsPage,
  DoctorOverviewPage,
  DoctorPrescriptionsPage,
  DoctorProfilePage,
  DoctorQueuePage,
  DoctorSchedulePage,
} from './pages/doctor/DoctorPages';

import {
  AdminAppointmentsPage,
  AdminDepartmentsPage,
  AdminDoctorsPage,
  AdminOverviewPage,
  AdminPatientsPage,
  AdminQRScannerPage,
  AdminSecurityPage,
} from './pages/admin/AdminPages';

import { VideoConsultationPage } from './pages/shared/VideoConsultationPage';

function AppRoutes() {
  const { t } = useLanguage();

  const localizedPatientNav: NavItem[] = [
    { to: '/patient', label: t('navOverview'), icon: LayoutDashboard, end: true },
    { to: '/patient/book', label: t('navBook'), icon: CalendarPlus },
    { to: '/patient/appointments', label: t('navAppointments'), icon: Calendar },
    { to: '/patient/qr', label: t('navQrPass'), icon: QrCode },
    { to: '/patient/records', label: t('navRecords'), icon: FileText },
    { to: '/patient/queue', label: t('navQueue'), icon: Clock },
    { to: '/patient/video/apt-1', label: t('navVideo'), icon: Video },
    { to: '/patient/notifications', label: t('navNotifications'), icon: Bell },
    { to: '/patient/profile', label: t('navProfile'), icon: User },
  ];

  const localizedDoctorNav: NavItem[] = [
    { to: '/doctor', label: t('navOverview'), icon: LayoutDashboard, end: true },
    { to: '/doctor/appointments', label: t('navAppointments'), icon: Calendar },
    { to: '/doctor/prescriptions', label: t('navPrescriptions'), icon: ClipboardList },
    { to: '/doctor/schedule', label: t('navSchedule'), icon: Clock },
    { to: '/doctor/queue', label: t('navQueue'), icon: Users },
    { to: '/doctor/video/apt-1', label: t('navVideo'), icon: Video },
    { to: '/doctor/profile', label: t('navProfile'), icon: User },
  ];

  const localizedAdminNav: NavItem[] = [
    { to: '/admin', label: t('navOverview'), icon: LayoutDashboard, end: true },
    { to: '/admin/departments', label: t('navDepartmentsAdmin'), icon: Building2 },
    { to: '/admin/doctors', label: t('navDoctorsAdmin'), icon: Stethoscope },
    { to: '/admin/patients', label: t('navPatientsAdmin'), icon: Users },
    { to: '/admin/appointments', label: t('navAppointmentsAdmin'), icon: Calendar },
    { to: '/admin/qr-scanner', label: t('navQrValidator'), icon: QrCode },
    { to: '/admin/security', label: t('navSecurity'), icon: ShieldAlert },
  ];

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Website */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/departments" element={<DepartmentsPage />} />
          <Route path="/doctors" element={<DoctorsPage />} />
          <Route path="/doctors/:id" element={<DoctorDetailPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginRoleSelectPage />} />
          <Route path="/login/patient" element={<RoleLoginPage role="patient" />} />
          <Route path="/login/doctor" element={<RoleLoginPage role="doctor" />} />
          <Route path="/login/admin" element={<RoleLoginPage role="admin" />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Patient Portal */}
        <Route
          path="/patient"
          element={
            <ProtectedRoute allowedRole="patient">
              <DashboardLayout portalTitle={t('patientPortal')} items={localizedPatientNav} />
            </ProtectedRoute>
          }
        >
          <Route index element={<PatientOverviewPage />} />
          <Route path="book" element={<PatientBookPage />} />
          <Route path="appointments" element={<PatientAppointmentsPage />} />
          <Route path="qr" element={<PatientQRPassPage />} />
          <Route path="records" element={<PatientRecordsPage />} />
          <Route path="queue" element={<PatientQueuePage />} />
          <Route path="video/:appointmentId" element={<VideoConsultationPage />} />
          <Route path="notifications" element={<PatientNotificationsPage />} />
          <Route path="profile" element={<PatientProfilePage />} />
        </Route>

        {/* Doctor Portal */}
        <Route
          path="/doctor"
          element={
            <ProtectedRoute allowedRole="doctor">
              <DashboardLayout portalTitle={t('doctorPortal')} items={localizedDoctorNav} />
            </ProtectedRoute>
          }
        >
          <Route index element={<DoctorOverviewPage />} />
          <Route path="appointments" element={<DoctorAppointmentsPage />} />
          <Route path="prescriptions" element={<DoctorPrescriptionsPage />} />
          <Route path="schedule" element={<DoctorSchedulePage />} />
          <Route path="queue" element={<DoctorQueuePage />} />
          <Route path="video/:appointmentId" element={<VideoConsultationPage />} />
          <Route path="profile" element={<DoctorProfilePage />} />
        </Route>

        {/* Administrator Portal */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="admin">
              <DashboardLayout portalTitle={t('adminPortal')} items={localizedAdminNav} />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminOverviewPage />} />
          <Route path="departments" element={<AdminDepartmentsPage />} />
          <Route path="doctors" element={<AdminDoctorsPage />} />
          <Route path="patients" element={<AdminPatientsPage />} />
          <Route path="appointments" element={<AdminAppointmentsPage />} />
          <Route path="qr-scanner" element={<AdminQRScannerPage />} />
          <Route path="security" element={<AdminSecurityPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <HospitalProvider>
          <AppRoutes />
        </HospitalProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
