import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readingPassages } from './reading-lab-content';
import {
  createReadingLabPassageEnvelope,
  parseReadingLabPassageEnvelope,
} from './reading-lab-publication-contract';

test('legacy Passage snapshots round-trip with their exact JSON digest', () => {
  for (const passage of readingPassages) {
    const envelope = createReadingLabPassageEnvelope(passage);
    const restored = parseReadingLabPassageEnvelope(envelope);
    assert.equal(JSON.stringify(restored), JSON.stringify(passage));
    assert.equal(envelope.digest, createReadingLabPassageEnvelope(restored).digest);
  }
});

test('publication envelope rejects modified serialized content', () => {
  const envelope = createReadingLabPassageEnvelope(readingPassages[0]);
  assert.throws(
    () => parseReadingLabPassageEnvelope({ ...envelope, passageJson: envelope.passageJson + ' ' }),
    /digest mismatch/,
  );
});

test('publication envelope rejects malformed question IDs and answers', () => {
  const envelope = createReadingLabPassageEnvelope(readingPassages[0]);
  const passage = JSON.parse(envelope.passageJson);
  passage.questions[1].id = passage.questions[0].id;
  const passageJson = JSON.stringify(passage);
  const { createHash } = require('node:crypto') as typeof import('node:crypto');
  const digest = createHash('sha256').update(passageJson).digest('hex');
  assert.throws(
    () => parseReadingLabPassageEnvelope({ format: 1, passageJson, digest }),
    /question IDs must be unique/,
  );
});

test('publication envelope rejects unsupported fields and schema versions', () => {
  const envelope = createReadingLabPassageEnvelope(readingPassages[0]);
  assert.throws(
    () => parseReadingLabPassageEnvelope({ ...envelope, format: 2 }),
    /Invalid Reading Lab publication envelope/,
  );
  const passage = JSON.parse(envelope.passageJson);
  passage.extra = true;
  const passageJson = JSON.stringify(passage);
  const { createHash } = require('node:crypto') as typeof import('node:crypto');
  const digest = createHash('sha256').update(passageJson).digest('hex');
  assert.throws(
    () => parseReadingLabPassageEnvelope({ format: 1, passageJson, digest }),
    /passage fields are invalid/,
  );
});
