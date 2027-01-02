import { pagedListQueryOptions } from '../hooks/usePagedList';
import {
  companyCandidatesQuery,
  companyJobsQuery,
  companyOrdersQuery,
  companyWorkersQuery,
  studentTasksQuery,
} from '../queries/navigationQueries';

const pagedMenuQueries = {
  '/admin/users': ['/admin/users', { search: '', role: '', status: '' }],
  '/admin/ai-models': ['/admin/ai-models', { search: '', status: '' }],
  '/admin/assessment-modules': ['/admin/assessment-modules', { search: '', status: '' }],
  '/company/jobs': ['/company/jobs', { search: '', status: '' }],
  '/company/notifications': ['/company/notifications', { unread: '' }],
  '/student/jobs': ['/student/jobs', {
    search: '',
    employment_type: '',
    location: '',
    min_salary: '',
    max_salary: '',
    hide_applied: '',
  }],
  '/student/applications': ['/student/applications', { status: '' }],
  '/student/notifications': ['/student/notifications', { unread: '' }],
};

const customMenuQueries = {
  '/company/applications': [
    companyJobsQuery,
    companyCandidatesQuery(),
  ],
  '/company/workers': [companyWorkersQuery()],
  '/company/orders': [companyOrdersQuery()],
  '/student/tasks': [studentTasksQuery()],
};

export function prefetchNavigationQueries(queryClient, path) {
  const prefetches = [];
  const pagedQuery = pagedMenuQueries[path];
  if (pagedQuery) {
    prefetches.push(queryClient.prefetchQuery(
      pagedListQueryOptions(pagedQuery[0], pagedQuery[1])
    ));
  }

  for (const options of customMenuQueries[path] || []) {
    prefetches.push(queryClient.prefetchQuery(options));
  }

  return Promise.all(prefetches);
}
