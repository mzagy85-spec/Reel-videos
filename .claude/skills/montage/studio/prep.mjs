// node prep.mjs "<video>" "<project folder>" [language, default ar] : reads the video, writes down every word with its time, and shows the picture
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { env, listener } from './common.mjs';
const [video, out, lang = 'ar'] = process.argv.slice(2); if (!video || !out || !fs.existsSync(video)) { console.log('Give me the video and a new folder.'); process.exit(1); }
const dir = path.resolve(out), src = path.resolve(video);
const run = (c, a, cwd) => { const r = spawnSync(c, a, { env, cwd, encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error(`${c}: ${(r.stderr || r.error || '').toString().slice(-600)}`); return r; };
fs.mkdirSync(path.join(dir, 'work'), { recursive: true }); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
const J = JSON.parse(run('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_streams', '-show_format', src]).stdout), v = J.streams.find(s => s.codec_type === 'video'), D = +J.format.duration;
if (!v || !J.streams.some(s => s.codec_type === 'audio')) { console.log('I need a video where the person talks: this file has no picture or no sound.'); process.exit(1); }
const rot = (((v.side_data_list || []).find(s => 'rotation' in s)?.rotation || 0) % 360 + 360) % 360, side = rot % 180 === 90, W = side ? v.height : v.width, H = side ? v.width : v.height;
const hdr = /arib-std-b67|smpte2084/.test(v.color_transfer || ''), F = run('ffmpeg', ['-hide_banner', '-filters']).stdout, mac = process.platform === 'darwin' && F.includes('scale_vt') && !process.env.MONTAGE_PLAIN;
// one clean copy: normal colours (never HDR), 30 pictures a second, at most 1920 high
const h = Math.min(H, 1920) & ~1, w = Math.round(W * h / H / 2) * 2, file = path.join(dir, 'work/clean.mp4');
const enc = ['-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p', '-g', '15', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-y', file], maps = ['-map', '0:v:0', '-map', '0:a:0'];
if (!fs.existsSync(file)) {
  console.log(`Reading the video (${W}x${H}, ${D.toFixed(0)} s${hdr ? ', HDR: turning it into normal colours' : ''})...`);
  const turn = { 0: '', 180: ',hflip,vflip', 90: ',transpose=cclock', 270: ',transpose=clock' }[rot] || '';
  if (hdr && mac) run('ffmpeg', ['-v', 'error', '-display_rotation', '0', '-hwaccel', 'videotoolbox', '-hwaccel_output_format', 'videotoolbox_vld', '-i', src, ...maps, '-vf', `scale_vt=w=${side ? h : w}:h=${side ? w : h}:color_matrix=bt709:color_primaries=bt709:color_transfer=bt709,hwdownload,format=p010le${turn}`, ...enc]);
  // the same colours as a Mac, on any computer (measured: 0.4 of 255 apart). The colour file is named without its folder: a Windows path breaks FFmpeg's filter text
  else run('ffmpeg', ['-v', 'error', '-i', src, ...maps, '-vf', hdr ? `scale=${w}:${h}:in_color_matrix=bt2020nc:in_range=tv:out_range=pc,format=gbrp16le,lut3d=file=${v.color_transfer === 'smpte2084' ? 'pq' : 'hlg'}.cube:interp=tetrahedral,scale=out_color_matrix=bt709:out_range=tv,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709` : `scale=${w}:${h}`, ...enc], path.join(import.meta.dirname, 'colour'));
}
const wav = path.join(dir, 'work/voice16.wav'), words = path.join(dir, 'words.txt'); run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-ac', '1', '-ar', '16000', wav]);
// where the person speaks and where it is quiet
const quiet = [...run('ffmpeg', ['-hide_banner', '-nostats', '-i', wav, '-af', 'highpass=f=90,silencedetect=n=-34dB:d=0.28', '-f', 'null', '-']).stderr.matchAll(/silence_(start|end): (-?[\d.]+)/g)].map(m => [m[1], Math.max(0, +m[2])]), speech = []; let open = 0;
for (const [k, t] of quiet) { if (k === 'start') { if (t - open > .12) speech.push([open, t]); open = D; } else open = t; } if (D - open > .12) speech.push([open, D]);
if (!speech.length) { console.log('I hear nobody talking in this video.'); process.exit(1); }
// every word and its time. It listens in short pieces, cut at the pauses: a long recording in one go can get stuck on one sentence
if (!fs.existsSync(words)) {
  const { cli, model } = await listener(), P = []; for (const [x, y] of speech) { const l = P.at(-1); if (l && y - l[0] < 24 && x - l[1] < 1.2) l[1] = y; else P.push([x, y]); }
  console.log(`Writing down what is said (${P.length} pieces)...`); const cut = P.map(([x, y], i) => { const f = path.join(dir, `work/v${String(i).padStart(3, '0')}.wav`), a = Math.max(0, x - .25); run('ffmpeg', ['-v', 'error', '-y', '-ss', String(a), '-t', String(y - a + .3), '-i', wav, '-af', 'apad=pad_dur=0.6', '-c:a', 'pcm_s16le', f]); return [f, a, y + .3]; });
  run(cli, ['-m', model, '-l', lang, '-mc', '0', '-sns', '-ojf', '-np', '-t', String(Math.max(2, Math.min(8, Math.floor(os.cpus().length / 2)))), ...cut.flatMap(c => ['-f', path.basename(c[0])])], path.join(dir, 'work'));
  const L = [], ghost = /نانسي ?قنقر|اشترك\S* في القناة|شكرا? ?على المشاهدة|شكرا للمشاهدة|thanks for watching|subtitles by/i; for (const [f, a, z] of cut) { for (const g of JSON.parse(Buffer.from(fs.readFileSync(f + '.json')).toString('utf8')).transcription || []) { if (ghost.test(g.text)) continue; let w = null; for (const k of g.tokens || []) { if (/^\[_|^<\|/.test(k.text)) continue; const t0 = a + k.offsets.from / 1000, t1 = a + k.offsets.to / 1000; if (/^\s/.test(k.text) || !w) { w = [t0, t1, k.text]; L.push(w); } else { w[1] = t1; w[2] += k.text; } } } for (const e of ['', '.json']) fs.rmSync(f + e, { force: true }); }
  const ok = L.map(x => [x[0], Math.min(D, Math.max(x[1], x[0] + .06)), x[2].trim().replace(/[.,،؛:!?؟"…]+$/, '')]).filter(x => x[2] && !/^[^\p{L}\p{N}]+$/u.test(x[2])); fs.writeFileSync(words, ok.map(x => `${x[0].toFixed(2)} ${x[1].toFixed(2)} ${x[2]}`).join('\n') + '\n');
}
// the same words as lines, cut where the person stops
const L = fs.readFileSync(words, 'utf8').trim().split('\n').map(l => { const [a, b, ...s] = l.trim().split(/\s+/); return [+a, +b, s.join(' ')]; });
const line = speech.map(([x, y]) => ({ x, y, s: L.filter(q => (q[0] + q[1]) / 2 >= x - .12 && (q[0] + q[1]) / 2 < y + .12).map(q => q[2]).join(' ') })).filter(q => q.s);
fs.writeFileSync(path.join(dir, 'said.txt'), line.map(q => `[${q.x.toFixed(2)}, ${q.y.toFixed(2)}]  ${q.s}`).join('\n') + '\n');
// the picture with a grid, to read where the face is
const pick = line.filter((_, i) => i % Math.max(1, Math.floor(line.length / 4)) === 0).slice(0, 4).map(q => (q.x + q.y) / 2), G = Array.from({ length: 9 }, (_, i) => i + 1).map(i => { const c = i === 5 ? 'red' : 'white'; return `drawbox=x=iw*${i / 10}:y=0:w=1:h=ih:color=${c}@0.55:t=fill,drawbox=x=0:y=ih*${i / 10}:w=iw:h=1:color=${c}@0.55:t=fill`; }).join(',');
pick.forEach((t, i) => run('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `scale=${w > h ? 900 : 520}:-2,${G}`, '-update', '1', path.join(dir, `work/g${i}.jpg`)]));
run('ffmpeg', ['-v', 'error', '-y', ...pick.flatMap((_, i) => ['-i', path.join(dir, `work/g${i}.jpg`)]), ...(pick.length > 1 ? ['-filter_complex', `${pick.map((_, i) => `[${i}]`).join('')}${w > h ? 'vstack' : 'hstack'}=${pick.length}`] : []), '-update', '1', path.join(dir, 'face.jpg')]);
const plan = path.join(dir, 'edit.json'), ends = line.map((q, i) => [Math.max(0, q.x - .08, i ? (line[i - 1].y + q.x) / 2 : 0), Math.min(D, q.y + .12, line[i + 1] ? (q.y + line[i + 1].x) / 2 : D)]);
if (!fs.existsSync(plan)) fs.writeFileSync(plan, `{\n "color": "emerald",\n "speed": 1.08,\n "face": { "x": 0.5, "y": 0.35, "size": 0.4 },\n "parts": [\n${line.map((q, i) => `  { "from": ${ends[i][0].toFixed(2)}, "to": ${ends[i][1].toFixed(2)}, "said": ${JSON.stringify(q.s)} }`).join(',\n')}\n ]\n}\n`);
fs.writeFileSync(path.join(dir, 'work/info.json'), JSON.stringify({ w, h, D }));
console.log(`DONE  ${w}x${h}, ${D.toFixed(1)} s\nsaid.txt   what is said, line by line, with times\nwords.txt  every word: start end word (fix misheard words here, never the times)\nface.jpg   the picture with a 10 x 10 grid (the red lines are the middle)\nedit.json  the plan, started for you: one part for each line`);
