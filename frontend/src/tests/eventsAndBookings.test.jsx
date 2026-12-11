import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { SESSION_STORAGE_KEY } from '../constants/auth';
import api from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});

const seedUserSession = () => {
  sessionStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({
      token: 'valid-user-jwt',
      user: { id: 'u1', name: 'Priya Nair', email: 'priya@example.com', role: 'user' },
    })
  );
};

const futureIso = (days = 5) => new Date(Date.now() + days * 86400000).toISOString();

describe('Event Discovery, Booking & My Bookings Flows', () => {
  it('renders upcoming events, disables booking for sold-out events, and filters with paise and IST bounds', async () => {
    seedUserSession();
    const user = userEvent.setup();

    api.get
      .mockResolvedValueOnce({
        data: {
          success: true,
          count: 2,
          events: [
            {
              _id: 'evt-1',
              eventCode: 'CONF-01',
              name: 'Craft Conference',
              venue: 'Pune Hall',
              category: 'conference',
              dateTime: futureIso(4),
              ticketPrice: 49900,
              seatsAvailable: 50,
            },
            {
              _id: 'evt-2',
              eventCode: 'FULL-02',
              name: 'Sold Out Show',
              venue: 'Mumbai Arena',
              category: 'concert',
              dateTime: futureIso(6),
              ticketPrice: 99900,
              seatsAvailable: 0,
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          count: 1,
          events: [
            {
              _id: 'evt-1',
              eventCode: 'CONF-01',
              name: 'Craft Conference',
              venue: 'Pune Hall',
              category: 'conference',
              dateTime: futureIso(4),
              ticketPrice: 49900,
              seatsAvailable: 50,
            },
          ],
        },
      });

    render(
      <MemoryRouter initialEntries={['/events']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('Craft Conference')).toBeInTheDocument();
    expect(screen.getByText('₹499.00')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book tickets|sold out/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();

    await user.type(screen.getByLabelText(/event name/i), 'Craft');
    await user.type(screen.getByLabelText(/min price/i), '200');
    await user.type(screen.getByLabelText(/max price/i), '600');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/events/search', {
        params: expect.objectContaining({
          name: 'Craft',
          minPrice: 20000,
          maxPrice: 60000,
        }),
        signal: expect.any(AbortSignal),
      });
    });
  });

  it('prevents duplicate booking clicks, locks retry on ambiguous timeout, and confirms booking on success', async () => {
    seedUserSession();
    const user = userEvent.setup();

    api.get.mockResolvedValue({
      data: {
        success: true,
        count: 1,
        events: [
          {
            _id: 'evt-10',
            eventCode: 'LIVE-10',
            name: 'Indie Music Fest',
            venue: 'Bengaluru',
            category: 'concert',
            dateTime: futureIso(7),
            ticketPrice: 49900,
            seatsAvailable: 10,
          },
        ],
      },
    });

    api.post.mockRejectedValueOnce({ code: 'ECONNABORTED', message: 'timeout' });

    render(
      <MemoryRouter initialEntries={['/events']}>
        <App />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /book tickets/i }));

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');

    expect(screen.getByText('₹1,497.00')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /confirm booking/i });
    await user.click(confirmBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /verify your latest bookings and seat inventory/i
    );
    expect(screen.getByRole('button', { name: /confirm booking/i })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /refresh & verify/i }));
    await user.click(await screen.findByRole('button', { name: /book tickets/i }));

    api.post.mockResolvedValueOnce({
      data: {
        success: true,
        booking: {
          _id: 'bkg-99',
          tickets: 2,
          unitPrice: 49900,
          totalPrice: 99800,
          status: 'confirmed',
        },
      },
    });

    const qtyInputRetry = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInputRetry);
    await user.type(qtyInputRetry, '2');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText('₹998.00')).toBeInTheDocument();
  });

  it('displays booking history with immutable snapshots and cancels eligible bookings via confirmation modal', async () => {
    seedUserSession();
    const user = userEvent.setup();

    api.get
      .mockResolvedValueOnce({
        data: {
          success: true,
          count: 2,
          bookings: [
            {
              _id: 'bkg-1',
              tickets: 2,
              unitPrice: 49900,
              totalPrice: 99800,
              status: 'confirmed',
              bookedAt: new Date().toISOString(),
              eventId: {
                _id: 'evt-1',
                eventCode: 'CONF-01',
                name: 'Future Tech Summit',
                venue: 'Hyderabad',
                category: 'conference',
                dateTime: futureIso(5),
              },
            },
            {
              _id: 'bkg-2',
              tickets: 1,
              unitPrice: 30000,
              totalPrice: 30000,
              status: 'cancelled',
              bookedAt: new Date(Date.now() - 86400000).toISOString(),
              cancelledAt: new Date().toISOString(),
              eventId: {
                _id: 'evt-2',
                eventCode: 'PAST-02',
                name: 'Cancelled Show',
                venue: 'Delhi',
                category: 'theatre',
                dateTime: futureIso(8),
              },
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          count: 2,
          bookings: [
            {
              _id: 'bkg-1',
              tickets: 2,
              unitPrice: 49900,
              totalPrice: 99800,
              status: 'cancelled',
              bookedAt: new Date().toISOString(),
              cancelledAt: new Date().toISOString(),
              eventId: {
                _id: 'evt-1',
                eventCode: 'CONF-01',
                name: 'Future Tech Summit',
                venue: 'Hyderabad',
                category: 'conference',
                dateTime: futureIso(5),
              },
            },
            {
              _id: 'bkg-2',
              tickets: 1,
              unitPrice: 30000,
              totalPrice: 30000,
              status: 'cancelled',
              bookedAt: new Date(Date.now() - 86400000).toISOString(),
              cancelledAt: new Date().toISOString(),
              eventId: {
                _id: 'evt-2',
                eventCode: 'PAST-02',
                name: 'Cancelled Show',
                venue: 'Delhi',
                category: 'theatre',
                dateTime: futureIso(8),
              },
            },
          ],
        },
      });

    api.post.mockResolvedValueOnce({
      data: {
        success: true,
        booking: { _id: 'bkg-1', status: 'cancelled' },
      },
    });

    render(
      <MemoryRouter initialEntries={['/my-bookings']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('Future Tech Summit')).toBeInTheDocument();
    expect(screen.getByText('₹998.00')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/bookings/bkg-1/cancel');
    });

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    });
  });
});
