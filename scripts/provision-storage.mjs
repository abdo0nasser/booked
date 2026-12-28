import {
  CreateBucketCommand,
  DeletePublicAccessBlockCommand,
  PutBucketPolicyCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const endpoint = process.env.AWS_ENDPOINT_URL;
const region = process.env.AWS_DEFAULT_REGION ?? 'us-east-1';
const photosBucket = process.env.AWS_ENDPOINT_PHOTOS_BUCKET ?? 'public-photos';
const privateBucket =
  process.env.AWS_ENDPOINT_PRIVATE_BUCKET ?? 'private-photos';

const s3 = new S3Client({
  region,
  endpoint: endpoint || undefined,
  forcePathStyle: true,
});

function errorName(error) {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  return error.name;
}

function httpStatus(error) {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  return error.$metadata?.httpStatusCode;
}

async function ensureBucket(name, publicRead) {
  try {
    await s3.send(
      new CreateBucketCommand({
        Bucket: name,
        ...(region !== 'us-east-1'
          ? {
              CreateBucketConfiguration: {
                LocationConstraint: region,
              },
            }
          : {}),
      }),
    );
    console.log(`Created bucket "${name}".`);
  } catch (error) {
    if (errorName(error) === 'BucketAlreadyOwnedByYou') {
      console.log(`Bucket "${name}" already exists.`);
    } else {
      throw error;
    }
  }

  if (!publicRead) {
    return;
  }

  try {
    await s3.send(new DeletePublicAccessBlockCommand({ Bucket: name }));
  } catch (error) {
    if (
      errorName(error) !== 'NoSuchPublicAccessBlockConfiguration' &&
      httpStatus(error) !== 404
    ) {
      throw error;
    }
  }

  const policy = {
    Version: '2012-10-17',
    Statement: [
      {
        Sid: 'PublicReadPhotos',
        Effect: 'Allow',
        Principal: '*',
        Action: 's3:GetObject',
        Resource: `arn:aws:s3:::${name}/*`,
      },
    ],
  };

  await s3.send(
    new PutBucketPolicyCommand({
      Bucket: name,
      Policy: JSON.stringify(policy),
    }),
  );
  console.log(`Public-read policy set on bucket "${name}".`);
}

await ensureBucket(photosBucket, true);
await ensureBucket(privateBucket, false);
console.log('Storage provisioning complete.');
