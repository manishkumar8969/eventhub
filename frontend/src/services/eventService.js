import api from './api';

export const fetchUpcomingEvents = async (signal) => {
  const response = await api.get('/events', { signal });
  return response.data;
};

export const searchEvents = async (params, signal) => {
  const response = await api.get('/events/search', { params, signal });
  return response.data;
};

export const createEvent = async (payload) => {
  const response = await api.post('/events', payload);
  return response.data;
};

export const updateEvent = async (id, payload) => {
  const response = await api.put(`/events/${id}`, payload);
  return response.data;
};

export const deleteEvent = async (id) => {
  const response = await api.delete(`/events/${id}`);
  return response.data;
};

export const addSeatsToEvent = async (id, seats) => {
  const response = await api.post(`/events/${id}/add-seats`, { seats });
  return response.data;
};
