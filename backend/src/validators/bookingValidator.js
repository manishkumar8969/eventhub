const { z } = require('zod');
const { EVENT_LIMITS } = require('../constants/eventCategories');

const bookTicketsSchema = z
  .object({
    tickets: z
      .number({ required_error: 'tickets is required' })
      .int('tickets must be a whole number')
      .min(1, 'Must book at least 1 ticket')
      .max(EVENT_LIMITS.MAX_CAPACITY, 'Ticket count exceeds maximum capacity'),
  })
  .strict();

const addSeatsSchema = z
  .object({
    seats: z
      .number({ required_error: 'seats is required' })
      .int('seats must be a whole number')
      .min(1, 'Must add at least 1 seat')
      .max(EVENT_LIMITS.MAX_CAPACITY, 'Seat count exceeds maximum capacity'),
  })
  .strict();

module.exports = {
  bookTicketsSchema,
  addSeatsSchema,
};
