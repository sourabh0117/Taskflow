/** An expected failure that is safe to show to the client. */
export class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.errors = errors;
    this.expose = true; // the message is meant for the client
  }
}
