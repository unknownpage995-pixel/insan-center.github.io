import assert from 'node:assert/strict';
(async()=>{
 const base='http://localhost:3000';let count=0;const pass=(name:string)=>console.log(`PASS HTTP ${++count}: ${name}`);
 for(const path of ['/api/patients','/auth/logout','/api/files','/api/messages'])for(const origin of ['https://evil.example',undefined,base]){
  const headers:Record<string,string>={'Content-Type':'application/json'};if(origin)headers.Origin=origin;
  const r=await fetch(base+path,{method:'POST',headers,body:'{}',redirect:'manual'});assert.equal(r.status,403);pass(`${path} rejects ${origin===base?'missing token':origin?'evil Origin':'missing Origin'}`);
 }
 const bootstrap=await fetch(base+'/api/csrf');assert.equal(bootstrap.status,200);const {token}=await bootstrap.json();const cookie=bootstrap.headers.get('set-cookie')||'';assert.match(cookie,/HttpOnly/i);assert.match(cookie,/Secure/i);assert.match(cookie,/SameSite=strict/i);assert.match(cookie,/__Host-idrak-csrf/);pass('bootstrap issues production-scoped HttpOnly cookie');
 for(const path of ['/api/patients','/auth/logout']){const r=await fetch(base+path,{method:'POST',headers:{Origin:base,Cookie:cookie.split(';')[0],'x-csrf-token':token,'Content-Type':'application/json'},body:'{}',redirect:'manual'});assert.equal(r.status,503);pass(`${path} valid CSRF reaches unconfigured DB guard`);}
 const a=await fetch(base),b=await fetch(base);const csp=a.headers.get('content-security-policy')||'';assert.notEqual(csp,b.headers.get('content-security-policy'));assert.match(csp,/nonce-/);const nonce=csp.match(/nonce-([^']+)/)?.[1];assert.ok(nonce);assert.ok((await a.text()).includes(`nonce="${nonce}"`));pass('nonce differs per response and is attached to rendered scripts');
 for(const path of ['/login','/api/csrf','/brand/idrak-symbol.webp','/not-a-page']){const r=await fetch(base+path);assert.equal(r.headers.get('x-frame-options'),'DENY');assert.ok(r.headers.get('strict-transport-security'));assert.ok(r.headers.get('permissions-policy'));assert.ok(r.headers.get('referrer-policy'));pass(`security headers on ${path}`);}
 for(const path of ['/api/files?patient_id=c0000000-0000-4000-8000-000000000001','/api/files/c0000000-0000-4000-8000-000000000001']){const r=await fetch(base+path);assert.equal(r.status,401);pass(path+' denies unauthenticated reads');}
 console.log(`HTTP checks passed: ${count}; no hosted session was used.`);
})().catch(e=>{console.error(e);process.exitCode=1});
