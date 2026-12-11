const mongoose = require('mongoose');
const { z } = require('zod');
const { EVENT_CATEGORIES, EVENT_LIMITS } = require('../constants/eventCategories');

const objectIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid event id'),
});

const futureIsoDateSchema = z
  .string({ required_error: 'Event dateTime is required' })
  .datetime({ offset: true, message: 'dateTime must be a valid ISO-8601 datetime with timezone' })
  .transform((val) => new Date(val))
  .refine((date) => date.getTime() > Date.now(), 'Event dateTime must be in the future');

const createEventSchema = z
  .object({
    eventCode: z
      .string({ required_error: 'eventCode is required' })
      .trim()
      .toUpperCase()
      .min(2, 'eventCode must be at least 2 characters')
      .max(40, 'eventCode cannot exceed 40 characters'),
    name: z
      .string({ required_error: 'name is required' })
      .trim()
      .min(2, 'name must be at least 2 characters')
      .max(150, 'name cannot exceed 150 characters'),
    venue: z
      .string({ required_error: 'venue is required' })
      .trim()
      .min(2, 'venue must be at least 2 characters')
      .max(200, 'venue cannot exceed 200 characters'),
    category: z.enum(EVENT_CATEGORIES, {
      errorMap: () => ({
        message: `category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
      }),
    }),
    dateTime: futureIsoDateSchema,
    ticketPrice: z
      .number({ required_error: 'ticketPrice is required' })
      .int('ticketPrice must be an integer in paise')
      .min(0, 'ticketPrice cannot be negative')
      .max(EVENT_LIMITS.MAX_PRICE_PAISE, 'ticketPrice exceeds allowed limit'),
    seatsAvailable: z
      .number({ required_error: 'seatsAvailable is required' })
      .int('seatsAvailable must be a whole number')
      .min(0, 'seatsAvailable cannot be negative')
      .max(EVENT_LIMITS.MAX_CAPACITY, 'seatsAvailable exceeds capacity limit'),
  })
  .strict();

const updateEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, 'eventCode must be at least 2 characters')
      .max(40, 'eventCode cannot exceed 40 characters')
      .optional(),
    name: z
      .string()
      .trim()
      .min(2, 'name must be at least 2 characters')
      .max(150, 'name cannot exceed 150 characters')
      .optional(),
    venue: z
      .string()
      .trim()
      .min(2, 'venue must be at least 2 characters')
      .max(200, 'venue cannot exceed 200 characters')
      .optional(),
    category: z
      .enum(EVENT_CATEGORIES, {
        errorMap: () => ({
          message: `category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
        }),
      })
      .optional(),
    dateTime: futureIsoDateSchema.optional(),
    ticketPrice: z
      .number()
      .int('ticketPrice must be an integer in paise')
      .min(0, 'ticketPrice cannot be negative')
      .max(EVENT_LIMITS.MAX_PRICE_PAISE, 'ticketPrice exceeds allowed limit')
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });

const nonNegativeIntQuerySchema = z
  .string()
  .regex(/^\d+$/, 'Price filter must be a non-negative integer in paise')
  .transform((val) => Number(val))
  .refine(
    (num) => Number.isSafeInteger(num) && num <= EVENT_LIMITS.MAX_PRICE_PAISE,
    'Price filter exceeds allowed limit'
  );

const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1, 'name filter cannot be empty').max(150).optional(),
    venue: z.string().trim().min(1, 'venue filter cannot be empty').max(200).optional(),
    category: z
      .enum(EVENT_CATEGORIES, {
        errorMap: () => ({
          message: `category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
        }),
      })
      .optional(),
    startDate: z
      .string()
      .datetime({ offset: true, message: 'startDate must be a valid ISO-8601 datetime' })
      .transform((val) => new Date(val))
      .optional(),
    endDate: z
      .string()
      .datetime({ offset: true, message: 'endDate must be a valid ISO-8601 datetime' })
      .transform((val) => new Date(val))
      .optional(),
    minPrice: nonNegativeIntQuerySchema.optional(),
    maxPrice: nonNegativeIntQuerySchema.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be later than endDate',
      });
    }
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot exceed maxPrice',
      });
    }
  });

module.exports = {
  objectIdParamSchema,
  createEventSchema,
  updateEventSchema,
  searchEventsQuerySchema,
};
