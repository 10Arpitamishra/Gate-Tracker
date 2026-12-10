import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { UIProvider } from './components/UIContext';
import Dashboard from './pages/Dashboard';
import Onboarding from './pages/Onboarding';
import SettingsPage from './pages/Settings';
import Syllabus from './pages/Syllabus';

// HashRouter keeps deep links working on static hosts such as GitHub Pages.
export default function App() {
  return (
    <HashRouter>
      <UIProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/welcome" element={<Onboarding />} />
            <Route path="/syllabus" element={<Syllabus />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </UIProvider>
    </HashRouter>
  );
}
