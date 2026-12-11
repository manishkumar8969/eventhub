const mongoose = require('mongoose');
const BOOKING_STATUS = require('../constants/bookingStatus');
const { EVENT_LIMITS } = require('../constants/eventCategories');

const safeIntegerValidator = {
  validator: Number.isSafeInteger,
  message: '{PATH} must be a safe integer',
};

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      immutable: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
      max: EVENT_LIMITS.MAX_CAPACITY,
      immutable: true,
      validate: safeIntegerValidator,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
      max: EVENT_LIMITS.MAX_PRICE_PAISE,
      immutable: true,
      validate: safeIntegerValidator,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
      immutable: true,
      validate: safeIntegerValidator,
    },
    bookedAt: {
      type: Date,
      default: Date.now,
      required: true,
      immutable: true,
    },
    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.CONFIRMED,
      required: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

bookingSchema.index({ userId: 1, bookedAt: -1 });
bookingSchema.index({ eventId: 1, status: 1 });

const Booking = mongoose.model('Booking', bookingSchema);

module.exports = Booking;
