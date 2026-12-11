const mongoose = require('mongoose');
const { EVENT_CATEGORIES, EVENT_LIMITS } = require('../constants/eventCategories');

const safeIntegerValidator = {
  validator: Number.isSafeInteger,
  message: '{PATH} must be a safe integer',
};

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 40,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200,
    },
    category: {
      type: String,
      required: true,
      enum: EVENT_CATEGORIES,
    },
    dateTime: {
      type: Date,
      required: true,
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
      max: EVENT_LIMITS.MAX_PRICE_PAISE,
      validate: safeIntegerValidator,
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
      max: EVENT_LIMITS.MAX_CAPACITY,
      validate: safeIntegerValidator,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      required: true,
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

eventSchema.index({ isDeleted: 1, dateTime: 1, _id: 1 });
eventSchema.index({ isDeleted: 1, category: 1, dateTime: 1 });

const Event = mongoose.model('Event', eventSchema);

module.exports = Event;
