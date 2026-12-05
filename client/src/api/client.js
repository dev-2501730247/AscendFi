import axios from 'axios';

export const UNAUTHORIZED_EVENT = 'ascendfi:unauthorized';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 20000,
  headers: {
    Accept: 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }

    return Promise.reject(error);
  }
);

export const getApiError = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error?.code === 'ERR_NETWORK') {
    return 'We could not reach the AscendFi API. Check that the backend is running.';
  }

  const firstValidationError = error?.response?.data?.errors?.[0];

  if (firstValidationError?.msg) {
    return firstValidationError.msg;
  }

  return error?.response?.data?.message || fallback;
};
