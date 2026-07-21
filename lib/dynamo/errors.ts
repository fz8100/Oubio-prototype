/**
 * Typed wrappers for AWS SDK errors raised during DynamoDB operations.
 */

export class ConditionalCheckFailedError extends Error {
  constructor(message = "Conditional check failed") {
    super(message);
    this.name = "ConditionalCheckFailedError";
  }
}

export class DynamoItemNotFoundError extends Error {
  constructor(public readonly key: string) {
    super(`DynamoDB item not found: ${key}`);
    this.name = "DynamoItemNotFoundError";
  }
}

export function isConditionalCheckFailed(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { name?: string; __type?: string; isConflict?: boolean };
  if (e.isConflict === true) return true;
  return (
    e.name === "ConditionalCheckFailedException" ||
    e.__type === "ConditionalCheckFailedException"
  );
}

export function toAppError(error: unknown): Error {
  if (isConditionalCheckFailed(error)) {
    return new ConditionalCheckFailedError();
  }
  if (error instanceof Error) return error;
  return new Error(String(error));
}
