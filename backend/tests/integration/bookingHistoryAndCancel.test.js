const request = require('supertest');
const bcrypt = require('bcryptjs');
const { connectTestDB, clearTestDB, closeTestDB } = require('../helpers/db');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Event = require('../../src/models/Event');
const Booking = require('../../src/models/Booking');
const ROLES = require('../../src/constants/roles');
const BOOKING_STATUS = require('../../src/constants/bookingStatus');
const { signToken } = require('../../src/utils/jwt');

const createUserWithToken = async (role = ROLES.USER, suffix = '1') => {
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const user = await User.create({
    name: `${role} ${suffix}`,
    email: `${role}${suffix}@example.com`,
    passwordHash,
    role,
  });
  return { user, token: signToken(user) };
};

describe('Booking History & Cancellation API', () => {
  let adminToken;
  let userOne;
  let userOneToken;
  let userTwoToken;

  beforeAll(async () => {
    await connectTestDB();
  });

  beforeEach(async () => {
    ({ token: adminToken } = await createUserWithToken(ROLES.ADMIN, '1'));
    ({ user: userOne, token: userOneToken } = await createUserWithToken(ROLES.USER, 'one'));
    ({ token: userTwoToken } = await createUserWithToken(ROLES.USER, 'two'));
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('GET /api/bookings/me', () => {
    it('requires authentication and returns only the caller bookings sorted newest first with populated event', async () => {
      const unauthRes = await request(app).get('/api/bookings/me');
      expect(unauthRes.status).toBe(401);

      const eventA = await Event.create({
        eventCode: 'HIST-A',
        name: 'First Show',
        venue: 'Hall 1',
        category: 'concert',
        dateTime: new Date(Date.now() + 3 * 86400000),
        ticketPrice: 20000,
        seatsAvailable: 50,
      });

      const eventB = await Event.create({
        eventCode: 'HIST-B',
        name: 'Second Show',
        venue: 'Hall 2',
        category: 'theatre',
        dateTime: new Date(Date.now() + 6 * 86400000),
        ticketPrice: 35000,
        seatsAvailable: 50,
      });

      await Booking.create({
        userId: userOne._id,
        eventId: eventA._id,
        tickets: 1,
        unitPrice: 20000,
        totalPrice: 20000,
        bookedAt: new Date(Date.now() - 60000),
      });

      await Booking.create({
        userId: userOne._id,
        eventId: eventB._id,
        tickets: 2,
        unitPrice: 35000,
        totalPrice: 70000,
        bookedAt: new Date(),
      });

      await request(app)
        .post(`/api/events/${eventA._id}/book`)
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ tickets: 3 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(2);
      expect(res.body.bookings.map((b) => b.eventId.eventCode)).toEqual(['HIST-B', 'HIST-A']);
      expect(res.body.bookings[0].eventId.name).toBe('Second Show');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('executes complete lifecycle: create 100 seats @ 49900 -> book 3 -> cancel -> repeat cancel 409 -> add 20 -> 120', async () => {
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'LIFE-100',
          name: 'Lifecycle Summit',
          venue: 'Ahmedabad Convention Center',
          category: 'conference',
          dateTime: new Date(Date.now() + 7 * 86400000).toISOString(),
          ticketPrice: 49900,
          seatsAvailable: 100,
        });
      expect(createRes.status).toBe(201);
      const eventId = createRes.body.event._id;

      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });
      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking.totalPrice).toBe(149700);
      expect((await Event.findById(eventId)).seatsAvailable).toBe(97);

      const bookingId = bookRes.body.booking._id;
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe(BOOKING_STATUS.CANCELLED);
      expect(cancelRes.body.booking.cancelledAt).toBeTruthy();
      expect((await Event.findById(eventId)).seatsAvailable).toBe(100);

      const repeatCancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(repeatCancelRes.status).toBe(409);
      expect((await Event.findById(eventId)).seatsAvailable).toBe(100);

      const addSeatsRes = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 20 });
      expect(addSeatsRes.status).toBe(200);
      expect(addSeatsRes.body.event.seatsAvailable).toBe(120);
      expect((await Event.findById(eventId)).seatsAvailable).toBe(120);

      const deleteAfterCancelRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteAfterCancelRes.status).toBe(200);
    });

    it('rejects non-owner cancellation with 403 and past-event cancellation with 409', async () => {
      const futureEvent = await Event.create({
        eventCode: 'OWN-1',
        name: 'Future Concert',
        venue: 'Mumbai Dome',
        category: 'concert',
        dateTime: new Date(Date.now() + 4 * 86400000),
        ticketPrice: 50000,
        seatsAvailable: 20,
      });

      const bookRes = await request(app)
        .post(`/api/events/${futureEvent._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      const nonOwnerCancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking._id}/cancel`)
        .set('Authorization', `Bearer ${userTwoToken}`);
      expect(nonOwnerCancelRes.status).toBe(403);
      expect((await Event.findById(futureEvent._id)).seatsAvailable).toBe(18);

      await Event.findByIdAndUpdate(futureEvent._id, {
        dateTime: new Date(Date.now() - 60000),
      });

      const pastCancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking._id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(pastCancelRes.status).toBe(409);
      expect((await Booking.findById(bookRes.body.booking._id)).status).toBe(
        BOOKING_STATUS.CONFIRMED
      );
      expect((await Event.findById(futureEvent._id)).seatsAvailable).toBe(18);
    });

    it('restores seats exactly once under concurrent cancellation requests and rolls back on failure', async () => {
      const event = await Event.create({
        eventCode: 'CONC-CAN',
        name: 'Concurrency Gala',
        venue: 'Delhi Hall',
        category: 'theatre',
        dateTime: new Date(Date.now() + 5 * 86400000),
        ticketPrice: 40000,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking._id;
      expect((await Event.findById(event._id)).seatsAvailable).toBe(6);

      const [resA, resB] = await Promise.all([
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userOneToken}`),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userOneToken}`),
      ]);

      const statuses = [resA.status, resB.status].sort();
      expect(statuses).toEqual([200, 409]);
      expect((await Event.findById(event._id)).seatsAvailable).toBe(10);

      const secondBookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });
      jest
        .spyOn(Event, 'findOneAndUpdate')
        .mockRejectedValueOnce(new Error('Simulated seat restore failure'));

      const rollbackRes = await request(app)
        .post(`/api/bookings/${secondBookRes.body.booking._id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(rollbackRes.status).toBe(500);
      const rolledBackBooking = await Booking.findById(secondBookRes.body.booking._id);
      expect(rolledBackBooking.status).toBe(BOOKING_STATUS.CONFIRMED);
      expect(rolledBackBooking.cancelledAt).toBeNull();
      expect((await Event.findById(event._id)).seatsAvailable).toBe(7);
    });
  });
});
