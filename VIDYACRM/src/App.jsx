import React, { Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import useBackendStatus from "./hooks/useBackendStatus";

import Login from "./pages/Auth/Login";
import NavigateBasedOnRole from "./routes/NavigateBasedOnRole";
import ProtectedRoute from "./routes/ProtectedRoute";
import NotificationRedirect from "./routes/NotificationRedirect";

import EmployeeLayout from "./layouts/EmployeeLayout";
import AdminLayout from "./layouts/AdminLayout";
import HRLayout from "./layouts/HRLayout";
import Maintenance from "./components/Maintenance/Maintenance";
import Loader from "./components/Loader/Loader";
import ErrorBoundary from "./components/UI/ErrorBoundary";
import VersionWatermark from "./components/UI/VersionWatermark";
import { Toaster } from "react-hot-toast";

import "./App.css";

// Lazy Loaded Components
const AllQuotations = React.lazy(() => import("./pages/Admin/AllQuotations"));
const AllInvoices = React.lazy(() => import("./pages/Invoices/AllInvoices"));
const InvoiceBuilderPage = React.lazy(() => import("./pages/Invoices/InvoiceBuilderPage"));
const FinanceDashboardPage = React.lazy(() => import("./pages/Finance/FinanceDashboardPage"));
const ExpensesPage = React.lazy(() => import("./pages/Finance/ExpensesPage"));
const CashAccountsPage = React.lazy(() => import("./pages/Finance/CashAccountsPage"));
const Dashboard = React.lazy(() => import("./components/Dashboard/Dashboard"));
const SeniorDashboard = React.lazy(
  () => import("./components/Dashboard/SeniorDashboard"),
);

const AdminEmployees = React.lazy(() => import("./pages/Admin/AdminEmployees"));;
const NoticeBoard = React.lazy(() => import("./pages/Admin/NoticeBoard"));
// const ClientLogin = React.lazy(() => import("./pages/Auth/ClientLogin"));
const AdminTasks = React.lazy(() => import("./pages/Admin/AdminTasks"));

const HRHoliday = React.lazy(() => import("./pages/HR/HRHoliday"));
const EmployeeTasks = React.lazy(
  () => import("./pages/Employee/EmployeeTasks"),
);

const EmployeeAttendance = React.lazy(
  () => import("./pages/Employee/EmployeeAttendance"),
);
const EmployeeLeaves = React.lazy(
  () => import("./pages/Employee/EmployeeLeaves"),
);

const Reports = React.lazy(() => import("./components/Reports/Reports"));
const Holiday = React.lazy(() => import("./components/Holidays/Holiday"));
const LeaveApproval = React.lazy(
  () => import("./components/LeaveApproval/LeaveApproval"),
);
const Attendance = React.lazy(
  () => import("./components/Attendance/Attendance"),
);
const Profile = React.lazy(() => import("./components/Profile/Profile"));
const TodoList = React.lazy(() => import("./components/TodoList/TodoList"));
const TaskList = React.lazy(() => import("./pages/Tasks/TaskList"));

const ViewLeads = React.lazy(() => import("./components/Leads/ViewLeads"));
const EditLead = React.lazy(() => import("./components/Leads/EditLead"));
const CreateLead = React.lazy(() => import("./components/Leads/CreateLead"));
const DetailLead = React.lazy(() => import("./components/Leads/DetailLead"));

const ViewClients = React.lazy(
  () => import("./components/Clients/ViewClients"),
);
const CreateClient = React.lazy(
  () => import("./components/Clients/CreateClient"),
);
const EditClient = React.lazy(() => import("./components/Clients/EditClient"));
const DetailClient = React.lazy(
  () => import("./components/Clients/DetailClient"),
);
const HROverride = React.lazy(() => import("./components/HR/HROverride"));
const Influencer = React.lazy(
  () => import("./components/InfluencerList/Influencer"),
);
const InfluencerView = React.lazy(
  () => import("./components/InfluencerList/InfluencerView"),
);
const UGCCreator = React.lazy(
  () => import("./components/UgcCreatorList/UGCCreator"),
);
const UGCView = React.lazy(() => import("./components/UgcCreatorList/UGCView"));
const Log = React.lazy(() => import("./components/LogsPage/Log"));
const AuditLogs = React.lazy(() => import("./components/AuditLogs/AuditLogs"));
const Settings = React.lazy(() => import("./pages/Settings/Settings"));
const EmployeeTickets = React.lazy(() => import("./pages/Tickets/EmployeeTickets"));
const HRTickets = React.lazy(() => import("./pages/Tickets/HRTickets"));
const PayrollManagement = React.lazy(() => import("./pages/Payroll/PayrollManagement"));
const MyPayslips = React.lazy(() => import("./pages/Payroll/MyPayslips"));
const WhatsAppChats = React.lazy(() => import("./pages/WhatsApp/WhatsAppChats"));
const FormsPage = React.lazy(() => import("./pages/Forms/FormsPage"));
const PublicFormPage = React.lazy(() => import("./pages/Forms/PublicFormPage"));

// Client Portal Lazy Loads
const ClientDashboard = React.lazy(() => import("./components/ClientPortal/ClientDashboard"));
const ClientPortalLayout = React.lazy(() => import("./layouts/ClientPortalLayout"));
const ClientProfile = React.lazy(() => import("./pages/ClientPortal/ClientProfile"));
const ClientAssets = React.lazy(() => import("./pages/ClientPortal/ClientAssets"));
const ClientDocuments = React.lazy(() => import("./pages/ClientPortal/ClientDocuments"));
const ClientInvoices = React.lazy(() => import("./pages/ClientPortal/ClientInvoices"));
const ClientCalendar = React.lazy(() => import("./pages/ClientPortal/ClientCalendar"));

export default function App() {
  const { isDown, loading } = useBackendStatus();
  if (loading) return null;

  if (isDown) {
    return (
      <Routes>
        <Route path="*" element={<Maintenance />} />
      </Routes>
    );
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<Loader />}>
        <Routes>
          {/* LOGIN */}
          <Route path="/login" element={<Login />} />

          {/* PUBLIC CLIENT FORMS */}
          <Route path="/f/:slug" element={<PublicFormPage />} />

          {/* ROOT */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <NavigateBasedOnRole />
              </ProtectedRoute>
            }
          />

          {/* NOTIFICATION REDIRECT ROUTES */}
          <Route
            path="/helpdesk"
            element={
              <ProtectedRoute>
                <NotificationRedirect target="helpdesk" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hr-helpdesk"
            element={
              <ProtectedRoute allowedRoles={["admin", "administrative", "hr"]}>
                <NotificationRedirect target="hr-helpdesk" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leaves"
            element={
              <ProtectedRoute>
                <NotificationRedirect target="leaves" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute>
                <NotificationRedirect target="reports" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tasks"
            element={
              <ProtectedRoute>
                <NotificationRedirect target="tasks" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <NotificationRedirect target="dashboard" />
              </ProtectedRoute>
            }
          />

          {/* ADMIN ROUTES */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={["admin", "administrative"]}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            {/* ADMIN ROUTES */}
            <Route index element={<Navigate to="attendance" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="task-list" element={<TaskList />} />
            <Route path="work-dashboard" element={<SeniorDashboard />} />
            <Route path="profile" element={<Profile />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="holidays" element={<Holiday />} />
            <Route path="employees" element={<AdminEmployees />} />
            <Route path="leaves" element={<EmployeeLeaves />} />
            <Route path="leave-approval" element={<LeaveApproval />} />
            <Route path="tasks" element={<AdminTasks />} />
            <Route path="reports" element={<Reports />} />
            <Route path="todo" element={<TodoList />} />
            <Route path="settings" element={<Settings />} />
            <Route path="notices" element={<NoticeBoard />} />
            <Route path="helpdesk" element={<EmployeeTickets />} />
            <Route path="hr-helpdesk" element={<HRTickets />} />
            <Route path="payroll" element={<PayrollManagement />} />

            <Route path="leads" element={<ViewLeads />} />
            <Route path="leads/:id" element={<DetailLead />} />
            <Route path="leads/create" element={<CreateLead />} />
            <Route path="leads/:id/edit" element={<EditLead />} />

            <Route path="influencers" element={<Influencer />} />
            <Route path="influencers/view" element={<InfluencerView />} />
            <Route path="ugc-creators" element={<UGCCreator />} />
            <Route path="ugc-creators/view" element={<UGCView />} />

            <Route path="clients" element={<ViewClients />} />
            <Route path="clients/:id" element={<DetailClient />} />
            <Route path="clients/create" element={<CreateClient />} />
            <Route path="clients/:id/edit" element={<EditClient />} />
            <Route path="clients/:id/portal" element={<ClientPortalLayout />}>
              <Route index element={<ClientDashboard />} />
              <Route path="calendar" element={<ClientCalendar />} />
              <Route path="profile" element={<ClientProfile />} />
              <Route path="assets" element={<ClientAssets />} />
              <Route path="documents" element={<ClientDocuments />} />
              <Route path="invoices" element={<ClientInvoices />} />
            </Route>
            <Route path="quotations" element={<AllQuotations />} />
            <Route path="invoices" element={<AllInvoices />} />
            <Route path="invoices/new" element={<InvoiceBuilderPage />} />
            <Route path="invoices/create-invoice" element={<InvoiceBuilderPage />} />
            <Route path="invoices/:id/edit" element={<InvoiceBuilderPage />} />
            <Route path="whatsapp-chats" element={<WhatsAppChats />} />
            <Route path="forms" element={<FormsPage />} />
            <Route path="finance" element={<FinanceDashboardPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="cash-accounts" element={<CashAccountsPage />} />
          </Route>

          {/* HR ROUTES */}
          <Route
            path="/hr"
            element={
              <ProtectedRoute allowedRoles={["hr"]}>
                <HRLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="task-list" element={<TaskList />} />
            <Route path="work-dashboard" element={<SeniorDashboard />} />
            <Route path="test" element={<Dashboard />} />
            <Route path="employees" element={<AdminEmployees />} />
            <Route path="attendance" element={<EmployeeAttendance />} />
            <Route path="mark-attendance" element={<Attendance />} />
            <Route path="profile" element={<Profile />} />
            <Route path="leaves" element={<EmployeeLeaves />} />
            <Route path="tasks" element={<EmployeeTasks />} />
            <Route path="all-tasks" element={<AdminTasks />} />
            <Route path="todo" element={<TodoList />} />
            <Route path="hr" element={<HROverride />} />
            <Route path="settings" element={<Settings />} />
            <Route path="helpdesk" element={<EmployeeTickets />} />
            <Route path="hr-helpdesk" element={<HRTickets />} />
            <Route path="payroll" element={<PayrollManagement />} />

            <Route path="hrLeaveApproval" element={<LeaveApproval />} />
            <Route path="hrReports" element={<Reports />} />
            <Route path="hrHoliday" element={<HRHoliday />} />

            <Route path="audit-logs" element={<AuditLogs />} />

            <Route path="influencers" element={<Influencer />} />
            <Route path="influencers/view" element={<InfluencerView />} />
            <Route path="ugc-creators" element={<UGCCreator />} />
            <Route path="ugc-creators/view" element={<UGCView />} />

            <Route path="leads" element={<ViewLeads />} />
            <Route path="leads/:id" element={<DetailLead />} />
            <Route path="leads/create" element={<CreateLead />} />
            <Route path="leads/:id/edit" element={<EditLead />} />

            <Route path="clients" element={<ViewClients />} />
            <Route path="clients/:id" element={<DetailClient />} />
            <Route path="clients/create" element={<CreateClient />} />
            <Route path="clients/:id/edit" element={<EditClient />} />
            <Route path="clients/:id/portal" element={<ClientPortalLayout />}>
              <Route index element={<ClientDashboard />} />
              <Route path="calendar" element={<ClientCalendar />} />
              <Route path="profile" element={<ClientProfile />} />
              <Route path="assets" element={<ClientAssets />} />
              <Route path="documents" element={<ClientDocuments />} />
              <Route path="invoices" element={<ClientInvoices />} />
            </Route>
            <Route path="quotations" element={<AllQuotations />} />
            <Route path="invoices" element={<AllInvoices />} />
            <Route path="invoices/new" element={<InvoiceBuilderPage />} />
            <Route path="invoices/create-invoice" element={<InvoiceBuilderPage />} />
            <Route path="invoices/:id/edit" element={<InvoiceBuilderPage />} />
            <Route path="notices" element={<NoticeBoard />} />
            <Route path="whatsapp-chats" element={<WhatsAppChats />} />
            <Route path="forms" element={<FormsPage />} />
            <Route path="finance" element={<FinanceDashboardPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="cash-accounts" element={<CashAccountsPage />} />
          </Route>

          {/* EMPLOYEE ROUTES */}
          <Route
            path="/employee"
            element={
              <ProtectedRoute allowedRoles={["employee", "intern"]}>
                <EmployeeLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="task-list" element={<TaskList />} />
            <Route path="test" element={<Dashboard />} />
            <Route path="holidays" element={<Holiday />} />
            <Route path="attendance" element={<EmployeeAttendance />} />
            <Route path="profile" element={<Profile />} />
            <Route path="leaves" element={<EmployeeLeaves />} />
            <Route path="todo" element={<TodoList />} />
            <Route path="tasks" element={<EmployeeTasks />} />
            <Route path="helpdesk" element={<EmployeeTickets />} />
            <Route path="payslips" element={<MyPayslips />} />

            <Route path="influencers" element={<Influencer />} />
            <Route path="influencers/view" element={<InfluencerView />} />
            <Route path="ugc-creators" element={<UGCCreator />} />
            <Route path="ugc-creators/view" element={<UGCView />} />

            <Route path="leads" element={<ViewLeads />} />
            <Route path="leads/:id" element={<DetailLead />} />
            <Route path="leads/create" element={<CreateLead />} />
            <Route path="leads/:id/edit" element={<EditLead />} />

            <Route path="clients" element={<ViewClients />} />
            <Route path="clients/:id" element={<DetailClient />} />
            <Route path="clients/create" element={<CreateClient />} />
            <Route path="clients/:id/edit" element={<EditClient />} />
            <Route path="clients/:id/portal" element={<ClientPortalLayout />}>
              <Route index element={<ClientDashboard />} />
              <Route path="calendar" element={<ClientCalendar />} />
              <Route path="profile" element={<ClientProfile />} />
              <Route path="assets" element={<ClientAssets />} />
              <Route path="documents" element={<ClientDocuments />} />
              <Route path="invoices" element={<ClientInvoices />} />
            </Route>

            <Route path="all-tasks" element={<AdminTasks />} />
            <Route path="reports" element={<Reports />} />
          </Route>

          {/* FALLBACK */}
          <Route path="*" element={<Navigate to="/404" replace />} />
          <Route path="/maintenance" element={<Maintenance />} />
        </Routes>
      </Suspense>
      <VersionWatermark />
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
    </ErrorBoundary>
  );
}
