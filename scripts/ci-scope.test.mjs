import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,full,allBrowser,resolvePlan} from './ci-scope.mjs';
test('documentation changes require only hygiene and scope tests',()=>assert.deepEqual(classify(['AGENTS.md','docs/a.md']),{level:'L1',api:false,web:false,browser:[]}));
test('local progress view selects the progress journey',()=>assert.deepEqual(classify(['apps/web/src/features/progress/pages/ProgressPanel.vue']),{level:'L2',api:false,web:true,browser:['progress']}));
test('local CSS is L1 but retains web build and browser',()=>assert.deepEqual(classify(['apps/web/src/features/home/components/panel.css']),{level:'L1',api:false,web:true,browser:['progress']}));
test('cross-feature changes retain all browser journeys',()=>assert.deepEqual(classify(['apps/web/src/features/studio/components/ContentStudioAssistant.vue']).browser,allBrowser));
test('targeted browser scripts select a union of journeys',()=>assert.deepEqual(classify(['apps/web/scripts/progress-browser.mjs','apps/web/scripts/content-import-browser.mjs']).browser,['progress','content-import']));
test('high risk, unknown paths, shared dependencies, renames and mixed changes fail closed',()=>{
  for(const p of ['apps/api/src/main.ts','packages/db/prisma/schema.prisma','package-lock.json','.github/workflows/ci.yml','apps/web/src/routes/index.ts','apps/web/src/features/studio/components/StudioDialog.vue','apps/web/src/features/studio/pages/StoryImport.vue','apps/web/src/features/progress/model/store.ts','docs/example.json','deploy/garage/up.sh','scripts/ci-scope.mjs']){
    assert.deepEqual(classify([p,'docs/a.md']),full(),p);
  }
  assert.deepEqual(classify([]),full());
  assert.deepEqual(classify(['docs/a.md'],{force:true}),full());
  assert.deepEqual(resolvePlan('workflow_dispatch'),{...full(),base:''});
  assert.deepEqual(resolvePlan('push'),{...full(),base:''});
});
