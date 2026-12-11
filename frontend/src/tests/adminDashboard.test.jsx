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

const seedAdminSession = () => {
  sessionStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({
      token: 'valid-admin-jwt',
      user: { id: 'admin-1', name: 'Admin User', email: 'admin@example.com', role: 'admin' },
    })
  );
};

const futureIso = (days = 7) => new Date(Date.now() + days * 86400000).toISOString();

describe('Admin Dashboard UI', () => {
  it('allows admin to create an event, edit without direct seat overwrite, add seats, and handle delete conflicts', async () => {
    seedAdminSession();
    const user = userEvent.setup();

    const initialEvent = {
      _id: 'evt-1',
      eventCode: 'TECH-01',
      name: 'Craft Summit',
      venue: 'Pune Hall',
      category: 'conference',
      dateTime: futureIso(10),
      ticketPrice: 49900,
      seatsAvailable: 100,
    };

    api.get.mockResolvedValue({
      data: { success: true, count: 1, events: [initialEvent] },
    });

    api.post
      .mockResolvedValueOnce({
        data: { success: true, event: { ...initialEvent, _id: 'evt-2', eventCode: 'NEW-26' } },
      })
      .mockResolvedValueOnce({
        data: { success: true, event: { ...initialEvent, seatsAvailable: 120 } },
      });

    api.put.mockResolvedValueOnce({
      data: { success: true, event: { ...initialEvent, name: 'Craft Summit Pro' } },
    });

    api.delete.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Cannot delete an event with active confirmed bookings' },
      },
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('Craft Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'NEW-26');
    await user.type(screen.getByLabelText(/event name/i), 'New Live Event');
    await user.type(screen.getByLabelText(/venue/i), 'Mumbai Arena');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/date & time/i), '2026-12-25T18:30');
    await user.type(screen.getByLabelText(/ticket price/i), '499');
    await user.type(screen.getByLabelText(/initial seats/i), '100');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/events', {
        eventCode: 'NEW-26',
        name: 'New Live Event',
        venue: 'Mumbai Arena',
        category: 'concert',
        dateTime: '2026-12-25T18:30:00+05:30',
        ticketPrice: 49900,
        seatsAvailable: 100,
      });
    });

    await user.click(screen.getByRole('button', { name: /edit/i }));
    expect(screen.queryByLabelText(/seats available/i)).not.toBeInTheDocument();

    const editNameInput = screen.getByLabelText(/event name/i);
    await user.clear(editNameInput);
    await user.type(editNameInput, 'Craft Summit Pro');
    await user.click(screen.getByRole('button', { name: /update event/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        '/events/evt-1',
        expect.not.objectContaining({ seatsAvailable: expect.anything() })
      );
    });

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const seatsInput = screen.getByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '20');
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/events/evt-1/add-seats', { seats: 20 });
    });

    await user.click(screen.getByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot delete an event with active confirmed bookings/i
    );
  });
});
