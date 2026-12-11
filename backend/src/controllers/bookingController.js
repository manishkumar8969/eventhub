const bookingService = require('../services/bookingService');

const bookTickets = async (req, res, next) => {
  try {
    const booking = await bookingService.bookTickets(req.user.id, req.params.id, req.body.tickets);
    res.status(201).json({
      success: true,
      message: 'Booking confirmed',
      booking,
    });
  } catch (err) {
    next(err);
  }
};

const addSeats = async (req, res, next) => {
  try {
    const event = await bookingService.addSeatsToEvent(req.params.id, req.body.seats);
    res.status(200).json({
      success: true,
      message: 'Seats added successfully',
      event,
    });
  } catch (err) {
    next(err);
  }
};

const getMyBookings = async (req, res, next) => {
  try {
    const bookings = await bookingService.getMyBookings(req.user.id);
    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (err) {
    next(err);
  }
};

const cancelBooking = async (req, res, next) => {
  try {
    const booking = await bookingService.cancelBooking(req.user.id, req.params.id);
    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully',
      booking,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  bookTickets,
  addSeats,
  getMyBookings,
  cancelBooking,
};
