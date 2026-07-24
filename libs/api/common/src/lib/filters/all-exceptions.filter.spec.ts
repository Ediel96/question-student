import { ArgumentsHost, BadRequestException, HttpException, HttpStatus, NotFoundException } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

function createMockHost(): { host: ArgumentsHost; json: jest.Mock; status: jest.Mock } {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const request = { method: 'GET', url: '/api/v1/example' };
  const response = { status };

  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, json, status };
}

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;

  beforeEach(() => {
    filter = new AllExceptionsFilter();
  });

  it('formats a validation error (array message) from the ValidationPipe', () => {
    const { host, json, status } = createMockHost();
    const exception = new BadRequestException({
      message: ['email must be an email'],
      error: 'Bad Request',
      statusCode: 400,
    });

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'The request is invalid.',
        details: ['email must be an email'],
        path: '/api/v1/example',
      }),
    );
  });

  it('formats a plain HttpException', () => {
    const { host, json, status } = createMockHost();
    const exception = new NotFoundException('Word not found.');

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Word not found.',
        details: [],
      }),
    );
  });

  it('respects a custom code carried on the exception response', () => {
    const { host, json } = createMockHost();
    const exception = new HttpException(
      { code: 'DATABASE_UNAVAILABLE', message: 'Database is not reachable.' },
      HttpStatus.SERVICE_UNAVAILABLE,
    );

    filter.catch(exception, host);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'DATABASE_UNAVAILABLE', statusCode: 503 }),
    );
  });

  it('maps unknown/non-HTTP errors to a generic 500 without leaking details', () => {
    const { host, json, status } = createMockHost();
    const exception = new Error('unexpected failure with secret token abc123');

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        code: 'INTERNAL_ERROR',
        message: 'Internal server error.',
        details: [],
      }),
    );
  });
});
