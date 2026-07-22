import type { NextConfig } from "next";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const awsSdkPackages = readdirSync(join(process.cwd(), "node_modules", "@aws-sdk")).map(
  (name) => `@aws-sdk/${name}`,
);

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@aws-sdk/client-dynamodb",
    "@aws-sdk/lib-dynamodb",
    ...awsSdkPackages,
  ],
};

export default nextConfig;
