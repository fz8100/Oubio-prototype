import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "@/lib/services/seed-service";

export async function resetDemoData(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    await seedDatabase(prisma);
  } finally {
    await prisma.$disconnect();
  }
}
