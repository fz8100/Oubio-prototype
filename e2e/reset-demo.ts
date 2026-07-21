import { seedDatabase } from "@/lib/services/seed-service";
import { sessionStore } from "@/lib/session";

export async function resetDemoData(): Promise<void> {
  await seedDatabase();
  sessionStore.evictAll();
}
