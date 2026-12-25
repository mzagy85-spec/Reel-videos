// node setup.mjs : checks this computer and installs the free tools once (~/.montage)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
import { home, tools, chrome, env, win } from './common.mjs';

const problems = [], [M, m] = process.versions.node.split('.').map(Number);
if (M < 22 || (M === 22 && m < 19)) problems.push(`Node.js ${process.versions.node} is too old: 22.19 or newer is needed.`);
for (const t of ['ffmpeg', 'ffprobe']) if (spawnSync(t, ['-version'], { env, shell: win }).status !== 0) problems.push(`${t} is missing (it comes with FFmpeg).`);
if (problems.length) { console.log('NOT READY\n- ' + problems.join('\n- ') + '\nSee "First time on this computer" in SKILL.md, then run this again.'); process.exit(1); }

const deps = { hyperframes: '0.10.59' };
const have = Object.entries(deps).every(([n, v]) => { try { return JSON.parse(fs.readFileSync(path.join(tools, n, 'package.json'))).version === v; } catch { return false; } });
if (!have) {
  fs.mkdirSync(home, { recursive: true });
  const f = path.join(home, 'package.json'), old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : { name: 'montage-tools', private: true };
  fs.writeFileSync(f, JSON.stringify({ ...old, dependencies: { ...old.dependencies, ...deps } }, null, 1));
  console.log('Installing the free tools, once only...');
  const r = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: home, stdio: 'inherit', shell: win, env });
  if (r.status !== 0) { console.log('NOT READY\n- npm install failed: check the internet connection and run this again.'); process.exit(1); }
}
if (!chrome) { console.log('NOT READY\n- Google Chrome is missing: install it from google.com/chrome, then run this again.'); process.exit(1); }
console.log('READY');
