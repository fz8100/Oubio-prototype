import { seedDatabase } from "../lib/services/seed-service";

/**
 * Vitest global setup: wipes the shared DynamoDB demo table and re-seeds it
 * with the exact fixture used by the demo flow. Each test file receives a
 * deterministic baseline and reseeds via beforeEach if needed.
 */
export default async function setup() {
  await seedDatabase();
}
