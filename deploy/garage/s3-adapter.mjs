// Pilot-only AWS SDK v3 adapter. Production dependency and HTTP delivery are separate gates.
import {createHash} from 'node:crypto';
import {S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, DeleteObjectCommand} from '@aws-sdk/client-s3';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
function validateKey(key) {
  if (typeof key !== 'string' || key.length > 300 || !key.startsWith('verification/') ||
      !key.split('/').every(part => /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part)) ||
      key.includes('..')) throw new Error('Invalid verification object key');
  return key;
}
export function createPilotStore({endpoint, region, bucket, accessKeyId, secretAccessKey}) {
  const url = new URL(endpoint);
  if (url.origin !== 'http://127.0.0.1:3900' || url.pathname !== '/' ||
      url.username || url.password || url.search || url.hash || bucket !== 'lingolife' ||
      !region || !accessKeyId || !secretAccessKey) throw new Error('Pilot requires isolated loopback Garage');
  const client = new S3Client({endpoint, region, forcePathStyle: true,
    credentials: {accessKeyId, secretAccessKey}, maxAttempts: 2,
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED'});
  const send = command => client.send(command, {abortSignal: AbortSignal.timeout(15000)});
  const object = key => ({Bucket: bucket, Key: validateKey(key)});
  return {
    put: (key, bytes, type) => send(new PutObjectCommand({...object(key), Body: bytes,
      ContentLength: bytes.length, ContentType: type, Metadata: {sha256: sha256(bytes)}})),
    head: key => send(new HeadObjectCommand(object(key))),
    async get(key, range) {
      const r = await send(new GetObjectCommand({...object(key), ...(range ? {Range: range} : {})}));
      const chunks = []; let length = 0;
      try {
        for await (const chunk of r.Body) {
          length += chunk.length;
          if (length > 12 * 1024 * 1024) throw new Error('Pilot read exceeds limit');
          chunks.push(Buffer.from(chunk));
        }
      } finally { r.Body?.destroy?.(); }
      return {bytes: Buffer.concat(chunks), contentRange: r.ContentRange};
    },
    list: prefix => send(new ListObjectsV2Command({Bucket: bucket, Prefix: validateKey(prefix)})),
    remove: key => send(new DeleteObjectCommand(object(key))),
    close: () => client.destroy(),
  };
}
