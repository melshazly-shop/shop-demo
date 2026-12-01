'use strict';
// App-shell cache for offline cold starts. Bump VER on every deploy so updates replace old caches.
const VER='shell-2026-12-01a';
const SHELL=['/index.html','/app.css','/app.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VER).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VER).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==location.origin)return;
  if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/img/'))return;
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(resp=>{if(!resp.ok)throw new Error('http '+resp.status);const cp=resp.clone();caches.open(VER).then(c=>c.put('/index.html',cp));return resp}).catch(()=>caches.match('/index.html')));return}
  e.respondWith(caches.match(r).then(hit=>{
    const f=fetch(r).then(resp=>{if(resp.ok){const cp=resp.clone();caches.open(VER).then(c=>c.put(r,cp))}return resp}).catch(()=>hit);
    return hit||f}));
});
