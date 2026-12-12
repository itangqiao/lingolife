// Check the Git index, not the filesystem: Finder may recreate ignored files.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const tracked = execFileSync('git', ['ls-files', '-z'], {
  cwd,
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024,
});
const metadata = tracked.split('\0').filter(path => path.split('/').at(-1) === '.DS_Store');
if (metadata.length) {
  console.error('Remove tracked Finder metadata before committing:');
  for (const path of metadata) console.error(JSON.stringify(path));
  process.exitCode = 1;
} else {
  console.log('Repository hygiene: no tracked .DS_Store files.');
}
