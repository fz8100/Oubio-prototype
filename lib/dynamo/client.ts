import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { DYNAMO_REGION, DYNAMO_TABLE_NAME } from "./config";

// Credentials are read via direct `process.env.VAR` property access so that
// webpack's DefinePlugin (configured in next.config.ts) can inline the
// build-time values into the server bundle. Amplify Gen 1 SSR Lambdas do not
// inject custom environment variables into process.env at runtime — build-time
// inlining is the only reliable credential path on that platform.
const _endpoint = process.env.DYNAMODB_ENDPOINT;
const _accessKeyId = process.env.OUBIO_AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
const _secretAccessKey =
  process.env.OUBIO_AWS_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;

function resolveCredentials():
  | { accessKeyId: string; secretAccessKey: string }
  | undefined {
  if (_endpoint) {
    return { accessKeyId: "local", secretAccessKey: "local" };
  }
  if (_accessKeyId && _secretAccessKey) {
    return { accessKeyId: _accessKeyId, secretAccessKey: _secretAccessKey };
  }
  return undefined;
}

const credentials = resolveCredentials();

console.log(
  "[DynamoDB] client init — credentials:",
  credentials ? "explicit" : "none (SDK default chain)",
  "| keyId prefix:",
  credentials?.accessKeyId?.slice(0, 8) ?? "n/a",
);

const baseClient = new DynamoDBClient({
  region: DYNAMO_REGION,
  ...(_endpoint ? { endpoint: _endpoint } : {}),
  ...(credentials ? { credentials } : {}),
});

export const docClient: DynamoDBDocumentClient = DynamoDBDocumentClient.from(baseClient, {
  marshallOptions: { removeUndefinedValues: true, convertEmptyValues: false },
  unmarshallOptions: { wrapNumbers: false },
});

export const TABLE_NAME: string = DYNAMO_TABLE_NAME;
