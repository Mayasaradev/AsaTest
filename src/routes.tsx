import { createHashRouter, Navigate } from 'react-router-dom';
import { WelcomePage } from './pages/WelcomePage';
import { HomePage } from './pages/HomePage';
import { PackagePage } from './pages/PackagePage';
import { SettingsPage } from './pages/SettingsPage';
import { HistoryPage } from './pages/HistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { StepPage } from './pages/StepPage';
import { ResultPage } from './pages/ResultPage';
import { AddPackagePage } from './pages/AddPackagePage';
import { EditorPage } from './pages/EditorPage';

/** Hash router — safest for Tauri (file:// protocol) and PWA with subpath. */
export const router = createHashRouter([
  { path: '/', element: <Navigate to="/home" replace /> },
  { path: '/welcome', element: <WelcomePage /> },
  { path: '/home', element: <HomePage /> },
  { path: '/package/:id', element: <PackagePage /> },
  { path: '/step/:stepId', element: <StepPage /> },
  { path: '/result', element: <ResultPage /> },
  { path: '/history', element: <HistoryPage /> },
  { path: '/profile', element: <ProfilePage /> },
  { path: '/settings', element: <SettingsPage /> },
  { path: '/add-package', element: <AddPackagePage /> },
  { path: '/editor', element: <EditorPage /> },
  { path: '/editor/:id', element: <EditorPage /> },
  { path: '*', element: <Navigate to="/home" replace /> },
]);
