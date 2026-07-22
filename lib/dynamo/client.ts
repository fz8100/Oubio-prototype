import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { defaultProvider } from "@aws-sdk/credential-provider-node";
import { DYNAMO_REGION, DYNAMO_TABLE_NAME } from "./config";
import { getEnv } from "@/lib/env";

interface DynamoConfig {
  region: string;
  endpoint?: string;
  credentials?: { accessKeyId: string; secretAccessKey: string };
}

function buildConfig(): DynamoConfig {
  const env = getEnv();
  const config: DynamoConfig = { region: DYNAMO_REGION };
  const endpoint = env.DYNAMODB_ENDPOINT;
  if (endpoint) {
    config.endpoint = endpoint;
    config.credentials = { accessKeyId: "local", secretAccessKey: "local" };
    return config;
  }
  const accessKeyId = env.OUBIO_AWS_ACCESS_KEY_ID ?? env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = env.OUBIO_AWS_SECRET_ACCESS_KEY ?? env.AWS_SECRET_ACCESS_KEY;
  if (accessKeyId && secretAccessKey) {
    config.credentials = {
      accessKeyId,
      secretAccessKey,
    };
  }
  return config;
}

const config = buildConfig();

// Use defaultProvider() explicitly so the credential provider
// modules are resolved at runtime rather than relying on the default
// chain which can be broken by Next.js bundling on AWS Lambda.
const baseClient = new DynamoDBClient({
  ...config,
  ...(config.credentials
    ? {}
    : { credentialDefaultProvider: defaultProvider }),
});

export const docClient: DynamoDBDocumentClient = DynamoDBDocumentClient.from(baseClient, {
  marshallOptions: { removeUndefinedValues: true, convertEmptyValues: false },
  unmarshallOptions: { wrapNumbers: false },
});

export const TABLE_NAME: string = DYNAMO_TABLE_NAME;
