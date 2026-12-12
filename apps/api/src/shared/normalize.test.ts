import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { normalizeWord } from './normalize';
test('normalizes case and whitespace for shared words', () => assert.equal(normalizeWord('  Get  OUT  of '), 'get out of'));
test('keeps distinct phrases distinct', () => assert.notEqual(normalizeWord('get out'), normalizeWord('get out of')));
