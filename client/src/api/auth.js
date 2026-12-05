import { api } from './client';

export const authApi = {
  me: async () => {
    const { data } = await api.get('/auth/me');
    return data;
  },
  login: async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    return data;
  },
  register: async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return data;
  },
  logout: async () => {
    const { data } = await api.post('/auth/logout');
    return data;
  },
};

export const checkGithubOAuth = async () => {
  try {
    const response = await fetch('/api/auth/github', {
      method: 'GET',
      credentials: 'include',
      redirect: 'manual',
    });

    if (response.status === 503) {
      const payload = await response.json().catch(() => ({}));
      return {
        available: false,
        message: payload.message || 'GitHub sign-in is not configured for this deployment.',
      };
    }

    return { available: true };
  } catch (error) {
    return { available: true };
  }
};
