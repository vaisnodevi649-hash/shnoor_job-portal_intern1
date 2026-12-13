import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const errMsg = (e) => e?.response?.data?.message || 'Something went wrong. Please try again.';

export const money = (n, cur = 'INR') =>
  n == null ? '' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur, maximumFractionDigits: 0, notation: n >= 100000 ? 'compact' : 'standard' }).format(n);

export const salary = (j) => {
  if (!j.salaryMin && !j.salaryMax) return 'Salary not disclosed';
  const per = j.employmentType === 'Contract' ? '/month' : '/year';
  return `${money(j.salaryMin, j.currency)} – ${money(j.salaryMax, j.currency)} ${per}`;
};

export const ago = (d) => {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(d).toLocaleDateString();
};

export default api;
