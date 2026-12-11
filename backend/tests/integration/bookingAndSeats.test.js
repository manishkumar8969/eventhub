const request = require('supertest');
const bcrypt = require('bcryptjs');
const { connectTestDB, clearTestDB, closeTestDB } = require('../helpers/db');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Event = require('../../src/models/Event');
const Booking = require('../../src/models/Booking');
const ROLES = require('../../src/constants/roles');
const { EVENT_LIMITS } = require('../../src/constants/eventCategories');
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

const createUpcomingEvent = async (overrides = {}) => {
  return Event.create({
    eventCode: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    name: 'Incubyte Craft Meetup',
    venue: 'Bengaluru Arena',
    category: 'conference',
    dateTime: new Date(Date.now() + 5 * 86400000),
    ticketPrice: 49900,
    seatsAvailable: 100,
    ...overrides,
  });
};

describe('Booking, Seat Management & Event Conflict Guards', () => {
  let adminToken;
  let userToken;

  beforeAll(async () => {
    await connectTestDB();
  });

  beforeEach(async () => {
    ({ token: adminToken } = await createUserWithToken(ROLES.ADMIN, '1'));
    ({ token: userToken } = await createUserWithToken(ROLES.USER, '1'));
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets atomically, stores price snapshot, and preserves snapshot after event price update', async () => {
      const event = await createUpcomingEvent({ ticketPrice: 49900, seatsAvailable: 100 });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.success).toBe(true);
      expect(bookRes.body.booking.tickets).toBe(3);
      expect(bookRes.body.booking.unitPrice).toBe(49900);
      expect(bookRes.body.booking.totalPrice).toBe(149700);
      expect(bookRes.body.booking.status).toBe('confirmed');

      const refreshedEvent = await Event.findById(event._id);
      expect(refreshedEvent.seatsAvailable).toBe(97);

      await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 79900 });

      const storedBooking = await Booking.findById(bookRes.body.booking._id);
      expect(storedBooking.unitPrice).toBe(49900);
      expect(storedBooking.totalPrice).toBe(149700);
    });

    it('rejects insufficient seats, sold-out events, past events, and deleted events without mutating seats', async () => {
      const lowSeatEvent = await createUpcomingEvent({ seatsAvailable: 2 });
      const soldOutEvent = await createUpcomingEvent({ seatsAvailable: 0 });
      const pastEvent = await createUpcomingEvent({
        dateTime: new Date(Date.now() - 3600000),
        seatsAvailable: 10,
      });
      const deletedEvent = await createUpcomingEvent({ isDeleted: true, seatsAvailable: 10 });

      const overRes = await request(app)
        .post(`/api/events/${lowSeatEvent._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });
      expect(overRes.status).toBe(409);
      expect((await Event.findById(lowSeatEvent._id)).seatsAvailable).toBe(2);

      const soldOutRes = await request(app)
        .post(`/api/events/${soldOutEvent._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(soldOutRes.status).toBe(409);

      const pastRes = await request(app)
        .post(`/api/events/${pastEvent._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(pastRes.status).toBe(409);

      const delRes = await request(app)
        .post(`/api/events/${deletedEvent._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(delRes.status).toBe(404);
    });

    it('rolls back seat decrement if booking creation fails inside transaction', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 25 });
      jest.spyOn(Booking, 'create').mockRejectedValueOnce(new Error('Simulated DB failure'));

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 5 });

      expect(res.status).toBe(500);
      const afterEvent = await Event.findById(event._id);
      expect(afterEvent.seatsAvailable).toBe(25);
      expect(await Booking.countDocuments({ eventId: event._id })).toBe(0);
    });

    it('prevents overbooking under concurrent booking requests', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 5, ticketPrice: 10000 });
      const users = await Promise.all(
        [2, 3, 4, 5, 6].map((idx) => createUserWithToken(ROLES.USER, `conc${idx}`))
      );

      const responses = await Promise.all(
        users.map(({ token }) =>
          request(app)
            .post(`/api/events/${event._id}/book`)
            .set('Authorization', `Bearer ${token}`)
            .send({ tickets: 2 })
        )
      );

      const successes = responses.filter((r) => r.status === 201);
      const conflicts = responses.filter((r) => r.status === 409);

      expect(successes.length).toBe(2);
      expect(conflicts.length).toBe(3);

      const finalEvent = await Event.findById(event._id);
      expect(finalEvent.seatsAvailable).toBe(1);
      expect(await Booking.countDocuments({ eventId: event._id, status: 'confirmed' })).toBe(2);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('adds seats for admin, blocks non-admin, and enforces total capacity cap', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 100 });

      const userForbidden = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 20 });
      expect(userForbidden.status).toBe(403);

      const addRes = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 20 });
      expect(addRes.status).toBe(200);
      expect(addRes.body.event.seatsAvailable).toBe(120);

      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 10 });

      const exceedCapRes = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: EVENT_LIMITS.MAX_CAPACITY - 110 });
      expect(exceedCapRes.status).toBe(409);
    });
  });

  describe('Event deletion and date reschedule conflict guards', () => {
    it('rejects deleting or rescheduling an event with active confirmed bookings, while allowing non-date updates', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 50 });
      await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      const deleteConflictRes = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteConflictRes.status).toBe(409);

      const rescheduleConflictRes = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: new Date(Date.now() + 20 * 86400000).toISOString() });
      expect(rescheduleConflictRes.status).toBe(409);

      const renameAllowedRes = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Renamed Active Event' });
      expect(renameAllowedRes.status).toBe(200);
      expect(renameAllowedRes.body.event.name).toBe('Renamed Active Event');
    });
  });
});
