import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';

export default function NotificationBell() {
  const navigate = useNavigate();
  const { unread } = useNotifications();
  const { user } = useAuth();

  const handleClick = () => {
    if (user?.role === 'company') {
      navigate('/company/notifications');
    } else {
      navigate('/student/notifications');
    }
  };

  return (
    <button
      type="button"
      className="bell"
      onClick={handleClick}
      aria-label={`Notifications, ${unread} unread`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      {unread > 0 && <span className="bell-badge">{unread > 99 ? '99+' : unread}</span>}
    </button>
  );
}