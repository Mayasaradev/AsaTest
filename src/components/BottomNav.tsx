import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function BottomNav() {
  const { t } = useTranslation();
  return (
    <nav className="bottom-nav">
      <NavLink to="/home" className={({ isActive }) => (isActive ? 'active' : '')}>
        <span className="nav-icon">📚</span>
        {t('nav.home')}
      </NavLink>
      <NavLink to="/history" className={({ isActive }) => (isActive ? 'active' : '')}>
        <span className="nav-icon">🕘</span>
        {t('nav.history')}
      </NavLink>
      <NavLink to="/profile" className={({ isActive }) => (isActive ? 'active' : '')}>
        <span className="nav-icon">👤</span>
        {t('nav.profile')}
      </NavLink>
      <NavLink to="/settings" className={({ isActive }) => (isActive ? 'active' : '')}>
        <span className="nav-icon">⚙️</span>
        {t('nav.settings')}
      </NavLink>
    </nav>
  );
}
