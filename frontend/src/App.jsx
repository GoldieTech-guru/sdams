import { Route, Routes } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import PublicLayout from './layouts/PublicLayout';
import GuestRoute from './routes/GuestRoute';
import RequireAuth from './routes/RequireAuth';
import HomePage from './pages/public/HomePage';
import SecurityPage from './pages/public/SecurityPage';
import HelpPage from './pages/public/HelpPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';
import AccountPage from './pages/AccountPage';
import DashboardPage from './pages/app/DashboardPage';
import AppointmentsPage from './pages/app/AppointmentsPage';
import BookAppointmentPage from './pages/app/BookAppointmentPage';
import AppointmentDetailPage from './pages/app/AppointmentDetailPage';
import DocumentsPage from './pages/app/DocumentsPage';
import DocumentDetailPage from './pages/app/DocumentDetailPage';
import NotificationsPage from './pages/app/NotificationsPage';
import QueuePage from './pages/review/QueuePage';
import ReviewDocumentPage from './pages/review/ReviewDocumentPage';
import StaffAppointmentsPage from './pages/review/StaffAppointmentsPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import UsersPage from './pages/admin/UsersPage';
import TypesPage from './pages/admin/TypesPage';
import SlotsPage from './pages/admin/SlotsPage';
import AuditLogPage from './pages/admin/AuditLogPage';
import ReportsPage from './pages/admin/ReportsPage';

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="security" element={<SecurityPage />} />
        <Route path="help" element={<HelpPage />} />
        <Route element={<GuestRoute />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="staff" element={<LoginPage staff />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route element={<RequireAuth roles={['APPLICANT']} />}>
        <Route path="app" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="appointments" element={<AppointmentsPage />} />
          <Route path="appointments/new" element={<BookAppointmentPage />} />
          <Route path="appointments/:id" element={<AppointmentDetailPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="documents/:id" element={<DocumentDetailPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="account" element={<AccountPage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth roles={['VERIFICATION_OFFICER', 'ADMIN']} />}>
        <Route path="review" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="queue" element={<QueuePage />} />
          <Route path="documents/:id" element={<ReviewDocumentPage />} />
          <Route path="appointments" element={<StaffAppointmentsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="account" element={<AccountPage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth roles={['ADMIN']} />}>
        <Route path="admin" element={<AppLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="types" element={<TypesPage />} />
          <Route path="slots" element={<SlotsPage />} />
          <Route path="audit" element={<AuditLogPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="account" element={<AccountPage />} />
        </Route>
      </Route>
    </Routes>
  );
}