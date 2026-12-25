/** Search could not run. The message is shown to the user; `cause` is for the log. */
export class RetrievalError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "RetrievalError";
  }
}
