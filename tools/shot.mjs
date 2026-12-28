// Pictures of a page at phone size, at chosen moments, with real touches in between.
// node tools/shot.mjs src/view/yeti/demo.html internal/tmp/yeti --size 390x844 --do "wait 800; shot; tap 195 400; wait 300; shot"
// --gpu gl draws with the real graphics chip instead of the processor (run it outside the sandbox).
// --net 600 is a line of 600 KB a second.
// Also prints anything the page logs as an error, and the frames drawn each second. `eval __gaps()` prints the longest frames since the last time. `eval <js>` runs a line in the page and prints it. `drag x y x2 y2` drags. `press pause` waits up to 20 seconds for a button with that word, then touches it.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createServer } from 'vite';
const [page, out, ...rest] = process.argv.slice(2), opt = k => { const i = rest.indexOf('--' + k); return i < 0 ? null : rest[i + 1]; };
const [w, h] = (opt('size') ?? '390x844').split('x').map(Number), scale = +(opt('scale') ?? 2), slow = +(opt('slow') ?? 1);
const root = resolve(import.meta.dirname, '..'); mkdirSync(root + '/internal/tmp', { recursive: true }); mkdirSync(dirname(resolve(out)), { recursive: true });
const server = /^https?:/.test(page) ? null : await createServer({ root, logLevel: 'error', cacheDir: `internal/tmp/vite-${process.pid}`, server: { port: 4600 + process.pid % 900, host: '127.0.0.1', hmr: false, watch: null } });
await server?.listen(); const url = server ? `http://127.0.0.1:${server.config.server.port}/${page}` : page;
const profile = mkdtempSync(root + '/internal/tmp/chrome-'), browser = spawn('chromium', ['--headless=new', '--no-sandbox', '--remote-debugging-pipe', '--mute-audio', '--hide-scrollbars', ...(opt('gpu') ? ['--use-angle=' + opt('gpu'), '--enable-gpu'] : ['--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let id = 0, buf = '', session; const wait = new Map(), sleep = ms => new Promise(r => setTimeout(r, ms));
browser.stdio[4].on('data', d => { buf += d; let i; while ((i = buf.indexOf('\0')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
  if (m.id) { wait.get(m.id)?.(m.error ? { error: m.error } : m.result); wait.delete(m.id); }
  else if (m.method === 'Runtime.exceptionThrown') console.log('page error:', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) console.log('page ' + m.params.type + ':', m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 400));
  else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) console.log('missing:', m.params.response.url); } });
const cdp = (method, params = {}) => new Promise(r => { wait.set(++id, r); browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId: session }) + '\0'); });
const stop = setTimeout(() => { console.log('gave up after 100 seconds'); end(1); }, 100000);
const end = async code => { clearTimeout(stop); browser.kill('SIGKILL'); await sleep(200); await server?.close(); for (const d of [profile, `${root}/internal/tmp/vite-${process.pid}`]) rmSync(d, { recursive: true, force: true, maxRetries: 8, retryDelay: 60 }); process.exit(code); };
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }); session = (await cdp('Target.attachToTarget', { targetId, flatten: true })).sessionId;
for (const d of ['Runtime', 'Page', 'Network']) await cdp(d + '.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: true }); await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
if (opt('net')) await cdp('Network.emulateNetworkConditions', { offline: false, latency: 80, downloadThroughput: +opt('net') * 1024, uploadThroughput: 1e5 });
if (slow > 1) await cdp('Emulation.setCPUThrottlingRate', { rate: slow });
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__f=[];(function f(){__f.push(performance.now());requestAnimationFrame(f)})();window.__gaps=()=>{const d=__f.slice(1).map((t,i)=>t-__f[i]).sort((a,b)=>b-a);__f.splice(0,__f.length-1);return d.length+" frames, longest "+d.slice(0,4).map(x=>Math.round(x)).join(" ")+" ms, one in a hundred "+Math.round(d[Math.floor(d.length/100)])}' });
await cdp('Page.navigate', { url }); let n = 0;
const touch = (type, x, y) => cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
for (const step of (opt('do') ?? 'wait 1500; shot').split(';').map(s => s.trim()).filter(Boolean)) { const [c, ...a] = step.split(' ');
  if (c === 'wait') await sleep(+a[0]);
  else if (c === 'tap') { await touch('touchStart', +a[0], +a[1]); await sleep(50); await touch('touchEnd'); }
  else if (c === 'press') { let at, was; for (let n = 0; n < 100 && !(at && was && Math.hypot(at[0] - was[0], at[1] - was[1]) < 1); n++) { was = at; if (n) await new Promise(r => setTimeout(r, 200)); at = (await cdp('Runtime.evaluate', { expression: `(()=>{const b=[...document.querySelectorAll('button')].filter(b=>b.offsetWidth&&!b.disabled).find(b=>(b.getAttribute('aria-label')+' '+b.innerText+' '+b.className+' '+Object.values(b.dataset)).toLowerCase().includes(${JSON.stringify(a.join(' ').toLowerCase())}));if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`, returnByValue: true })).result?.value; }
    if (!at) console.log('no button:', a.join(' ')); else { await touch('touchStart', ...at); await sleep(60); await touch('touchEnd'); } }
  else if (c === 'drag') { await touch('touchStart', +a[0], +a[1]); for (let k = 1; k <= 10; k++) { await touch('touchMove', +a[0] + (a[2] - a[0]) * k / 10, +a[1] + (a[3] - a[1]) * k / 10); await sleep(16); } await touch('touchEnd'); }
  else if (c === 'eval') { const r = await cdp('Runtime.evaluate', { expression: a.join(' '), returnByValue: true, awaitPromise: true }); console.log(JSON.stringify(r.result?.value ?? r.exceptionDetails?.exception?.description ?? null)); }
  else if (c === 'shot') { const f = `${out}-${a[0] ?? ++n}.png`; writeFileSync(f, Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); console.log(f); } }
const f = (await cdp('Runtime.evaluate', { expression: 'JSON.stringify((()=>{const s={};for(const t of __f){const k=Math.floor(t/1000);s[k]=(s[k]||0)+1}return Object.values(s).slice(1,-1)})())', returnByValue: true })).result?.value; console.log('frames each second:', f);
await end(0);
