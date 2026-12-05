import { api } from './client';

export const adminApi = {
  users: async (params) => {
    const { data } = await api.get('/admin/users', { params });
    return data;
  },
  stats: async () => {
    const { data } = await api.get('/admin/stats');
    return data.data;
  },
};
