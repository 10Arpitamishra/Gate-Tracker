import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { UIProvider } from './components/UIContext';
import Dashboard from './pages/Dashboard';
import MockAttempt from './pages/MockAttempt';
import MockResult from './pages/MockResult';
import Mocks from './pages/Mocks';
import Onboarding from './pages/Onboarding';
import Practice from './pages/Practice';
import Progress from './pages/Progress';
import Revision from './pages/Revision';
import SettingsPage from './pages/Settings';
import StudyPlan from './pages/StudyPlan';
import Syllabus from './pages/Syllabus';

// HashRouter keeps deep links working on static hosts such as GitHub Pages.
export default function App() {
  return (
    <HashRouter>
      <UIProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/plan" element={<StudyPlan />} />
            <Route path="/syllabus" element={<Syllabus />} />
            <Route path="/practice" element={<Practice />} />
            <Route path="/mocks" element={<Mocks />} />
            <Route path="/mocks/attempt/:id" element={<MockAttempt />} />
            <Route path="/mocks/result/:id" element={<MockResult />} />
            <Route path="/revision" element={<Revision />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/welcome" element={<Onboarding />} />
            {/* older links keep working */}
            <Route path="/timetable" element={<Navigate to="/plan" replace />} />
            <Route path="/targets" element={<Navigate to="/plan?tab=targets" replace />} />
            <Route path="/study-log" element={<Navigate to="/plan" replace />} />
            <Route path="/calendar" element={<Navigate to="/plan?tab=week" replace />} />
            <Route path="/pyqs" element={<Navigate to="/practice?tab=pyq" replace />} />
            <Route path="/mistakes" element={<Navigate to="/practice?tab=mistakes" replace />} />
            <Route path="/formulas" element={<Navigate to="/syllabus" replace />} />
            <Route path="/notes" element={<Navigate to="/syllabus" replace />} />
            <Route path="/cycles" element={<Navigate to="/settings?tab=cycles" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </UIProvider>
    </HashRouter>
  );
}
