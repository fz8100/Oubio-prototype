/**
 * ConflictError is thrown by the in-memory `SessionDataSource` repos
 * to signal an optimistic-concurrency or not-found violation. It is
 * recognized by the route handlers and the `isConditionalCheckFailed`
 * helper so a single 409 response shape applies to both data sources.
 */
export class ConflictError extends Error {
  public readonly isConflict: true = true;

  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}
