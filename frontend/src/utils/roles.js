export const HOME = {
  superadmin: '/admin',
  company: '/company',
  student: '/student',
};

const adminTrainerMenu = { to: '/admin/ai-models/train', label: 'Train AI Model' };
const companyTrainerMenu = { to: '/company/ai-models/train', label: 'Train AI Model' };

export const MENUS = {
  superadmin: [
    { to: '/admin', label: 'Dashboard', end: true },
    { to: '/admin/users', label: 'Users' },
    { to: '/admin/ai-models', label: 'AI Models', end: true },
    ...(import.meta.env.VITE_FEATURE_MODEL_TRAINER === 'true' ? [adminTrainerMenu] : []),
    { to: '/admin/assessment-modules', label: 'Assessment Modules' },
  ],
  company: [
    { to: '/company', label: 'Dashboard', end: true },
    { to: '/company/jobs', label: 'Job Vacancies' },
    { to: '/company/applications', label: 'Candidates' },
    { to: '/company/workers', label: 'Workers' },
    { to: '/company/orders', label: 'Client Orders' },
    { to: '/company/reviews', label: 'Task Reviews' },
    { to: '/company/ai-models', label: 'My AI Models', end: true },
    ...(import.meta.env.VITE_FEATURE_MODEL_TRAINER === 'true' ? [companyTrainerMenu] : []),
    { to: '/company/profile', label: 'My Profile' },
  ],
  student: [
    { to: '/student', label: 'Dashboard', end: true },
    { to: '/student/jobs', label: 'Job Board' },
    { to: '/student/applications', label: 'My Applications' },
    { to: '/student/portfolio', label: 'Digital Portfolio' },
    { to: '/student/profile', label: 'My Profile' },
  ],
};