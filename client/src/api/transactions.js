import { api } from './client';

export const transactionApi = {
  list: async (params) => {
    const { data } = await api.get('/transactions', { params });
    return data;
  },
  get: async (id) => {
    const { data } = await api.get(`/transactions/${id}`);
    return data.data;
  },
  create: async (payload) => {
    const { data } = await api.post('/transactions', payload);
    return data.data;
  },
  update: async (id, payload) => {
    const { data } = await api.patch(`/transactions/${id}`, payload);
    return data.data;
  },
  remove: async (id) => {
    const { data } = await api.delete(`/transactions/${id}`);
    return data;
  },
  exportCsv: async (params) => {
    return api.get('/transactions/export', {
      params,
      responseType: 'blob',
    });
  },
};
