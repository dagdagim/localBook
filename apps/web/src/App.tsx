import React from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import type { UserRole } from '@localbook/shared';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { I18nProvider } from './contexts/I18nContext';
import { ToastProvider } from './contexts/ToastContext';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { Button } from './components/ui/Button';
import { Skeleton } from './components/ui/Feedback';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import {
  ForgotPasswordPage,
  OnboardingPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from './pages/auth/SecondaryAuthPages';
import { HomePage } from './pages/public/HomePage';
import { ExplorePage } from './pages/public/ExplorePage';
import { BusinessDetailPage } from './pages/public/BusinessDetailPage';
import { PricingPage } from './pages/public/PricingPage';
import { AskAiPage } from './pages/public/AskAiPage';
import { ContactPage } from './pages/public/ContactPage';
import { PrivacyPage, TermsPage } from './pages/public/LegalPages';
import { CustomerBookingsPage } from './pages/customer/CustomerBookingsPage';
import { CustomerFavoritesPage } from './pages/customer/CustomerFavoritesPage';
import { CustomerNotificationsPage } from './pages/customer/CustomerNotificationsPage';
import { CustomerProfilePage } from './pages/customer/CustomerProfilePage';
import { OwnerLayout } from './pages/owner/OwnerLayout';
import { OwnerOverviewPage } from './pages/owner/OwnerOverviewPage';
import { OwnerListingsPage } from './pages/owner/OwnerListingsPage';
import { OwnerServicesPage } from './pages/owner/OwnerServicesPage';
import { OwnerAvailabilityPage } from './pages/owner/OwnerAvailabilityPage';
import { OwnerBookingsPage } from './pages/owner/OwnerBookingsPage';
import { OwnerTransactionsPage } from './pages/owner/OwnerTransactionsPage';
import { OwnerSubscriptionPage } from './pages/owner/OwnerSubscriptionPage';
import { OwnerReviewsPage } from './pages/owner/OwnerReviewsPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminBusinessesPage } from './pages/admin/AdminBusinessesPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import {
  AdminAuditLogsPage,
  AdminBookingsPage,
  AdminFinancePage,
  AdminReportsPage,
  AdminReviewsPage,
  AdminSettingsPage,
} from './pages/admin/AdminOperationsPages';

function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-8">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">404</p>
      <h1 className="mt-2 font-editorial text-4xl font-normal text-ink-primary">Page not found</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        The venue or workspace page you requested could not be found.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/">
          <Button variant="primary">Back to Home</Button>
        </Link>
        <Link to="/explore">
          <Button variant="outline">Explore Venues</Button>
        </Link>
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/businesses/:slug" element={<BusinessDetailPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/ask" element={<AskAiPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        <Route
          path="/onboarding"
          element={
            <ProtectedRoute>
              <OnboardingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account/bookings"
          element={
            <ProtectedRoute>
              <CustomerBookingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account/favorites"
          element={
            <ProtectedRoute>
              <CustomerFavoritesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account/notifications"
          element={
            <ProtectedRoute>
              <CustomerNotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account/profile"
          element={
            <ProtectedRoute>
              <CustomerProfilePage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Business Owner Portal */}
      <Route
        path="/owner"
        element={
          <ProtectedRoute allowedRoles={['BUSINESS_OWNER', 'ADMIN']}>
            <OwnerLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OwnerOverviewPage />} />
        <Route path="listings" element={<OwnerListingsPage />} />
        <Route path="services" element={<OwnerServicesPage />} />
        <Route path="availability" element={<OwnerAvailabilityPage />} />
        <Route path="bookings" element={<OwnerBookingsPage />} />
        <Route path="transactions" element={<OwnerTransactionsPage />} />
        <Route path="subscription" element={<OwnerSubscriptionPage />} />
        <Route path="reviews" element={<OwnerReviewsPage />} />
        <Route path="notifications" element={<CustomerNotificationsPage />} />
        <Route path="profile" element={<CustomerProfilePage />} />
      </Route>

      {/* Admin Portal */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="businesses" element={<AdminBusinessesPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="categories" element={<AdminCategoriesPage />} />
        <Route path="bookings" element={<AdminBookingsPage />} />
        <Route path="finance" element={<AdminFinancePage />} />
        <Route path="reviews" element={<AdminReviewsPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="audit-logs" element={<AdminAuditLogsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>
    </Routes>
  );
}

export function App() {
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const content = (
    <I18nProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  );

  return googleClientId ? (
    <GoogleOAuthProvider clientId={googleClientId}>{content}</GoogleOAuthProvider>
  ) : (
    content
  );
}

export default App;
