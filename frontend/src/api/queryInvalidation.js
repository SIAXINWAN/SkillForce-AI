const QUERY_PREFIXES_BY_RESOURCE = {
  '/admin/users': ['/admin/users'],
  '/admin/ai-models': ['/admin/ai-models'],
  '/admin/assessment-modules': ['/admin/assessment-modules'],
  '/company/ai-models': ['/company/ai-models'],
  '/company/assessment-modules': ['/company/assessment-modules', '/company/owned-assessment-modules'],
  '/company/owned-assessment-modules': ['/company/assessment-modules', '/company/owned-assessment-modules'],
  '/company/jobs': ['/company/jobs', 'company-jobs-dropdown', '/student/jobs'],
  '/company/applications': [
    '/company/applications',
    '/company/jobs',
    'company-candidates',
    'company-application',
  ],
  '/student/applications': ['/student/applications', 'student-application', 'student-application-assessment'],
  '/company/workers': ['/company/workers', 'company-workers'],
  // Order mutations can also change the assignments embedded in order details.
  '/company/orders': ['/company/orders', 'company-orders', 'company-order', '/company/assignments'],
  '/company/assignments': ['/company/assignments'],
  '/company/reviews': ['/company/reviews'],
  '/company/receipts': ['/company/receipts', '/company/receipts/payment-history'],
  '/company/notifications': ['/company/notifications'],
  // Issuing/revoking/deleting a credential also changes the student's portfolio.
  '/company/badges': ['/company/badges', 'company-badges', 'student-badges', 'student-badge', 'student-portfolio-entry'],
  '/company/profile': ['/company/profile'],
  // Progress-log mutations use the nested task route and update task detail, task lists, and log history.
  '/student/tasks': ['/student/tasks', 'student-tasks', 'student-task', 'student-progress-logs'],
  '/student/notifications': ['/student/notifications'],
  '/student/receipts': ['/student/receipts'],
  '/student/jobs': ['/student/jobs', '/student/applications', 'student-job'],
  '/student/portfolio': ['/student/portfolio', 'student-portfolio-entry'],
  '/student/profile': ['/student/profile'],
};

const resources = Object.keys(QUERY_PREFIXES_BY_RESOURCE)
  .sort((left, right) => right.length - left.length);

function matchesPrefix(value, prefix) {
  return value === prefix
    || value.startsWith(`${prefix}/`)
    || value.startsWith(`${prefix}-`);
}

export function invalidateQueriesForMutation(queryClient, requestUrl) {
  const path = new URL(requestUrl, window.location.origin).pathname.replace(/\/+$/, '') || '/';
  const resource = resources.find((candidate) => path === candidate || path.startsWith(`${candidate}/`));
  if (!resource) return Promise.resolve();

  const prefixes = QUERY_PREFIXES_BY_RESOURCE[resource];
  return queryClient.invalidateQueries({
    predicate: (query) => {
      const key = query.queryKey[0];
      return typeof key === 'string' && prefixes.some((prefix) => matchesPrefix(key, prefix));
    },
  });
}
