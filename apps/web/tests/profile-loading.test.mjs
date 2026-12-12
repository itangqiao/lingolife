import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('profile refresh keeps loaded details mounted while the compact skeleton is visible',()=>{
 const source=readFileSync(new URL('../src/features/vocabulary/components/WordLearningProfile.vue',import.meta.url),'utf8');
 assert.match(source,/<LoadingSkeleton v-if="busy&&!profile"[^>]*\/>\s*<LoadingSkeleton v-else-if="busy"[^>]*\/>\s*<template v-if="profile">/);
 assert.match(source,/if\(profile\.value\?\.word\.id!==props\.wordId\)profile\.value=null/);
 assert.match(source,/profile\.value=data;lifecycleRefresh\.value\+\+/);
 assert.match(source,/<WordLifecycle[^>]*:refresh-key="lifecycleRefresh"/);
});
