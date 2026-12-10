import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { UIProvider } from './components/UIContext';
import CalendarPage from './pages/Calendar';
import Cycles from './pages/Cycles';
import Dashboard from './pages/Dashboard';
import MockAttempt from './pages/MockAttempt';
import MockResult from './pages/MockResult';
import Mocks from './pages/Mocks';
import { Formulas, Mistakes, Notes } from './pages/Notebooks';
import Onboarding from './pages/Onboarding';
import Practice from './pages/Practice';
import Progress from './pages/Progress';
import Pyqs from './pages/Pyqs';
import Revision from './pages/Revision';
import SettingsPage from './pages/Settings';
import StudyLog from './pages/StudyLog';
import Syllabus from './pages/Syllabus';
import Targets from './pages/Targets';
import Timetable from './pages/Timetable';

// HashRouter keeps deep links working on static hosts such as GitHub Pages.
export default function App() {
  return (
    <HashRouter>
      <UIProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/welcome" element={<Onboarding />} />
            <Route path="/timetable" element={<Timetable />} />
            <Route path="/targets" element={<Targets />} />
            <Route path="/study-log" element={<StudyLog />} />
            <Route path="/syllabus" element={<Syllabus />} />
            <Route path="/practice" element={<Practice />} />
            <Route path="/pyqs" element={<Pyqs />} />
            <Route path="/mocks" element={<Mocks />} />
            <Route path="/mocks/attempt/:id" element={<MockAttempt />} />
            <Route path="/mocks/result/:id" element={<MockResult />} />
            <Route path="/revision" element={<Revision />} />
            <Route path="/mistakes" element={<Mistakes />} />
            <Route path="/formulas" element={<Formulas />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/cycles" element={<Cycles />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </UIProvider>
    </HashRouter>
  );
}
