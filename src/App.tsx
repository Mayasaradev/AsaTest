import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { loadSettings } from './store/slices/settingsSlice';
import { router } from './routes';
import { ThemeApplier } from './components/ThemeApplier';
import { Toasts } from './components/Toasts';

export default function App() {
  const dispatch = useAppDispatch();
  const { loaded, onboardingComplete } = useAppSelector((s) => s.settings);

  useEffect(() => {
    dispatch(loadSettings());
  }, [dispatch]);

  if (!loaded) {
    return <div style={{ padding: 24 }}>Loading…</div>;
  }

  // Redirect to welcome if onboarding not done — via router fallback.
  // Simplest: show Welcome directly if not onboarded and no hash route.
  if (!onboardingComplete && window.location.hash === '') {
    window.location.hash = '#/welcome';
  }

  return (
    <>
      <ThemeApplier />
      <RouterProvider router={router} />
      <Toasts />
    </>
  );
}
