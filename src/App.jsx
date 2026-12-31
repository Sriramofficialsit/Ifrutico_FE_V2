import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { useState, useEffect, lazy, Suspense } from "react";
import { ShoppingBag } from "lucide-react";
import "./dashboard-theme.css";
import { Toaster } from 'react-hot-toast';

import SideBar from "./Components/SideBar";
import TopBar from "./Components/TopBar";

// Route-level code splitting: the marketing site (three.js, GSAP) and the admin
// dashboard (Chart.js) are only downloaded when their routes are visited.
// Public website: one shared layout (nav, footer, enquiry form) with a page per section
const SiteLayout = lazy(() => import("./LandingApp/site/SiteLayout"));
const HomePage = lazy(() => import("./LandingApp/site/HomePage"));
const FlavoursPage = lazy(() => import("./LandingApp/site/FlavoursPage"));
const StoryPage = lazy(() => import("./LandingApp/site/StoryPage"));
const BranchesPage = lazy(() => import("./LandingApp/site/BranchesPage"));
const DealershipPage = lazy(() => import("./LandingApp/site/DealershipPage"));
const ContactPage = lazy(() => import("./LandingApp/site/ContactPage"));
const PureJoy = lazy(() => import("./LandingApp/Pages/PureJoy"));
const Dashboard = lazy(() => import("./Pages/Dashboard"));
const Billing = lazy(() => import("./Pages/Billing"));
const Stock = lazy(() => import("./Pages/Stock"));
const BillingList = lazy(() => import("./Pages/BillingList"));
const Reports = lazy(() => import("./Pages/Reports"));
const Customers = lazy(() => import("./Pages/Customers"));
const Records = lazy(() => import("./Pages/Records"));
const Salespersons = lazy(() => import("./Pages/SalesPerson"));
const BranchDetail = lazy(() => import("./Pages/BranchDetail"));
const LoginActivity = lazy(() => import("./Pages/LoginActivity"));
const Settings = lazy(() => import("./Pages/Settings"));
const LoginPage = lazy(() => import("./Pages/LoginPage"));
const ForgotPassword = lazy(() => import("./Pages/ForgotPassword"));
const VerifyOTP = lazy(() => import("./Pages/VerifyOTP"));
const ResetPassword = lazy(() => import("./Pages/ResetPassword"));
const MenuLeads = lazy(() => import("./Pages/MenuLeads"));
const OrderLeads = lazy(() => import("./Pages/OrderLeads"));
const DealershipLeads = lazy(() => import("./Pages/DealershipLeads"));
const TestimonialManager = lazy(() => import("./Pages/TestimonialManager"));
const BranchLocations = lazy(() => import("./Pages/BranchLocations"));
const HeroSlides = lazy(() => import("./Pages/HeroSlides"));
const Campaigns = lazy(() => import("./Pages/Campaigns"));
const Coupons = lazy(() => import("./Pages/Coupons"));
const SecurityCenter = lazy(() => import("./Pages/SecurityCenter"));
const CardPublic = lazy(() => import("./Pages/CardPublic"));
const OfferBook = lazy(() => import("./Pages/OfferBook"));
const OfferTicket = lazy(() => import("./Pages/OfferTicket"));
const OffersAdmin = lazy(() => import("./Pages/OffersAdmin"));
const OfferBookings = lazy(() => import("./Pages/OfferBookings"));
const RedeemOffers = lazy(() => import("./Pages/RedeemOffers"));

import { AuthProvider, useAuth } from "./Context/AuthContext";
import { ThemeProvider } from "./Context/ThemeContext";


// Shows a full-screen loader while the session cookie is being verified
function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-emerald-800">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-emerald-300 text-sm font-medium">Loading...</p>
      </div>
    </div>
  );
}

// Redirects to login if no active session
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return user ? children : <Navigate to="/login" replace />;
}

// Redirects logged-in users away from the login page
function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return !user ? children : <Navigate to="/dashboard" replace />;
}


