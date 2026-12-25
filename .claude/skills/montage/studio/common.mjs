import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const here = path.dirname(fileURLToPath(import.meta.url)), win = process.platform === 'win32';
export const home = process.env.MONTAGE_HOME || path.join(os.homedir(), '.montage'), tools = path.join(home, 'node_modules');
export const chrome = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ...['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'].map(k => process.env[k] && path.join(process.env[k], 'Google/Chrome/Application/chrome.exe')), '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
export const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_SKIP_SKILLS: '1', ...(chrome ? { HYPERFRAMES_BROWSER_PATH: chrome } : {}) };

// Windows: programs installed a minute ago are found without restarting Claude Code
if (win) { const k = Object.keys(env).find(k => k.toUpperCase() === 'PATH') || 'Path', L = process.env.LOCALAPPDATA || '', P = process.env.PROGRAMFILES || 'C:\\Program Files'; env[k] = [env[k], path.join(L, 'Microsoft/WinGet/Links'), path.join(P, 'nodejs'), path.join(P, 'WinGet/Links')].join(';'); process.env[k] = env[k]; }

// the free listening program (whisper.cpp) and its model: found, or installed once
export async function listener() {
  const { spawnSync } = await import('node:child_process'), exe = win ? 'whisper-cli.exe' : 'whisper-cli', mine = path.join(home, 'whisper'), look = d => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { const r = look(f); if (r) return r; } else if (e.name === exe) return f; } };
  const get = async (url, to, what, sum) => { console.log(what); fs.mkdirSync(path.dirname(to), { recursive: true }); const r = spawnSync('curl', ['-L', '--fail', '--retry', '3', '-C', '-', '-sS', '-o', to + '.part', url], { env, stdio: 'inherit' }); if (r.status !== 0) { console.log('The download stopped. Check the internet and run this again: it goes on from where it was.'); process.exit(1); } const { createHash } = await import('node:crypto'), h = createHash('sha256'); for await (const c of fs.createReadStream(to + '.part')) h.update(c); if (sum && h.digest('hex') !== sum) { fs.rmSync(to + '.part'); console.log('The downloaded file is not the right one, so I threw it away. Run this again.'); process.exit(1); } fs.renameSync(to + '.part', to); };
  let cli = [process.env.WHISPER_CLI, '/opt/homebrew/bin/whisper-cli', '/usr/local/bin/whisper-cli', '/usr/bin/whisper-cli'].find(p => p && fs.existsSync(p)) || look(mine);
  if (!cli && win) { const z = path.join(mine, 'w.zip'); await get('https://github.com/ggml-org/whisper.cpp/releases/download/v1.9.2/whisper-bin-x64.zip', z, 'Getting the free listening program, once only (8 MB)...', '49dcc16de826f20bd53d44f947a1ae49dfa81f86cad67a64d80820cb192d674a'); spawnSync('tar', ['-xf', z, '-C', mine]); cli = look(mine); }
  if (!cli) { console.log(process.platform === 'darwin' ? 'NOT READY\n- The free listening program is missing. Run: brew install whisper-cpp' : 'NOT READY\n- whisper-cli (whisper.cpp) is missing.'); process.exit(1); }
  const name = process.env.MONTAGE_MODEL || 'large-v3', f = `ggml-${name}.bin`, model = [path.join(home, 'models', f), path.join(os.homedir(), '.cache/hyperframes/whisper/models', f)].find(p => fs.existsSync(p)) || path.join(home, 'models', f);
  if (!fs.existsSync(model)) await get(`https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/${f}`, model, 'Getting the listening model, once only (about 3 GB)...', { 'large-v3': '64d182b440b98d5203c4f9bd541544d84c605196c4f7b845dfa11fb23594d1e2' }[name]);
  return { cli, model };
}
