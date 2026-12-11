const request = require('supertest');
const bcrypt = require('bcryptjs');
const { connectTestDB, clearTestDB, closeTestDB } = require('../helpers/db');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Event = require('../../src/models/Event');
const ROLES = require('../../src/constants/roles');
const { signToken } = require('../../src/utils/jwt');

const futureIso = (daysAhead = 5) =>
  new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

const createUserWithToken = async (role = ROLES.USER, emailSuffix = '1') => {
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const user = await User.create({
    name: `${role} user`,
    email: `${role}${emailSuffix}@example.com`,
    passwordHash,
    role,
  });
  return { user, token: signToken(user) };
};

describe('Events CRUD & Search API', () => {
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
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('POST /api/events', () => {
    it('requires authentication and admin role', async () => {
      const payload = {
        eventCode: 'CONF-2026',
        name: 'Craft Conf',
        venue: 'Pune',
        category: 'conference',
        dateTime: futureIso(10),
        ticketPrice: 49900,
        seatsAvailable: 100,
      };

      const unauthRes = await request(app).post('/api/events').send(payload);
      expect(unauthRes.status).toBe(401);

      const userRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(payload);
      expect(userRes.status).toBe(403);
    });

    it('creates an event with normalized uppercase eventCode for admin', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: ' conf-2026 ',
          name: 'Craft Conf',
          venue: 'Pune',
          category: 'conference',
          dateTime: futureIso(10),
          ticketPrice: 49900,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.event.eventCode).toBe('CONF-2026');
      expect(res.body.event.ticketPrice).toBe(49900);
      expect(res.body.event.seatsAvailable).toBe(100);
    });

    it('rejects duplicate eventCode (case-insensitive) even if original event is soft-deleted', async () => {
      const firstRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UNIQUE-01',
          name: 'First Event',
          venue: 'Mumbai',
          category: 'concert',
          dateTime: futureIso(7),
          ticketPrice: 25000,
          seatsAvailable: 50,
        });

      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'unique-01',
          name: 'Second Event',
          venue: 'Delhi',
          category: 'concert',
          dateTime: futureIso(8),
          ticketPrice: 30000,
          seatsAvailable: 50,
        });
      expect(dupRes.status).toBe(409);

      await request(app)
        .delete(`/api/events/${firstRes.body.event._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      const reuseDeletedCodeRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UNIQUE-01',
          name: 'Reused Code Event',
          venue: 'Delhi',
          category: 'concert',
          dateTime: futureIso(9),
          ticketPrice: 30000,
          seatsAvailable: 50,
        });
      expect(reuseDeletedCodeRes.status).toBe(409);
    });
  });

  describe('GET /api/events', () => {
    it('requires authentication and returns only upcoming non-deleted events sorted by dateTime', async () => {
      const unauthRes = await request(app).get('/api/events');
      expect(unauthRes.status).toBe(401);

      await Event.create([
        {
          eventCode: 'PAST-1',
          name: 'Past Event',
          venue: 'Old Hall',
          category: 'other',
          dateTime: new Date(Date.now() - 3600000),
          ticketPrice: 10000,
          seatsAvailable: 20,
        },
        {
          eventCode: 'DEL-1',
          name: 'Deleted Upcoming',
          venue: 'Hall B',
          category: 'sports',
          dateTime: new Date(Date.now() + 7200000),
          ticketPrice: 10000,
          seatsAvailable: 20,
          isDeleted: true,
        },
        {
          eventCode: 'FUT-2',
          name: 'Later Event',
          venue: 'Hall C',
          category: 'concert',
          dateTime: new Date(Date.now() + 5 * 86400000),
          ticketPrice: 20000,
          seatsAvailable: 30,
        },
        {
          eventCode: 'FUT-1',
          name: 'Sooner Event',
          venue: 'Hall A',
          category: 'workshop',
          dateTime: new Date(Date.now() + 2 * 86400000),
          ticketPrice: 15000,
          seatsAvailable: 40,
        },
      ]);

      const res = await request(app).get('/api/events').set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(2);
      expect(res.body.events.map((e) => e.eventCode)).toEqual(['FUT-1', 'FUT-2']);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await Event.create([
        {
          eventCode: 'SRC-1',
          name: 'Rock & Roll (Live) [2026]',
          venue: 'Indiranagar Arena, Bengaluru',
          category: 'concert',
          dateTime: new Date(Date.now() + 3 * 86400000),
          ticketPrice: 50000,
          seatsAvailable: 100,
        },
        {
          eventCode: 'SRC-2',
          name: 'JS Craft Summit',
          venue: 'Hitech City, Hyderabad',
          category: 'conference',
          dateTime: new Date(Date.now() + 10 * 86400000),
          ticketPrice: 120000,
          seatsAvailable: 200,
        },
        {
          eventCode: 'SRC-3',
          name: 'Comedy Theatre Night',
          venue: 'Prithvi Theatre, Mumbai',
          category: 'theatre',
          dateTime: new Date(Date.now() + 6 * 86400000),
          ticketPrice: 30000,
          seatsAvailable: 80,
        },
      ]);
    });

    it('filters literally by name/venue with regex characters escaped, plus category, price, and date range', async () => {
      const literalRes = await request(app)
        .get('/api/events/search')
        .query({ name: '(Live) [2026]' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(literalRes.status).toBe(200);
      expect(literalRes.body.count).toBe(1);
      expect(literalRes.body.events[0].eventCode).toBe('SRC-1');

      const venueRes = await request(app)
        .get('/api/events/search')
        .query({ venue: 'mumbai', category: 'theatre' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(venueRes.status).toBe(200);
      expect(venueRes.body.count).toBe(1);
      expect(venueRes.body.events[0].eventCode).toBe('SRC-3');

      const priceRangeRes = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '40000', maxPrice: '130000' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(priceRangeRes.status).toBe(200);
      expect(priceRangeRes.body.events.map((e) => e.eventCode)).toEqual(['SRC-1', 'SRC-2']);

      const startDate = new Date(Date.now() + 5 * 86400000).toISOString();
      const endDate = new Date(Date.now() + 8 * 86400000).toISOString();
      const dateRangeRes = await request(app)
        .get('/api/events/search')
        .query({ startDate, endDate })
        .set('Authorization', `Bearer ${userToken}`);

      expect(dateRangeRes.status).toBe(200);
      expect(dateRangeRes.body.events.map((e) => e.eventCode)).toEqual(['SRC-3']);
    });

    it('rejects unknown or invalid filters with 400', async () => {
      const unknownRes = await request(app)
        .get('/api/events/search')
        .query({ foo: 'bar' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(unknownRes.status).toBe(400);

      const reversedPriceRes = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '90000', maxPrice: '10000' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(reversedPriceRes.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    it('updates event details for admin, rejects duplicate code, blocks direct seat overwrite, and soft deletes', async () => {
      const eventA = await Event.create({
        eventCode: 'UPD-A',
        name: 'Event A',
        venue: 'Venue A',
        category: 'workshop',
        dateTime: new Date(Date.now() + 4 * 86400000),
        ticketPrice: 25000,
        seatsAvailable: 40,
      });
      await Event.create({
        eventCode: 'UPD-B',
        name: 'Event B',
        venue: 'Venue B',
        category: 'sports',
        dateTime: new Date(Date.now() + 5 * 86400000),
        ticketPrice: 35000,
        seatsAvailable: 40,
      });

      const invalidIdRes = await request(app)
        .put('/api/events/not-an-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'New Name' });
      expect(invalidIdRes.status).toBe(400);

      const seatOverwriteRes = await request(app)
        .put(`/api/events/${eventA._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seatsAvailable: 999 });
      expect(seatOverwriteRes.status).toBe(400);

      const dupCodeRes = await request(app)
        .put(`/api/events/${eventA._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'upd-b' });
      expect(dupCodeRes.status).toBe(409);

      const updateRes = await request(app)
        .put(`/api/events/${eventA._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Event A', ticketPrice: 29900 });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.event.name).toBe('Updated Event A');
      expect(updateRes.body.event.ticketPrice).toBe(29900);

      const deleteRes = await request(app)
        .delete(`/api/events/${eventA._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.event.isDeleted).toBe(true);

      const deleteAgainRes = await request(app)
        .delete(`/api/events/${eventA._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteAgainRes.status).toBe(404);
    });
  });
});
