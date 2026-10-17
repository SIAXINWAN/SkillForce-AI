export function parseApiError(err) {
  const data = err.response?.data;
  return {
    message: data?.message || err.message || 'Something went wrong',
    errors: data?.errors || {},
  };
}