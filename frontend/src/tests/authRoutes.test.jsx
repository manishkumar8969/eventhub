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
      post: vi.fn(),
      get: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});

describe('AuthProvider, Route Guards & Auth Pages', () => {
  it('renders landing page publicly on /', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: /discover & book live events/i })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /sign in/i }).length).toBeGreaterThanOrEqual(1);
  });

  it('redirects unauthenticated users from /events to /login', () => {
    render(
      <MemoryRouter initialEntries={['/events']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /sign in to eventhub/i })).toBeInTheDocument();
  });

  it('redirects non-admin authenticated user from /admin to /forbidden', () => {
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        token: 'user-jwt',
        user: { id: 'u1', name: 'Priya', email: 'priya@example.com', role: 'user' },
      })
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });

  it('logs in user, persists eventhub_session in sessionStorage, and navigates to /events', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: {
        success: true,
        token: 'jwt-123',
        user: { id: 'u1', name: 'Aarav', email: 'aarav@example.com', role: 'user' },
      },
    });
    api.get.mockResolvedValueOnce({ data: { success: true, count: 0, events: [] } });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/auth/login',
        { email: 'aarav@example.com', password: 'Password123!' },
        { skipAuth: true }
      );
    });

    const saved = JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY));
    expect(saved.token).toBe('jwt-123');
    expect(saved.user.email).toBe('aarav@example.com');
  });

  it('registers user via /register and stores eventhub_session', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({
      data: {
        success: true,
        token: 'reg-jwt',
        user: { id: 'u2', name: 'Diya Sen', email: 'diya@example.com', role: 'user' },
      },
    });
    api.get.mockResolvedValueOnce({ data: { success: true, count: 0, events: [] } });

    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Diya Sen');
    await user.type(screen.getByLabelText(/email address/i), 'diya@example.com');
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/auth/register',
        { name: 'Diya Sen', email: 'diya@example.com', password: 'StrongPass123' },
        { skipAuth: true }
      );
    });

    const saved = JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY));
    expect(saved.token).toBe('reg-jwt');
  });

  it('clears session and redirects on eventhub:unauthorized event', async () => {
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        token: 'expired-jwt',
        user: { id: 'u1', name: 'Priya', email: 'priya@example.com', role: 'user' },
      })
    );
    api.get.mockResolvedValueOnce({ data: { success: true, count: 0, events: [] } });

    render(
      <MemoryRouter initialEntries={['/events']}>
        <App />
      </MemoryRouter>
    );

    window.dispatchEvent(new CustomEvent('eventhub:unauthorized'));

    await waitFor(() => {
      expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
      expect(screen.getByRole('heading', { name: /sign in to eventhub/i })).toBeInTheDocument();
    });
  });

  it('renders 404 page for unknown paths', () => {
    render(
      <MemoryRouter initialEntries={['/missing-route']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
