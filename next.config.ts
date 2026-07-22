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
  webpack(config, { isServer, webpack }) {
    // Bake AWS credentials into the SERVER bundle at build time.
    // Amplify Gen 1 SSR Lambdas do not receive custom env vars in process.env
    // at runtime — they are only available during `next build`. DefinePlugin
    // replaces the specific property-access references in server code so the
    // compiled bundle carries the literal values without exposing them to the
    // client bundle (isServer guard).
    if (isServer) {
      config.plugins.push(
        new webpack.DefinePlugin({
          "process.env.OUBIO_AWS_ACCESS_KEY_ID": JSON.stringify(
            process.env.OUBIO_AWS_ACCESS_KEY_ID ?? "",
          ),
          "process.env.OUBIO_AWS_SECRET_ACCESS_KEY": JSON.stringify(
            process.env.OUBIO_AWS_SECRET_ACCESS_KEY ?? "",
          ),
          // Same reason as the AWS keys: the LLM planner key is not present in
          // the Lambda's process.env at runtime, so inline it at build time.
          // Without this the planner silently falls back to the deterministic
          // parser in production.
          "process.env.PLANNER_API_KEY": JSON.stringify(
            process.env.PLANNER_API_KEY ?? "",
          ),
        }),
      );
    }
    return config;
  },
};

export default nextConfig;
