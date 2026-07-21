/**
 * Hardcoded DynamoDB deployment constants.
 *
 * These are non-sensitive (region and table name are public identifiers
 * visible in every AWS request) and stable across every deployment
 * (Amplify, local dev, CI). Override `DYNAMODB_ENDPOINT` via env when
 * pointing at DynamoDB Local.
 */
export const DYNAMO_REGION = "us-east-1";
export const DYNAMO_TABLE_NAME = "oubio-demo";
