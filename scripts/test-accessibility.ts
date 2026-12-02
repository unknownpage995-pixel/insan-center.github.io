import {build} from 'esbuild';
import {chromium} from '@playwright/test';
import binary from '@sparticuz/chromium';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
(async()=>{
const bundle=await build({stdin:{contents:`
import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import Dialog from './components/modals/focus-dialog';
import Receipt from './components/modals/receipt';
function Fixture(){const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[receipt,setReceipt]=useState(false);return <><div className="main-shell"><button id="trigger" onClick={()=>setOpen(true)}>Open</button><button id="receipt" onClick={()=>setReceipt(true)}>Receipt</button></div>{open&&<Dialog busy={busy} onClose={()=>setOpen(false)}><h2 id="modal-title">Test</h2><input id="first" aria-label="First"/><button id="busy" onClick={()=>setBusy(!busy)}>Toggle busy</button><button id="last" onClick={()=>setOpen(false)}>Close</button></Dialog>}{receipt&&<Receipt receipt={{id:'synthetic-id',patient:'SYNTHETIC <script>unsafe</script>',amount:12,method:'نقدي',created_at:'2026-12-02T10:00:00Z'}} center="مركز اختبار" currency="ILS" onClose={()=>setReceipt(false)}/>}</>};createRoot(document.getElementById('root')!).render(<Fixture/>);
`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',platform:'browser',jsx:'automatic'});
const browser=await chromium.launch({executablePath:await binary.executablePath(),headless:true,env:{...process.env,LD_LIBRARY_PATH:'/tmp/idrak-browser-libs/lib'},args:binary.args.filter(a=>a!=='--disable-web-security'&&a!=='--allow-running-insecure-content')});
let passed=0;function pass(name:string){console.log(`PASS UX ${++passed}: ${name}`)}
try{
 const page=await browser.newPage();await page.setContent('<html lang="ar" dir="rtl"><body><div id="root"></div></body></html>');await page.addScriptTag({content:bundle.outputFiles[0].text});
 await page.locator('#trigger').click();await page.getByRole('dialog').waitFor();assert.equal(await page.locator('#first').evaluate(e=>e===document.activeElement),true);pass('focus enters dialog');
 await page.locator('#first').press('Shift+Tab');assert.equal(await page.locator('#last').evaluate(e=>e===document.activeElement),true);pass('reverse Tab wraps to last control');
 await page.locator('#last').press('Tab');assert.equal(await page.locator('#first').evaluate(e=>e===document.activeElement),true);pass('Tab wraps to first control');
 assert.equal(await page.locator('.main-shell').evaluate(e=>(e as HTMLElement).inert),true);pass('background is inert');
 await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),0);assert.equal(await page.locator('#trigger').evaluate(e=>e===document.activeElement),true);pass('Escape closes and restores trigger focus');
 assert.equal(await page.locator('.main-shell').evaluate(e=>(e as HTMLElement).inert),false);pass('inert removed on close');
 await page.locator('#trigger').click();await page.locator('#busy').click();await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),1);assert.equal(await page.getByRole('dialog').getAttribute('aria-busy'),'true');pass('busy dialog refuses Escape');
 await page.locator('#busy').click();await page.keyboard.press('Escape');await page.locator('#receipt').click();await page.getByRole('heading',{name:/إيصال دفعة/}).waitFor();assert.match(await page.locator('[data-receipt]').innerText(),/synthetic-id/);assert.match(await page.locator('[data-receipt]').innerText(),/<script>unsafe<\/script>/);assert.equal(await page.locator('[data-receipt] script').count(),0);pass('single receipt renders escaped data');
 await page.evaluate(()=>{(window as any).printed=false;window.print=()=>{(window as any).printed=true;}});await page.getByRole('button',{name:'طباعة الإيصال',exact:true}).click();assert.equal(await page.evaluate(()=>(window as any).printed),true);pass('receipt print action invokes browser print');
 await page.addStyleTag({content:await readFile('app/globals.css','utf8')});await page.emulateMedia({media:'print'});assert.notEqual(await page.locator('.modal-backdrop').evaluate(e=>getComputedStyle(e).display),'none');assert.equal(await page.locator('[data-receipt]').evaluate(e=>getComputedStyle(e).visibility),'visible');assert.equal(await page.locator('.no-print').evaluate(e=>getComputedStyle(e).display),'none');pass('print stylesheet shows receipt and hides controls');
 await mkdir('.cache',{recursive:true});await writeFile('.cache/accessibility-results.json',JSON.stringify({passed,scope:'isolated real React components in Chromium; no hosted auth'},null,2));
}finally{await browser.close()}

})().catch(e=>{console.error(e);process.exitCode=1});
