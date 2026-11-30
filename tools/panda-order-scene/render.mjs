import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { createSoundtrack } from './soundtrack.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const output = resolve(here, 'output/v7');
const preview = process.argv.includes('--preview');
const width = preview ? 1280 : 1920, height = preview ? 800 : 1200, fps = 30, seconds = 18.4;
await mkdir(output, { recursive: true });
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = createServer(async (req, res) => {
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const base = name.startsWith('/fonts/') ? resolve(root, 'assets') : here;
    const file = resolve(base, '.' + (name === '/' ? '/index.html' : name));
    if (!file.startsWith(base + '/')) { res.writeHead(403).end(); return; }
    const contents = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    res.end(contents);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/?capture`;
const executablePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
let browser;
try {
  browser = await chromium.launch({ executablePath, headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => { errors.push(String(error)); console.error(error.stack); });
  page.on('console', message => { if (message.type() === 'error' && !message.text().includes('404')) errors.push(message.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.sceneReady, null, { timeout: 30000 });
  const metrics = await page.evaluate(() => window.sceneMetrics);
  if (metrics.chefs !== 3) throw new Error('Expected three chefs in the kitchen');
  if (metrics.handset[0] !== 1080 || metrics.handset[1] !== 2340)
    throw new Error('Expected the portrait Galaxy A34 screen capture');
  if (metrics.duration !== seconds) throw new Error('Film and encoder clocks differ');
  if (preview) {
    for(const t of [.6,1.12,1.84,3.35,5.1,6.25,6.94,8.8,10.8,11.7,12.33,13.3,14.65,16.4,17.8]){
      await page.evaluate(t=>window.renderFrame(t),t);
      await page.screenshot({path:resolve(output,`preview-${t}.png`)});
    }
    const frames=await page.evaluate(({fps,seconds})=>Array.from({length:Math.round(fps*seconds)},(_,i)=>window.renderFrame(i/fps,false)),{fps,seconds});
    const clearance=await page.evaluate(fps=>window.counterProof(fps),fps);
    const mix=Buffer.from(createSoundtrack(seconds)), score=Buffer.from(createSoundtrack(seconds,{foley:false}));
    const flight=(pcm)=>pcm.subarray(44+4*48000*1.70,44+4*48000*6.25);
    if(!flight(mix).equals(flight(score)))throw new Error('Unexpected flight sound');
    if(clearance.intersections)throw new Error('Counter intersection: '+JSON.stringify(clearance));
    const shared=frames.filter(f=>f.phase==='SHARED');
    const maxima={panda:Math.max(...frames.map(f=>f.pandaGap??0)),chef:Math.max(...frames.map(f=>f.chefGap??0))};
    await writeFile(resolve(output,'contact-proof.json'),JSON.stringify({metrics,clearance,flightIsMusicOnly:true,maxima,sharedFrames:shared.length,frames},null,2));
    if(shared.length<12 || shared.some(f=>!f.handoffVisible) || maxima.panda>.006 || maxima.chef>.006)
      throw new Error('Paper contact or framing failed: '+JSON.stringify(maxima));
    await page.evaluate(()=>window.renderFrame(11.7));const a=await page.screenshot();
    await page.evaluate(()=>{window.renderFrame(16.4);window.renderFrame(11.7);});const b=await page.screenshot();
    if(!a.equals(b) || errors.length)throw new Error('Frame verification: '+errors.join(', '));
    console.log(JSON.stringify({metrics,clearance,flightIsMusicOnly:true,sharedFrames:shared.length,maxima,errors}));
  } else {
    const target = resolve(output, 'panda_order_acceptance_v7.mp4');
    const soundtrack=resolve(output,'soundtrack.wav');
    await writeFile(soundtrack,createSoundtrack(seconds));
    const encoder = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(fps), '-i', 'pipe:0', '-i', soundtrack, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', target], { stdio: ['pipe', 'inherit', 'inherit'] });
    const complete = new Promise((r, reject) => { encoder.once('error', reject); encoder.once('close', code => code === 0 ? r() : reject(new Error(`ffmpeg ${code}`))); });
    for (let i = 0; i < fps * seconds; i++) {
      const meta = await page.evaluate(t => window.renderFrame(t), i / fps);
      const png = await page.screenshot({ type: 'png', timeout: 30000 });
      if (!encoder.stdin.write(png)) await new Promise(r => encoder.stdin.once('drain', r));
      if (i % 30 === 0) console.log(JSON.stringify({ frame: i, total: fps * seconds, ...meta }));
    }
    encoder.stdin.end();
    await complete;
    await page.evaluate(() => window.renderFrame(11.7));
    await page.screenshot({ path: resolve(output, 'panda_order_acceptance_v7_poster.png') });
    if (errors.length) throw new Error(errors.join('\n'));
    await writeFile(resolve(output, 'render-report.json'), JSON.stringify({ width, height, fps, seconds, frames: fps * seconds, errors, metrics, target }, null, 2));
    console.log(JSON.stringify({ complete: true, target }));
  }
} finally {
  await browser?.close();
  await new Promise(r => server.close(r));
}
