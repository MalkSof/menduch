export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500;

/** Expected, client-facing error with a stable machine-readable code. */
export class AppError extends Error {
  constructor(
    readonly status: ErrorStatus,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what: string) => new AppError(404, 'not_found', `${what} not found`);
export const forbidden = (message: string, code = 'forbidden') => new AppError(403, code, message);
export const badRequest = (message: string, code = 'bad_request') =>
  new AppError(400, code, message);
export const conflict = (message: string, code = 'conflict') => new AppError(409, code, message);