function Layout() {
  const { user } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  // Dashboard design system is scoped to <body> so portalled modals/drawers get it too
  useEffect(() => {
    document.body.classList.add('sb-app');
    return () => document.body.classList.remove('sb-app');
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      <SideBar collapsed={sidebarCollapsed} setCollapsed={setSidebarCollapsed} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <div className="flex-1 flex flex-col min-w-0 h-screen supports-[height:100dvh]:h-dvh">
        <TopBar collapsed={sidebarCollapsed} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

        <main className={`flex-1 overflow-y-auto overflow-x-hidden text-gray-900 pt-20 sm:pt-24 md:pt-28 pb-12 md:pb-16 transition-all duration-300 pr-4 sm:pr-6 lg:pr-8 pl-4 sm:pl-6 ${sidebarCollapsed ? 'md:pl-28' : 'md:pl-80'}`}>
          <Suspense fallback={<div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>}>
          <Routes>
            <Route path="/dashboard" element={<Dashboard />} />
            {/* key per mode: switching tabs starts a fresh bill instead of carrying one screen's cart into another */}
            <Route path="/billing" element={<Billing key="retail" mode="retail" />} />
            <Route path="/billing/events" element={<Billing key="event" mode="event" />} />
            <Route path="/billing/stalls" element={<Billing key="stall" mode="stall" />} />
            <Route path="/stock" element={<Stock />} />
            <Route path="/redeem" element={<RedeemOffers />} />
            <Route path="/offers-admin" element={user?.role === 'admin' ? <OffersAdmin /> : <Navigate to="/redeem" replace />} />
            <Route path="/offer-bookings" element={user?.role === 'admin' ? <OfferBookings /> : <Navigate to="/redeem" replace />} />
            <Route path="/bills" element={user?.role === 'admin' ? <BillingList /> : <Navigate to="/dashboard" replace />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/customers" element={user?.role === 'admin' ? <Customers /> : <Navigate to="/dashboard" replace />} />
            <Route path="/team" element={user?.role === 'admin' ? <Salespersons /> : <Navigate to="/dashboard" replace />} />
            <Route path="/team/:id" element={user?.role === 'admin' ? <BranchDetail /> : <Navigate to="/dashboard" replace />} />
            <Route path="/security" element={user?.role === 'admin' ? <SecurityCenter /> : <Navigate to="/dashboard" replace />} />
            <Route path="/login-activity" element={user?.role === 'admin' ? <LoginActivity /> : <Navigate to="/dashboard" replace />} />
            <Route path="/menu-leads" element={user?.role === 'admin' ? <MenuLeads /> : <Navigate to="/dashboard" replace />} />
            <Route path="/order-leads" element={user?.role === 'admin' ? <OrderLeads /> : <Navigate to="/dashboard" replace />} />
            <Route path="/dealership-leads" element={user?.role === 'admin' ? <DealershipLeads /> : <Navigate to="/dashboard" replace />} />
            <Route path="/testimonials-manager" element={user?.role === 'admin' ? <TestimonialManager /> : <Navigate to="/dashboard" replace />} />
            <Route path="/website-hero" element={user?.role === 'admin' ? <HeroSlides /> : <Navigate to="/dashboard" replace />} />
            <Route path="/website-branches" element={user?.role === 'admin' ? <BranchLocations /> : <Navigate to="/dashboard" replace />} />
            <Route path="/records" element={user?.role === 'admin' ? <Records /> : <Navigate to="/dashboard" replace />} />
            <Route path="/records/:id" element={user?.role === 'admin' ? <Records /> : <Navigate to="/dashboard" replace />} />
            <Route path="/campaigns" element={user?.role === 'admin' ? <Campaigns /> : <Navigate to="/dashboard" replace />} />
            <Route path="/campaigns/coupons" element={user?.role === 'admin' ? <Coupons /> : <Navigate to="/dashboard" replace />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
          </Suspense>
        </main>
      </div>

      {/* Frap: persistent floating entry to the most common action */}
      {!pathname.startsWith('/billing') && (
        <Link to="/billing" className="sb-frap" aria-label="New bill" title="New bill">
          <ShoppingBag size={24} />
        </Link>
      )}
    </div>
  );
}


function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
      <AuthProvider>
        <Toaster position="top-right" toastOptions={{ style: { borderRadius: '12px', background: '#1E3932', color: '#fff', fontSize: '14px' }, success: { iconTheme: { primary: '#00754A', secondary: '#fff' } } }} />
        <Suspense fallback={<LoadingScreen />}>
        <Routes>
          {/* Public Landing Page */}
          <Route element={<Suspense fallback={<div className="min-h-screen bg-gray-50" />}><SiteLayout /></Suspense>}>
            <Route path="/" element={<HomePage />} />
            <Route path="/flavours" element={<FlavoursPage />} />
            <Route path="/our-story" element={<StoryPage />} />
            <Route path="/branches" element={<BranchesPage />} />
            <Route path="/dealership" element={<DealershipPage />} />
            <Route path="/contact" element={<ContactPage />} />
          </Route>
          <Route path="/pure-joy" element={<Suspense fallback={<div className="min-h-screen bg-gray-50" />}><PureJoy /></Suspense>} />
          {/* Public — opened by the QR on a customer's loyalty card */}
          <Route path="/card/:token" element={<CardPublic />} />
          {/* Public — bookable offers, Razorpay checkout and the QR ticket */}
          <Route path="/offers" element={<Navigate to="/" replace />} />
          <Route path="/offers/:id" element={<OfferBook />} />
          <Route path="/offer-ticket/:token" element={<OfferTicket />} />
          
          {/* Public — redirect to dashboard if already logged in */}
          <Route
            path="/login"
            element={
              <GuestRoute>
                <LoginPage />
              </GuestRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <GuestRoute>
                <ForgotPassword />
              </GuestRoute>
            }
          />
          <Route
            path="/verify-otp"
            element={
              <GuestRoute>
                <VerifyOTP />
              </GuestRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <GuestRoute>
                <ResetPassword />
              </GuestRoute>
            }
          />

          {/* Protected — redirect to login if not authenticated */}
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          />
        </Routes>
        </Suspense>
      </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
