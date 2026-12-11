import api from './api';

export const bookEventTickets = async (eventId, tickets) => {
  const response = await api.post(`/events/${eventId}/book`, { tickets });
  return response.data;
};

export const fetchMyBookings = async (signal) => {
  const response = await api.get('/bookings/me', { signal });
  return response.data;
};

export const cancelBookingRequest = async (bookingId) => {
  const response = await api.post(`/bookings/${bookingId}/cancel`);
  return response.data;
};
