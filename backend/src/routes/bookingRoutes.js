const express = require('express');
const bookingController = require('../controllers/bookingController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { objectIdParamSchema } = require('../validators/eventValidator');

const router = express.Router();

router.use(authenticate);

router.get('/me', bookingController.getMyBookings);
router.post(
  '/:id/cancel',
  validate(objectIdParamSchema, 'params'),
  bookingController.cancelBooking
);

module.exports = router;
