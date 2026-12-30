import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import IntroVideo from './components/IntroVideo.jsx';
import Home from './pages/Home.jsx';
import PrivacyPolicy from './pages/PrivacyPolicy.jsx';
import Support from './pages/Support.jsx';
import Copyright from './pages/Copyright.jsx';
import ChatConditions from './pages/ChatConditions.jsx';
import DeleteAccount from './pages/DeleteAccount.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Feedback from './pages/Feedback.jsx';
import RouteAlerts from './pages/RouteAlerts.jsx';
import PriceEstimate from './pages/PriceEstimate.jsx';
import Work from './pages/Work.jsx';
import GetApp from './pages/GetApp.jsx';
import Parcels from './pages/Parcels.jsx';
import Trips from './pages/Trips.jsx';
import UnfinishedSignups from './pages/UnfinishedSignups.jsx';
import Users from './pages/Users.jsx';
import { KeyMetricsPage, MarketplacePage, MoneyPage, TrustGrowthPage } from './pages/StaffMetrics.jsx';
import { sampleFeedback, sampleMetricsDemo, sampleParcels, sampleRouteMembers, sampleRoutes, sampleStats, sampleSignups, sampleTrips, sampleUserActivity, sampleUserContact, sampleUsers } from './dev/sampleStats.js';
import { sampleWorkApi } from './dev/sampleWork.js';

// Scroll to the hash target after navigating (e.g. "/#faq" from the privacy page), else to the top.
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <ScrollManager />
      {pathname === '/' && <IntroVideo />}
      <Header />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
        <Route path="/support" element={<Support />} />
        <Route path="/copyright" element={<Copyright />} />
        <Route path="/conditions" element={<ChatConditions />} />
        <Route path="/delete-account" element={<DeleteAccount />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/dashboard/users" element={<Users />} />
        <Route path="/dashboard/trips" element={<Trips />} />
        <Route path="/dashboard/parcels" element={<Parcels />} />
        <Route path="/dashboard/signups" element={<UnfinishedSignups />} />
        <Route path="/dashboard/kpis" element={<KeyMetricsPage />} />
        <Route path="/dashboard/marketplace" element={<MarketplacePage />} />
        <Route path="/dashboard/money" element={<MoneyPage />} />
        <Route path="/dashboard/trust" element={<TrustGrowthPage />} />
        <Route path="/feedback" element={<Feedback />} />
        <Route path="/routes" element={<RouteAlerts />} />
        <Route path="/estimate" element={<PriceEstimate />} />
        <Route path="/work" element={<Work />} />
        <Route path="/app" element={<GetApp />} />
        {import.meta.env.DEV && (
          <>
            <Route path="/dashboard/preview" element={<Dashboard demoStats={sampleStats} demoMetrics={sampleMetricsDemo.metrics} />} />
            <Route path="/dashboard/users/preview" element={<Users demoUsers={sampleUsers} demoActivity={sampleUserActivity} demoContact={sampleUserContact} />} />
            <Route path="/dashboard/trips/preview" element={<Trips demoTrips={sampleTrips} demoActivity={sampleUserActivity} demoContact={sampleUserContact} />} />
            <Route path="/dashboard/parcels/preview" element={<Parcels demoParcels={sampleParcels} demoActivity={sampleUserActivity} demoContact={sampleUserContact} />} />
            <Route path="/dashboard/signups/preview" element={<UnfinishedSignups demoSignups={sampleSignups} />} />
            <Route path="/dashboard/kpis/preview" element={<KeyMetricsPage demo={sampleMetricsDemo} />} />
            <Route path="/dashboard/marketplace/preview" element={<MarketplacePage demo={sampleMetricsDemo} />} />
            <Route path="/dashboard/money/preview" element={<MoneyPage demo={sampleMetricsDemo} />} />
            <Route path="/dashboard/trust/preview" element={<TrustGrowthPage demo={sampleMetricsDemo} />} />
            <Route path="/feedback/preview" element={<Feedback demoFeedback={sampleFeedback} />} />
            <Route path="/routes/preview" element={<RouteAlerts demoRoutes={sampleRoutes} demoMembers={sampleRouteMembers} />} />
            <Route path="/estimate/preview" element={<PriceEstimate demo />} />
            <Route path="/work/preview" element={<Work demoApi={sampleWorkApi()} />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer />
    </>
  );
}
