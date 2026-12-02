import {chromium} from '@playwright/test';
import binary from '@sparticuz/chromium';
import {mkdir,writeFile} from 'node:fs/promises';
(async()=>{
 const {default:lighthouse}=await import('lighthouse');
 const browser=await chromium.launch({executablePath:await binary.executablePath(),headless:true,env:{...process.env,LD_LIBRARY_PATH:'/tmp/idrak-browser-libs/lib'},args:[...binary.args.filter(a=>a!=='--disable-web-security'&&a!=='--allow-running-insecure-content'),'--remote-debugging-port=9222']});
 try{
  const results=await lighthouse('http://localhost:3000',{port:9222,output:'json',onlyCategories:['performance','accessibility','best-practices'],logLevel:'error'});
  if(!results)throw new Error('No Lighthouse result');
  await mkdir('.cache',{recursive:true});await writeFile('.cache/lighthouse.json',results.report as string);
  const scores=Object.fromEntries(Object.entries(results.lhr.categories).map(([key,value])=>[key,Math.round((value.score||0)*100)]));console.log(JSON.stringify({scope:'Local production setup screen, not authenticated or seeded 5000 appointments',scores},null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
