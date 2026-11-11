export const HOME = {
  superadmin: '/admin',
  company: '/company',
  student: '/student',
};

const adminTrainerMenu = { to: '/admin/ai-models/train', label: 'Train AI Model' };
const companyTrainerMenu = { to: '/company/ai-models/train', label: 'Train AI Model' };

export const MENUS = {
  superadmin: [
    { section: 'Overview' },
    { to: '/admin', label: 'Dashboard', end: true },
    { to: '/admin/users', label: 'Users' },
    { section: 'SkillCam AI' },
    ...(import.meta.env.VITE_FEATURE_MODEL_TRAINER === 'true' ? [adminTrainerMenu] : []),
    { to: '/admin/ai-models', label: 'AI Models', end: true },
    { to: '/admin/assessment-modules', label: 'Assessment Modules' },
  ],
  company: [
    { section: 'Hiring & Talent' },
    { to: '/company', label: 'Dashboard', end: true },
    { to: '/company/jobs', label: 'Job Vacancies' },
    { to: '/company/applications', label: 'Candidates' },
    { section: 'SkillCam AI Engine' },
    ...(import.meta.env.VITE_FEATURE_MODEL_TRAINER === 'true' ? [companyTrainerMenu] : []),
    { to: '/company/ai-models', label: 'My AI Models', end: true },
    { to: '/company/assessment-modules', label: 'My Assessment Modules' },
    { section: 'Operations' },
    { to: '/company/workers', label: 'Workers' },
    { to: '/company/orders', label: 'Client Orders' },
    { to: '/company/reviews', label: 'Task Reviews' },
    { section: 'Account' },
    { to: '/company/profile', label: 'My Profile' },
  ],
  student: [
    { section: 'Career' },
    { to: '/student', label: 'Dashboard', end: true },
    { to: '/student/jobs', label: 'Job Board' },
    { to: '/student/applications', label: 'My Applications' },
    { section: 'Tasks & Portfolio' },
    { to: '/student/tasks', label: 'My Tasks' },
    { to: '/student/portfolio', label: 'Digital Portfolio' },
    { section: 'Account' },
    { to: '/student/profile', label: 'My Profile' },
  ],
};
