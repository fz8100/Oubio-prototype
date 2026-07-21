import { AsyncLocalStorage } from "node:async_hooks";
import { dynamoDataSource } from "@/lib/data-source/dynamo-source";
import type { DataSource } from "@/lib/data-source/types";

const storage = new AsyncLocalStorage<DataSource>();

/**
 * Run a function within a DataSource context.
 * Inside `fn`, `getDataSource()` will return the provided `ds`.
 * Outside, `getDataSource()` returns the DynamoDB singleton.
 */
export function runWithDataSource<T>(
  ds: DataSource,
  fn: () => Promise<T> | T,
): Promise<T> {
  return storage.run(ds, fn) as Promise<T>;
}

/**
 * Return the DataSource for the current async context.
 *
 * - Inside a `runWithDataSource(ds, ...)` call: returns `ds`.
 * - Outside any context: returns the `dynamoDataSource` singleton
 *   (the real DynamoDB-backed source).
 */
export function getDataSource(): DataSource {
  return storage.getStore() ?? dynamoDataSource;
}
