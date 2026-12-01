import client from '../api/client';

export const companyJobQuery = (id) => ({
  queryKey: ['company-job', String(id)],
  queryFn: async () => (await client.get(`/company/jobs/${id}`)).data.data,
  staleTime: 30_000,
});

export const companyAssessmentModulesQuery = () => ({
  queryKey: ['company-assessment-modules'],
  queryFn: async () => (await client.get('/company/assessment-modules')).data.data || [],
  staleTime: 60_000,
});
