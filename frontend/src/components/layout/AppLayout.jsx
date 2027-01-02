import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Suspense, useEffect, useMemo, useState } from 'react';
import DelayedRouteFallback from './DelayedRouteFallback';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { NotificationProvider } from '../../context/NotificationContext';
import { MENUS } from '../../utils/roles';
import { preloadAdminRoute } from '../../routes/adminRoutes';
import { preloadCompanyRoute } from '../../routes/companyRoutes';
import { preloadStudentRoute } from '../../utils/preloadStudentRoute';
import { prefetchNavigationQueries } from '../../utils/prefetchNavigation';
import Modal from '../ui/Modal';
import NotificationBell from './NotificationBell';
import ErrorBoundary from '../common/ErrorBoundary';

function MenuIcon({ label, className = 'sidebar-nav-svg' }) {
  const props = {
    className,
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '2',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };

  switch (label) {
    case 'Dashboard':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        </svg>
      );
    case 'Data Export':
      return <svg {...props}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>;
    case 'Users':
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case 'AI Models':
    case 'My AI Models':
      return (
        <svg {...props}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
        </svg>
      );
    case 'Train AI Model':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="6" />
          <circle cx="12" cy="12" r="2" />
        </svg>
      );
    case 'Assessment Modules':
    case 'My Assessment Modules':
      return (
        <svg {...props}>
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
    case 'Job Vacancies':
    case 'Job Board':
      return (
        <svg {...props}>
          <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </svg>
      );
    case 'Candidates':
    case 'My Applications':
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      );
    case 'My Tasks':
      return (
        <svg {...props}>
          <path d="M9 11l3 3L22 4" />
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case 'Workers':
      return (
        <svg {...props}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case 'Client Orders':
      return (
        <svg {...props}>
          <line x1="16.5" y1="9.4" x2="7.55" y2="4.24" />
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      );
    case 'Task Reviews':
      return (
        <svg {...props}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case 'Digital Portfolio':
      return (
        <svg {...props}>
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'My Profile':
      return (
        <svg {...props}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case 'Expense Receipts':
      return (
        <svg {...props}>
          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
          <line x1="8" y1="8" x2="16" y2="8" />
          <line x1="8" y1="12" x2="16" y2="12" />
          <line x1="8" y1="16" x2="12" y2="16" />
        </svg>
      );
    case 'Payment History':
      return (
        <svg {...props}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
          <line x1="6" y1="15" x2="10" y2="15" />
        </svg>
      );
    case 'Achievement':
      return (
        <svg {...props}>
          <circle cx="12" cy="8" r="6" />
          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
        </svg>
      );
    case 'Maintenance Mode':
      return (
        <svg {...props}>
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
  }
}

function LogoutIcon({ className = 'sidebar-nav-svg' }) {
  return (
    <svg
      className={className}
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();
  const isStudent = user.role === 'student';
  const drawerKey = `talentry-drawer-collapsed-${user.role}`;
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(drawerKey) === 'true');
  const [isNarrowViewport, setIsNarrowViewport] = useState(() => window.matchMedia('(max-width: 780px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 780px)');
    const updateViewport = () => setIsNarrowViewport(media.matches);
    updateViewport();
    media.addEventListener('change', updateViewport);
    return () => media.removeEventListener('change', updateViewport);
  }, []);
  const [collapsedSections, setCollapsedSections] = useState({});
  const toggleSection = (section) => {
    setCollapsedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const toggleDrawer = () => {
    setCollapsed((current) => {
      localStorage.setItem(drawerKey, String(!current));
      return !current;
    });
  };

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const prefetchMenuRoute = (path) => {
    const preloadRoute = {
      superadmin: preloadAdminRoute,
      company: preloadCompanyRoute,
      student: preloadStudentRoute,
    }[user.role];

    Promise.all([
      preloadRoute ? preloadRoute(path) : Promise.resolve(),
      prefetchNavigationQueries(queryClient, path),
    ]).catch((error) => {
      console.error(`Navigation prefetch failed for ${path}`, error);
    });
  };

  const handleLogoutConfirm = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
      setShowLogoutModal(false);
    }
  };

  const menuItems = useMemo(() => {
    const list = MENUS[user.role] || [];
    if (user.role === 'student' && !user.is_worker) {
      return list.filter((m) => !m.workerOnly);
    }
    return list;
  }, [user.role, user.is_worker]);

  const profilePath =
    user.role === 'company'
      ? '/company/profile'
      : user.role === 'student'
      ? '/student/profile'
      : null;

  const layout = (
    <div className={`app-shell${collapsed || isNarrowViewport ? ' drawer-collapsed' : ''}`}>
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* Brand Logo & Title as the Toggle Button */}
          <button
            type="button"
            className="brand-toggle-btn"
            onClick={toggleDrawer}
            title={collapsed ? 'Click to expand sidebar' : 'Click to collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <img
              src="/favicon.png"
              alt="Talentry Logo"
              className="brand-logo-img"
            />
            <img
              src="/talentry-wordmark.png"
              alt="Talentry"
              className="brand-wordmark-img"
            />
          </button>
        </div>

        <div className="topbar-right">
          {(isStudent || user?.role === 'company') && <NotificationBell />}

          {/* Clean Modern Frameless Profile Entry */}
          {profilePath ? (
            <Link to={profilePath} className="topbar-user-profile" title="Click to view My Profile">
              <span className="topbar-avatar-circle">
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="topbar-user-info">
                <span className="topbar-user-name">{user.name}</span>
              </span>
            </Link>
          ) : (
            <div className="topbar-user-profile static">
              <span className="topbar-avatar-circle">
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="topbar-user-info">
                <span className="topbar-user-name">{user.name}</span>
              </span>
            </div>
          )}
        </div>
      </header>

      <aside className="sidebar" aria-label={`${user.role} navigation`}>
        <div className="sidebar-content">
          {/* Main Navigation Menu (Includes Account -> My Profile) */}
          <div className="sidebar-nav">
            {(() => {
              const entries = menuItems.map((m, idx) => ({
                m,
                idx,
                currentSection: menuItems.slice(0, idx + 1).reverse().find((item) => item.section)?.section ?? null,
              }));
              return entries.map(({ m, idx, currentSection }) => {
              if (m.section) {
                const isSectionCollapsed = Boolean(collapsedSections[m.section]);
                return collapsed || isNarrowViewport ? (
                  <div key={`sec-${idx}`} className="sidebar-divider" />
                ) : (
                  <div
                    key={`sec-${idx}`}
                    className={`sidebar-section-title${isNarrowViewport ? ' sidebar-section-title-hidden' : ''}`}
                    onClick={() => toggleSection(m.section)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleSection(m.section);
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      userSelect: 'none',
                    }}
                  >
                    <span>{m.section}</span>
                    <span style={{ fontSize: 10, opacity: 0.7 }}>{isSectionCollapsed ? '▸' : '▾'}</span>
                  </div>
                );
              }
              if (!collapsed && currentSection && collapsedSections[currentSection]) {
                return null;
              }
              const isCandidatesActive = (m.label === 'Candidates' || m.label === 'My Applications') && (
                location.pathname.startsWith('/company/applications') ||
                location.pathname.startsWith('/student/applications') ||
                location.pathname.includes('/applications')
              );
              const isJobVacanciesActive = (m.label === 'Job Vacancies' || m.label === 'Job Board') && (
                (location.pathname.startsWith('/company/jobs') || location.pathname.startsWith('/student/jobs')) &&
                !location.pathname.includes('/applications')
              );
              const isReceiptsActive = m.label === 'Expense Receipts' && (
                (location.pathname.startsWith('/company/receipts') && !location.pathname.startsWith('/company/receipts/payment-history')) ||
                location.pathname.startsWith('/student/receipts')
              );
              const isFromReviews = location.pathname.startsWith('/company/assignments') && location.state?.from === 'reviews';
              const isOrdersActive = m.label === 'Client Orders' && (
                location.pathname.startsWith('/company/orders') ||
                (location.pathname.startsWith('/company/assignments') && !isFromReviews)
              );
              const isReviewsActive = m.label === 'Task Reviews' && (
                location.pathname.startsWith('/company/reviews') || isFromReviews
              );
              const isPortfolioActive = m.label === 'Digital Portfolio' && (
                location.pathname.startsWith('/student/portfolio') ||
                location.pathname.startsWith('/student/badges')
              );
              const isTasksActive = m.label === 'My Tasks' && (
                location.pathname.startsWith('/student/tasks')
              );
              const isAchievementActive = m.label === 'Achievement' && (
                location.pathname.startsWith('/company/badges') ||
                location.pathname.startsWith('/company/certificates')
              );

              return (
                <NavLink
                  key={m.to}
                  to={m.to}
                  end={m.end}
                  title={collapsed ? m.label : undefined}
                  aria-label={m.label}
                  onMouseEnter={() => prefetchMenuRoute(m.to)}
                  className={({ isActive }) => {
                    let active = isActive;
                    if (m.label === 'Candidates' || m.label === 'My Applications') {
                      active = isCandidatesActive;
                    } else if (m.label === 'Job Vacancies' || m.label === 'Job Board') {
                      active = isJobVacanciesActive;
                    } else if (m.label === 'Expense Receipts') {
                      active = isReceiptsActive;
                    } else if (m.label === 'Client Orders') {
                      active = isOrdersActive;
                    } else if (m.label === 'Task Reviews') {
                      active = isReviewsActive;
                    } else if (m.label === 'Digital Portfolio') {
                      active = isPortfolioActive;
                    } else if (m.label === 'My Tasks') {
                      active = isTasksActive;
                    } else if (m.label === 'Achievement') {
                      active = isAchievementActive;
                    }
                    return 'sidebar-link' + (active ? ' active' : '');
                  }}
                >
                  <MenuIcon label={m.label} />
                  <span className="sidebar-link-label">{m.label}</span>
                </NavLink>
              );
            });
            })()}
          </div>

          {/* Simple Bottom: Logout & Slogan with unified background, natural flow */}
          <div className="sidebar-bottom">
            <div className="sidebar-divider" />
            <button
              type="button"
              className="sidebar-link sidebar-logout-btn"
              onClick={() => setShowLogoutModal(true)}
              title={collapsed ? 'Logout' : undefined}
              aria-label="Logout"
            >
              <LogoutIcon />
              <span className="sidebar-link-label">Logout</span>
            </button>

            {/* Unobtrusive Italic Brand Slogan */}
            <div className="sidebar-footer-brand">
              <span className="sidebar-footer-slogan">Show Your Skills. Land the Role.</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="content">
        <ErrorBoundary>
          <Suspense fallback={<DelayedRouteFallback />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      {showLogoutModal && (
        <Modal
          title="Sign Out"
          size="sm"
          onClose={() => !loggingOut && setShowLogoutModal(false)}
          onConfirm={handleLogoutConfirm}
          confirmText={loggingOut ? 'Signing out...' : 'Log Out'}
          confirmVariant="danger"
          busy={loggingOut}
        >
          <p style={{ margin: 0, color: '#475569', fontSize: '14px', lineHeight: 1.5 }}>
            Are you sure you want to sign out of your Talentry account?
          </p>
        </Modal>
      )}
    </div>
  );

  return (isStudent || user?.role === 'company') ? (
    <NotificationProvider>{layout}</NotificationProvider>
  ) : (
    layout
  );
}
