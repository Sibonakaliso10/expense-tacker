import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, RedirectIfAuthenticated, RequireAuth } from './auth/AuthProvider';
import { Analytics } from '@vercel/analytics/react';

import Login from './components/Login'; // This imports the JSX component
import ResetPassword from './components/ResetPassword';
import Dashboard from './components/Dashboard';
import PrivacyPolicy from './components/PrivacyPolicy';
import TermsOfService from './components/TermsOfService';
import OfflineBanner from './components/OfflineBanner';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <Router>
        <OfflineBanner />
        <Routes>
          {/*This tells the Router exactly how to map the URL paths to your login and dashboard pages without crashing the compile*/}
          {/* Create a main flex container to align Sidebar and content side by side*/}
          <Route path="/" element={<RedirectIfAuthenticated><Login/></RedirectIfAuthenticated>} />
          <Route path="/login" element={<RedirectIfAuthenticated><Login/></RedirectIfAuthenticated>} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsOfService />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            }
          />

          <Route path='*' element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
      <Analytics />
    </AuthProvider>
  );
}

export default App;