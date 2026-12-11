const AppError = require('../../src/utils/AppError');

describe('AppError', () => {
  it('sets message, statusCode, isOperational, and optional validation errors', () => {
    const details = [{ field: 'email', message: 'Invalid email' }];
    const err = new AppError('Validation failed', 400, details);

    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe('Validation failed');
    expect(err.statusCode).toBe(400);
    expect(err.isOperational).toBe(true);
    expect(err.errors).toEqual(details);
  });

  it('defaults statusCode to 500 and omits errors when not provided', () => {
    const err = new AppError('Something went wrong');

    expect(err.statusCode).toBe(500);
    expect(err.errors).toBeUndefined();
    expect(err.isOperational).toBe(true);
  });
});
