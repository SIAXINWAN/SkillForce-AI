import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { MENUS } from '../../utils/roles';
import { Button } from '../ui';

export default function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="topbar">
        <strong>SkillForce AI</strong>
        <div className="topbar-right">
          <span>
            {user.name} <span className="text-muted">({user.role})</span>
          </span>
          <Button size="sm" onClick={logout}>Logout</Button>
        </div>
      </header>

      <aside className="sidebar">
        {MENUS[user.role].map((m) => (
          <NavLink
            key={m.to}
            to={m.to}
            end={m.end}
            className={({ isActive }) => 'sidebar-link' + (isActive ? ' active' : '')}
          >
            {m.label}
          </NavLink>
        ))}
      </aside>

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}