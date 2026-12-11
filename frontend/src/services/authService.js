import api from './api';

export const loginRequest = async (credentials) => {
  const response = await api.post('/auth/login', credentials, { skipAuth: true });
  return response.data;
};

export const registerRequest = async (payload) => {
  const response = await api.post('/auth/register', payload, { skipAuth: true });
  return response.data;
};
