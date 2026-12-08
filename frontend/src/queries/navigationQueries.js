import client from '../api/client';

export const companyJobsQuery = {
  queryKey: ['company-jobs-dropdown'],
  queryFn: async () => {
    const response = await client.get('/company/jobs');
    return response.data.data.items || [];
  },
};

export function companyCandidatesQuery(selectedJob = '', status = '', search = '') {
  return {
    queryKey: ['company-candidates', selectedJob, status, search],
    queryFn: async () => {
      const params = {};
      if (selectedJob) params.job_id = selectedJob;
      if (status) params.status = status;
      if (search.trim()) params.search = search.trim();
      const response = await client.get('/company/applications', { params });
      return response.data.data.items || [];
    },
    placeholderData: (previous) => previous,
  };
}

export function studentTasksQuery(page = 1, search = '', status = '', companyId = '') {
  return {
    queryKey: ['student-tasks', { page, search, status, companyId }],
    queryFn: async () => (await client.get('/student/tasks', {
      params: { page, search, status, company_id: companyId || undefined },
    })).data.data,
  };
}

export function studentWorkCompaniesQuery() {
  return {
    queryKey: ['student-work-companies'],
    queryFn: async () => (await client.get('/student/work-companies')).data.data || [],
    staleTime: 3 * 60 * 1000,
  };
}

export function companyWorkersQuery(search = '', status = '', availability = '', page = 1) {
  return {
      queryKey: ['company-workers', search, status, availability, page],
    queryFn: async () => (await client.get('/company/workers', {
        params: { page, search, status, availability },
    })).data.data,
  };
}

export function companyOrdersQuery(search = '', status = '', page = 1) {
  return {
    queryKey: ['company-orders', search, status, page],
    queryFn: async () => (await client.get('/company/orders', {
      params: { page, search, status },
    })).data.data,
  };
}

export function studentApplicationQuery(id) {
  return {
    queryKey: ['student-application', String(id)],
    queryFn: async () => (await client.get(`/student/applications/${id}`)).data.data,
  };
}

export function studentJobQuery(id) {
  return {
    queryKey: ['student-job', String(id)],
    queryFn: async () => (await client.get(`/student/jobs/${id}`)).data.data,
  };
}

export function studentTaskDetailQuery(id) {
  return {
    queryKey: ['student-task', String(id)],
    queryFn: async () => (await client.get(`/student/tasks/${id}`)).data.data,
  };
}

export function companyApplicationQuery(id) {
  return {
    queryKey: ['company-application', String(id)],
    queryFn: async () => (await client.get(`/company/applications/${id}`)).data.data,
  };
}
