const mongoose = require('mongoose');
const Event = require('../models/Event');
const Booking = require('../models/Booking');
const BOOKING_STATUS = require('../constants/bookingStatus');
const { EVENT_LIMITS } = require('../constants/eventCategories');
const AppError = require('../utils/AppError');
const { runInTransaction } = require('../utils/transaction');

const bookTickets = async (userId, eventId, tickets) => {
  return runInTransaction(async (session) => {
    const now = new Date();
    const existingEvent = await Event.findOne({ _id: eventId, isDeleted: false }).session(session);
    if (!existingEvent) {
      throw new AppError('Event not found', 404);
    }

    if (existingEvent.dateTime <= now) {
      throw new AppError('Cannot book tickets for a past or started event', 409);
    }

    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        isDeleted: false,
        dateTime: { $gt: now },
        seatsAvailable: { $gte: tickets },
      },
      { $inc: { seatsAvailable: -tickets } },
      { new: true, session }
    );

    if (!updatedEvent) {
      const message =
        existingEvent.seatsAvailable === 0
          ? 'Event is sold out'
          : 'Not enough seats available for this booking';
      throw new AppError(message, 409);
    }

    const unitPrice = updatedEvent.ticketPrice;
    const totalPrice = unitPrice * tickets;
    if (!Number.isSafeInteger(totalPrice)) {
      throw new AppError('Calculated booking total exceeds safe integer limit', 400);
    }

    const [booking] = await Booking.create(
      [
        {
          userId,
          eventId: updatedEvent._id,
          tickets,
          unitPrice,
          totalPrice,
          bookedAt: now,
          status: BOOKING_STATUS.CONFIRMED,
        },
      ],
      { session }
    );

    return booking;
  });
};

const addSeatsToEvent = async (eventId, seats) => {
  return runInTransaction(async (session) => {
    const now = new Date();
    const event = await Event.findOne({ _id: eventId, isDeleted: false }).session(session);
    if (!event) {
      throw new AppError('Event not found', 404);
    }

    if (event.dateTime <= now) {
      throw new AppError('Cannot add seats to a past or started event', 409);
    }

    const [confirmedAgg] = await Booking.aggregate([
      {
        $match: {
          eventId: new mongoose.Types.ObjectId(eventId),
          status: BOOKING_STATUS.CONFIRMED,
        },
      },
      {
        $group: {
          _id: null,
          totalConfirmed: { $sum: '$tickets' },
        },
      },
    ]).session(session);

    const confirmedTickets = confirmedAgg ? confirmedAgg.totalConfirmed : 0;
    const projectedTotalCapacity = event.seatsAvailable + confirmedTickets + seats;

    if (
      !Number.isSafeInteger(projectedTotalCapacity) ||
      projectedTotalCapacity > EVENT_LIMITS.MAX_CAPACITY
    ) {
      throw new AppError(
        `Adding ${seats} seats would exceed maximum event capacity (${EVENT_LIMITS.MAX_CAPACITY})`,
        409
      );
    }

    event.seatsAvailable += seats;
    await event.save({ session });
    return event;
  });
};

module.exports = {
  bookTickets,
  addSeatsToEvent,
};
