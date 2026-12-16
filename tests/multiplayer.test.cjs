// Automated multiplayer test (two simulated remote users, relay path).
// Run: node tests/multiplayer.test.cjs [--delay ms] [--jitter ms] [--duplicate 0..1] [--seed n]
// See tests/README.md.
// flag-quiz online relay, finto Firebase semantica RTDB vera, diretto off.
// Due partite complete (best of 3 round, 5 domande/round) + rivincita doppio
// consenso (ospite accetta per primo) giocata fino in fondo, vincitore invertito.
// Match 1: host risponde giusto (ospite sbaglia la prima: ans sparso {1:...});
// match 2: ospite risponde giusto via evento 'a' in relay.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(root, p), (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'text/plain' }); res.end(d); } });
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const logs = [];
let errCount = 0;
function logErr(s) { errCount++; if (logs.length < 25) logs.push(s); }

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 }, reducedMotion: 'reduce' });
  const fake = fs.readFileSync(path.join(__dirname, 'fake-firebase.js'), 'utf8');
  await ctx.addInitScript(() => {
    delete window.RTCPeerConnection;
    try { localStorage.setItem('flag-quiz:sound', 'false'); } catch (e) {}
  });
  const __arg=(n,d)=>{const i=process.argv.indexOf('--'+n);return i>=0?+process.argv[i+1]:d;};
  await ctx.addInitScript(o=>{window.__FAKE_FB__=o;},{delay:__arg('delay',0),jitter:__arg('jitter',0),duplicate:__arg('duplicate',0),seed:__arg('seed',12345)});
  await ctx.route('https://www.gstatic.com/firebasejs/**', r => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fake }));
  async function mkPage(name) {
    const p = await ctx.newPage();
    p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/AudioContext/.test(m.text())) logErr(name + ' console.' + m.type() + ': ' + m.text()); });
    p.on('pageerror', e => logErr(name + ' PAGEERROR: ' + e.message + (e.stack ? ' | ' + e.stack.split('\n').slice(0, 3).join(' ') : '')));
    await p.goto(url);
    return p;
  }
  const host = await mkPage('HOST'), guest = await mkPage('GUEST');
  await sleep(500);
  await host.click('#btn-online');
  await host.waitForSelector('.ppl-btn.primary', { timeout: 20000 });
  await host.click('.ppl-btn.primary');
  await host.waitForSelector('.ppl-code', { timeout: 30000 });
  const code = (await host.$eval('.ppl-code', e => e.textContent)).trim();
  console.log('CODE', code);
  await guest.click('#btn-online');
  await guest.waitForSelector('.ppl-box .ppl-btn', { timeout: 20000 });
  const btns = await guest.$$('.ppl-box .ppl-btn');
  await btns[1].click();
  await guest.fill('.ppl-input', code);
  await guest.keyboard.press('Enter');
  await sleep(2000);

  const dom = p => p.evaluate(() => ({
    overlay: !document.getElementById('overlay').classList.contains('hidden'),
    name: document.getElementById('ov-title').textContent,
    sr: document.getElementById('prompt').textContent + '|' + document.getElementById('subject').textContent
      + '|' + Array.from(document.querySelectorAll('.ans')).map(b => b.getAttribute('aria-label') || '').join(','),
    text: document.getElementById('ov-text').textContent,
    primary: document.getElementById('ov-primary').textContent,
    qinfo: document.getElementById('qinfo').textContent,
    prompt: document.getElementById('prompt').textContent,
    subject: document.getElementById('subject').textContent,
    note: document.getElementById('note').textContent,
    banner: document.getElementById('banner').classList.contains('hidden') ? '' : document.getElementById('banner-small').textContent + ' ' + document.getElementById('banner-big').textContent,
    ans: Array.from(document.querySelectorAll('.ans')).map(b => b.getAttribute('aria-label') || ''),
    hud: document.getElementById('hud').textContent.replace(/\s+/g, ' ').trim(),
    stats: window.__pewplayNetStats ? window.__pewplayNetStats() : null,
    p0: window.__pewplayNetProbes ? window.__pewplayNetProbes.p0() : null,
    p1: window.__pewplayNetProbes ? window.__pewplayNetProbes.p1() : null,
  }));
  console.log('join HOST', JSON.stringify(await dom(host)));
  console.log('join GUEST', JSON.stringify(await dom(guest)));
  console.log('errors at join', errCount); logs.slice(0, 5).forEach(l => console.log(l));

  // indice della risposta giusta dai globali di pagina (stesse domande dal seed)
  const rightIndex = p => p.evaluate(() => {
    const prompt = document.getElementById('prompt').textContent;
    const subject = document.getElementById('subject').textContent;
    const labels = Array.from(document.querySelectorAll('.ans')).map(b => (b.getAttribute('aria-label') || '').replace(/ \(key .*\)$/, ''));
    if (/flag of/.test(prompt)) return labels.indexOf('Flag of ' + subject);
    const flagHtml = document.getElementById('flagbox').firstElementChild ? document.getElementById('flagbox').firstElementChild.outerHTML : '';
    if (!window.__flagMap) { window.__flagMap = {}; const d = document.createElement('div');
      window.FlagArt.countries.forEach(c => { d.innerHTML = window.FlagArt.svg(c[2]); window.__flagMap[d.firstElementChild.outerHTML] = c[0]; }); }
    const name = window.__flagMap[flagHtml];
    return name ? labels.indexOf(name) : -1;
  });

  async function playMatch(label, winner, guestWrongFirst) {
    const winPage = winner === 'host' ? host : guest;
    let lastKey = '', answered = 0, wrongDone = false, sameQ = 0, checkedQ = 0;
    const t0 = Date.now();
    for (let i = 0; i < 2500; i++) {
      const [h, g] = await Promise.all([dom(host), dom(guest)]);
      if (h.overlay && g.overlay && /win|Draw/.test(h.name) && /win|Draw/.test(g.name)) {
        console.log(label, 'finished in', ((Date.now() - t0) / 1000).toFixed(1), 's answered', answered,
          'HOST', h.name, '|', h.text, '|', h.primary, ' GUEST', g.name, '|', g.text, '|', g.primary,
          'sameQuestion', sameQ + '/' + checkedQ, 'errors', errCount);
        return { h, g, answered, sameQ, checkedQ };
      }
      const d = winner === 'host' ? h : g;
      const key = d.qinfo + '|' + d.sr;
      if (!d.banner && d.ans.length === 4 && d.sr && key !== lastKey) {
        // domanda attiva su entrambi? (stesso soggetto, attendo l'allineamento ospite)
        let aligned = h.sr && h.sr === g.sr;
        for (let w = 0; w < 15 && !aligned; w++) {
          await sleep(100);
          const [h2, g2] = await Promise.all([dom(host), dom(guest)]);
          aligned = h2.sr && h2.sr === g2.sr && h2.qinfo === g2.qinfo;
        }
        if (aligned) sameQ++;
        checkedQ++;
        lastKey = key;
        if (guestWrongFirst && !wrongDone) {
          wrongDone = true;
          for (let w = 0; w < 50; w++) { const gg0 = await dom(guest); if (gg0.ans.length === 4 && gg0.sr === h.sr && !gg0.banner) break; await sleep(100); }
          const ri = await rightIndex(guest);
          const wi = (ri + 1) % 4;
          await guest.locator('.ans').nth(wi).click().catch(() => {});
          await sleep(350);
          const gg = await dom(guest);
          console.log(label, 'guest wrong first (right was', ri, 'clicked', wi + '), guest note:', gg.note, 'errors', errCount);
        }
        const ri = await rightIndex(winPage);
        if (ri >= 0) { await winPage.locator('.ans').nth(ri).click().catch(() => {}); answered++; }
      }
      await sleep(130);
    }
    console.log(label, 'TIMEOUT', JSON.stringify(await dom(host)), JSON.stringify(await dom(guest)));
    return null;
  }

  const end1 = await playMatch('match1', 'host', true);

  let rematchStarted = false, end2 = null;
  if (end1) {
    await guest.click('#ov-primary');
    await sleep(900);
    const gWait = await dom(guest);
    console.log('rematch guest waiting:', gWait.overlay, '|', gWait.text, '|', gWait.primary, 'errors', errCount);
    await host.click('#ov-primary');
    for (let i = 0; i < 60 && !rematchStarted; i++) {
      const [h, g] = await Promise.all([dom(host), dom(guest)]);
      rematchStarted = !h.overlay && !g.overlay;
      if (!rematchStarted) await sleep(200);
    }
    console.log('rematch started:', rematchStarted, 'errors', errCount);
    if (rematchStarted) end2 = await playMatch('match2', 'guest', false);
  }

  const mirrored = e => {
    if (!e) return false;
    const parse = t => {
      const m = t.match(/Rounds (\d+)–(\d+) · points (\d+)–(\d+)/);
      return m ? m.slice(1) : null;
    };
    const h = parse(e.h.text), g = parse(e.g.text);
    return !!(h && g && h[0] === g[1] && h[1] === g[0] && h[2] === g[3] && h[3] === g[2]
      && ((/You win/.test(e.h.name) && /rival wins/.test(e.g.name)) || (/rival wins/.test(e.h.name) && /You win/.test(e.g.name)))
      && e.answered >= 5 && e.sameQ >= e.checkedQ - 1 && e.checkedQ >= 10);
  };
  const statsH = (await dom(host)).stats, statsG = (await dom(guest)).stats;
  console.log('stats HOST', JSON.stringify(statsH), 'GUEST', JSON.stringify(statsG));
  const ok = !!(end1 && end2 && rematchStarted && mirrored(end1) && mirrored(end2)
    && (!statsH || statsH.direct === false) && (!statsG || statsG.direct === false)); // no pewplay-net: relay is the only path
  console.log('complete:', ok, 'mirrored1', mirrored(end1), 'mirrored2', mirrored(end2));
  console.log('ERRORS', errCount);
  logs.slice(0, 20).forEach(l => console.log(l));
  await browser.close();
  server.close();
  process.exit(ok && errCount === 0 ? 0 : 1);
})().catch(e => { console.error('FATAL', e); logs.slice(0, 20).forEach(l => console.log(l)); process.exit(2); });
