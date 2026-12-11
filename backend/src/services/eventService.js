const Event = require('../models/Event');
const Booking = require('../models/Booking');
const BOOKING_STATUS = require('../constants/bookingStatus');
const AppError = require('../utils/AppError');
const { escapeRegex } = require('../utils/regex');
const { runInTransaction } = require('../utils/transaction');

const createEvent = async (payload) => {
  const existing = await Event.findOne({ eventCode: payload.eventCode });
  if (existing) {
    throw new AppError('Event code already exists', 409);
  }

  try {
    return await Event.create(payload);
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError('Event code already exists', 409);
    }
    throw err;
  }
};

const listUpcomingEvents = async () => {
  const now = new Date();
  return Event.find({
    isDeleted: false,
    dateTime: { $gt: now },
  }).sort({ dateTime: 1, _id: 1 });
};

const searchEvents = async (filters) => {
  const now = new Date();
  const query = {
    isDeleted: false,
  };

  if (filters.name) {
    query.name = new RegExp(escapeRegex(filters.name), 'i');
  }
  if (filters.venue) {
    query.venue = new RegExp(escapeRegex(filters.venue), 'i');
  }
  if (filters.category) {
    query.category = filters.category;
  }

  const dateFilter = { $gt: now };
  if (filters.startDate && filters.startDate > now) {
    dateFilter.$gte = filters.startDate;
  }
  if (filters.endDate) {
    dateFilter.$lte = filters.endDate;
  }
  query.dateTime = dateFilter;

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    query.ticketPrice = {};
    if (filters.minPrice !== undefined) {
      query.ticketPrice.$gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      query.ticketPrice.$lte = filters.maxPrice;
    }
  }

  return Event.find(query).sort({ dateTime: 1, _id: 1 });
};

const updateEvent = async (eventId, updates) => {
  return runInTransaction(async (session) => {
    const event = await Event.findOne({ _id: eventId, isDeleted: false }).session(session);
    if (!event) {
      throw new AppError('Event not found', 404);
    }

    if (updates.dateTime !== undefined && updates.dateTime.getTime() !== event.dateTime.getTime()) {
      const hasConfirmedBookings = await Booking.exists({
        eventId,
        status: BOOKING_STATUS.CONFIRMED,
      }).session(session);
      if (hasConfirmedBookings) {
        throw new AppError('Cannot reschedule an event with active confirmed bookings', 409);
      }
    }

    if (updates.eventCode && updates.eventCode !== event.eventCode) {
      const duplicate = await Event.findOne({
        eventCode: updates.eventCode,
        _id: { $ne: eventId },
      }).session(session);
      if (duplicate) {
        throw new AppError('Event code already exists', 409);
      }
    }

    Object.assign(event, updates);

    try {
      await event.save({ session });
      return event;
    } catch (err) {
      if (err.code === 11000) {
        throw new AppError('Event code already exists', 409);
      }
      throw err;
    }
  });
};

const deleteEvent = async (eventId) => {
  return runInTransaction(async (session) => {
    const event = await Event.findOne({ _id: eventId, isDeleted: false }).session(session);
    if (!event) {
      throw new AppError('Event not found', 404);
    }

    const hasConfirmedBookings = await Booking.exists({
      eventId,
      status: BOOKING_STATUS.CONFIRMED,
    }).session(session);
    if (hasConfirmedBookings) {
      throw new AppError('Cannot delete an event with active confirmed bookings', 409);
    }

    event.isDeleted = true;
    await event.save({ session });
    return event;
  });
};

module.exports = {
  createEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
  deleteEvent,
};
