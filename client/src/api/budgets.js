import { api } from './client';

export const budgetApi = {
  list: async (params) => {
    const { data } = await api.get('/budgets', { params });
    return data;
  },
  get: async (id) => {
    const { data } = await api.get(`/budgets/${id}`);
    return data.data;
  },
  create: async (payload) => {
    const { data } = await api.post('/budgets', payload);
    return data.data;
  },
  update: async (id, payload) => {
    const { data } = await api.patch(`/budgets/${id}`, payload);
    return data.data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/budgets/${id}`);
    return data;
  },
};
