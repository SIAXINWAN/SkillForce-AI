export const HOME = {
  superadmin: '/admin',
  company: '/company',
  student: '/student',
};

export const MENUS = {
  superadmin: [
    { to: '/admin', label: 'Dashboard', end: true },
    { to: '/admin/users', label: 'Users' },
    { to: '/admin/ai-models', label: 'AI Models' },
    { to: '/admin/assessment-modules', label: 'Assessment Modules' },
  ],
  company: [
    { to: '/company', label: 'Dashboard', end: true },
    { to: '/company/jobs', label: 'Job Vacancies' },
    { to: '/company/applications', label: 'Candidates' },
    { to: '/company/workers', label: 'Workers' },
    { to: '/company/orders', label: 'Client Orders' },
    { to: '/company/reviews', label: 'Task Reviews' },
    { to: '/company/receipts', label: 'Expense Receipts' },
    { to: '/company/receipts/payment-history', label: 'Payment History' },
    { to: '/company/badges', label: 'Achievement' },
    { to: '/company/profile', label: 'My Profile' },
  ],
  student: [
    { to: '/student', label: 'Dashboard', end: true },
    { to: '/student/jobs', label: 'Job Board' },
    { to: '/student/applications', label: 'My Applications' },
    { to: '/student/tasks', label: 'My Tasks' },
    { to: '/student/portfolio', label: 'Digital Portfolio' },
    { to: '/student/receipts', label: 'Expense Receipts' },
    { to: '/student/profile', label: 'My Profile' },
  ],
};