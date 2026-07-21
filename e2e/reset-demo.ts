import { seedDatabase } from "@/lib/services/seed-service";

export async function resetDemoData(): Promise<void> {
  await seedDatabase();
}
