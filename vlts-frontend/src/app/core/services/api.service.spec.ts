import { HttpErrorResponse } from '@angular/common/http';
import { extractApiError } from './api.service';

describe('extractApiError', () => {
  it('converts Pydantic regex/length 422 validation errors into user-friendly text', () => {
    const err = new HttpErrorResponse({
      status: 422,
      error: {
        detail: [
          {
            loc: ['body', 'email'],
            msg: "String should match pattern '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$'",
          },
          {
            loc: ['body', 'password'],
            msg: 'String should have at least 1 character',
          },
        ],
      },
    });

    const message = extractApiError(err);
    expect(message).toBe('Please enter a valid email address. Password is required.');
    expect(message).not.toContain('pattern');
  });

  it('returns friendly messages for network and rate-limit errors', () => {
    const networkErr = new HttpErrorResponse({ status: 0 });
    expect(extractApiError(networkErr)).toContain('Unable to reach the server');

    const rateErr = new HttpErrorResponse({ status: 429, error: { detail: 'Too many failed login attempts.' } });
    expect(extractApiError(rateErr)).toContain('Too many login attempts');
  });
});
