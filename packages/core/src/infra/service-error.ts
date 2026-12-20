export class ServiceError extends Error {
  constructor(readonly code: string, message: string, readonly status: 400 | 404 | 409 | 500 | 503, options?: ErrorOptions) {
    super(message, options);
  }
}
