import assert from 'node:assert/strict';
import {createPilotStore, sha256} from './s3-adapter.mjs';
const phase = process.argv[2];
const id = process.env.PILOT_ID;
assert.match(id ?? '', /^[a-f0-9]{32}$/);
const key = 'verification/' + id + '/generated.png';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Z1sAAAAASUVORK5CYII=', 'base64');
const config = {endpoint:'http://127.0.0.1:3900',region:'garage',bucket:'lingolife',
  accessKeyId:process.env.GARAGE_DEFAULT_ACCESS_KEY,secretAccessKey:process.env.GARAGE_DEFAULT_SECRET_KEY};
const store = createPilotStore(config);
try {
  if (phase === 'write') {
    await assert.rejects(async () => store.head('verification/../bad'));
    await store.put(key, png, 'image/png');
    const head = await store.head(key);
    assert.equal(head.ContentLength,png.length);
    assert.equal(head.ContentType,'image/png');
    assert.equal(head.Metadata?.sha256,sha256(png));
    assert.deepEqual((await store.get(key)).bytes,png);
    const partial = await store.get(key,'bytes=0-7');
    assert.deepEqual(partial.bytes,png.subarray(0,8));
    assert.equal(partial.contentRange,'bytes 0-7/'+png.length);
    assert.ok((await store.list('verification/'+id)).Contents?.some(o=>o.Key===key));
    const denied = createPilotStore({...config,secretAccessKey:'0'.repeat(64)});
    try { await assert.rejects(()=>denied.get(key),e=>e.$metadata?.httpStatusCode===403); }
    finally { denied.close(); }
    console.log('PASS: Put/Get/Head/List/Range/SHA256/invalid credentials');
  } else if (phase === 'recreated') {
    assert.deepEqual((await store.get(key)).bytes,png);
    await store.remove(key);
    await assert.rejects(()=>store.get(key),e=>e.$metadata?.httpStatusCode===404);
    console.log('PASS: persistence after recreation and Delete/Get missing');
  } else { throw new Error('Unknown pilot phase'); }
} finally { store.close(); }
