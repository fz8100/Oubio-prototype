import { describe, expect, it } from "vitest";
import { dynamoDataSource } from "@/lib/data-source/dynamo-source";

describe("DynamoDataSource", () => {
  it("reports source = 'dynamo'", () => {
    expect(dynamoDataSource.source).toBe("dynamo");
  });

  it("finds the seeded Acme Robotics account", async () => {
    const acc = await dynamoDataSource.accounts.findByName("Acme Robotics");
    expect(acc?.name).toBe("Acme Robotics");
  });
});
