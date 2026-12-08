/**
 * 验证「事件派发结束后 e.target 是否被置为 null」——决定 StkTable.vue:1946 的崩溃是 WC 独有还是既有缺陷。
 * 运行：node test/wc/probe-event-target.mjs
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const HTML = `<!DOCTYPE html><body style="margin:0">
<div id="box" style="height:100px;overflow:auto"><div style="height:2000px">x</div></div>
<pre id="out"></pre>
<script>
const out = [];
const box = document.getElementById('box');
box.addEventListener('scroll', (e) => {
  out.push('sync target=' + (e.target ? e.target.id : String(e.target)));
  requestAnimationFrame(() => {
    let v;
    try { v = e.target ? 'ok:' + e.target.scrollTop : 'NULL'; } catch (err) { v = 'THROW:' + err.message; }
    out.push('rAF target=' + v);
    const el = e.currentTarget;
    requestAnimationFrame(() => out.push('rAF currentTarget=' + (el ? 'ok' : 'NULL')));
  });
});
box.scrollTop = 300;
// shadow 树内滚动容器：验证派发结束后 e.target 是否变为 null
const host = document.createElement('div');
document.body.appendChild(host);
const sr = host.attachShadow({ mode: 'open' });
sr.innerHTML = '<div id="sbox" style="height:100px;overflow:auto"><div style="height:2000px">x</div></div>';
sr.getElementById('sbox').addEventListener('scroll', (e) => {
  out.push('shadow sync target=' + (e.target ? e.target.id : String(e.target)));
  requestAnimationFrame(() => out.push('shadow rAF target=' + (e.target ? 'ok:' + e.target.scrollTop : 'NULL')));
});
sr.getElementById('sbox').scrollTop = 250;
setTimeout(() => {
  box.remove();
  out.push('--- detached node case ---');
  const b2 = document.createElement('div');
  b2.style.cssText = 'height:50px;overflow:auto';
  b2.innerHTML = '<div style="height:900px"></div>';
  document.body.appendChild(b2);
  b2.addEventListener('scroll', (e) => {
    requestAnimationFrame(() => out.push('detached-listener rAF target=' + (e.target ? 'ok' : 'NULL')));
  });
  b2.scrollTop = 200;
  setTimeout(() => { document.getElementById('out').textContent = out.join('\\n'); }, 300);
}, 300);
</script></body>`;

const srv = createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(HTML); });
await new Promise(r => srv.listen(5204, r));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:5204/');
await page.waitForFunction(() => document.getElementById('out').textContent.length > 0, { timeout: 10000 });
console.log(await page.textContent('#out'));
await browser.close();
srv.close();
