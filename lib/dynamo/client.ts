import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { getAwsRegion, getDynamoTableName, getEnv } from "@/lib/env";

interface DynamoConfig {
  region: string;
  endpoint?: string;
  credentials?: { accessKeyId: string; secretAccessKey: string };
}

function buildConfig(): DynamoConfig {
  const env = getEnv();
  const config: DynamoConfig = { region: getAwsRegion() };
  const endpoint = env.DYNAMODB_ENDPOINT;
  if (endpoint) {
    config.endpoint = endpoint;
    config.credentials = { accessKeyId: "local", secretAccessKey: "local" };
    return config;
  }
  if (env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY) {
    config.credentials = {
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    };
  }
  return config;
}

const baseClient = new DynamoDBClient(buildConfig());

export const docClient: DynamoDBDocumentClient = DynamoDBDocumentClient.from(baseClient, {
  marshallOptions: { removeUndefinedValues: true, convertEmptyValues: false },
  unmarshallOptions: { wrapNumbers: false },
});

export const TABLE_NAME: string = getDynamoTableName();
