import { api } from './client';

export const analyticsApi = {
  summary: async (params) => {
    const { data } = await api.get('/analytics/summary', { params });
    return data.data;
  },
  trends: async (params) => {
    const { data } = await api.get('/analytics/trends', { params });
    return data.data;
  },
  categories: async (params) => {
    const { data } = await api.get('/analytics/categories', { params });
    return data.data;
  },
  budgets: async (params) => {
    const { data } = await api.get('/analytics/budgets', { params });
    return data.data;
  },
  recent: async (params) => {
    const { data } = await api.get('/analytics/recent', { params });
    return data.data;
  },
};
