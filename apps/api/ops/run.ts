import { STSClient, GetCallerIdentityCommand } from "@aws-sdk/client-sts";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { S3Client } from "@aws-sdk/client-s3";
import { run } from "./backup.js";

const {
  EVENTLY_BUCKET: bucket,
  EVENTLY_REVIEWED_ACCOUNT: account,
  EVENTLY_MAINTENANCE: maintenance,
} = process.env;
if (!bucket || !account || !/^\d{12}$/.test(account) || maintenance !== "writes-paused")
  throw new Error("Review account, bucket, approval and write pause first");
try {
  const region = "us-east-1";
  const sts = new STSClient({ region });
  const verified = new STSClient({ region, credentials: await sts.config.credentials() });
  const identity = await verified.send(new GetCallerIdentityCommand({}));
  if (identity.Account !== account) throw new Error("Unexpected account");
  const options = { region, credentials: verified.config.credentials };
  const db = DynamoDBDocumentClient.from(new DynamoDBClient(options));
  console.log(await run(db, new S3Client(options), bucket, account, process.argv.slice(2)));
} catch {
  console.error(
    "Maintenance failed. Inspect permissions, snapshot and temporary table before retrying.",
  );
  process.exitCode = 1;
}
