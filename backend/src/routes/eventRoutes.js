const express = require('express');
const eventController = require('../controllers/eventController');
const bookingController = require('../controllers/bookingController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  objectIdParamSchema,
  createEventSchema,
  updateEventSchema,
  searchEventsQuerySchema,
} = require('../validators/eventValidator');
const { bookTicketsSchema, addSeatsSchema } = require('../validators/bookingValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', eventController.listEvents);
router.get('/search', validate(searchEventsQuerySchema, 'query'), eventController.searchEvents);

router.post('/', requireAdmin, validate(createEventSchema), eventController.createEvent);
router.post(
  '/:id/book',
  validate(objectIdParamSchema, 'params'),
  validate(bookTicketsSchema),
  bookingController.bookTickets
);
router.post(
  '/:id/add-seats',
  requireAdmin,
  validate(objectIdParamSchema, 'params'),
  validate(addSeatsSchema),
  bookingController.addSeats
);
router.put(
  '/:id',
  requireAdmin,
  validate(objectIdParamSchema, 'params'),
  validate(updateEventSchema),
  eventController.updateEvent
);
router.delete(
  '/:id',
  requireAdmin,
  validate(objectIdParamSchema, 'params'),
  eventController.deleteEvent
);

module.exports = router;
