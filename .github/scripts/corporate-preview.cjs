const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const pages=['index.html','about.html','strategy.html','partnerships.html','contact.html','consumer-products.html','technology.html','business-ventures.html'];
(async()=>{
 fs.mkdirSync('preview-screenshots',{recursive:true});
 const failures=[];
 for(const [name,engine,viewport] of [['desktop',chromium,{width:1440,height:1000}],['mobile',webkit,{width:390,height:844}]]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:name==='mobile',hasTouch:name==='mobile'});
   for(const file of pages){
    try{
     const response=await page.goto('http://127.0.0.1:8765/'+file,{waitUntil:'networkidle'});
     assert.equal(response.status(),200);
     await page.evaluate(()=>document.fonts.ready);
     assert.equal(await page.locator('img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0)),true,'broken image');
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'horizontal overflow');
     assert.match(await page.title(),/Callaway & Sons/);
     for(const href of await page.locator('a[href]').evaluateAll(links=>links.map(a=>a.getAttribute('href')))){
       if(!href||/^(https?:|mailto:|tel:)/.test(href))continue;
       const u=new URL(href,page.url());
       const res=await page.request.get(u.href.split('#')[0]); assert.equal(res.status(),200,href);
       if(u.hash){if(u.pathname===new URL(page.url()).pathname)assert.equal(await page.evaluate(id=>!!document.getElementById(id),decodeURIComponent(u.hash.slice(1))),true,href);else{const body=await res.text();assert.ok(body.includes('id="'+decodeURIComponent(u.hash.slice(1))+'"'),href);}}
     }
     await page.screenshot({path:'preview-screenshots/'+name+'-'+file.replace('.html','.png'),fullPage:true});
     if(name==='mobile'){
      const menu=page.locator('.menu'), nav=page.locator('#navigation');
      assert.equal(await menu.getAttribute('aria-expanded'),'false');
      assert.equal(await nav.isVisible(),false);
      await menu.click(); assert.equal(await menu.getAttribute('aria-expanded'),'true');
      assert.equal(await nav.isVisible(),true);
      await page.keyboard.press('Escape'); assert.equal(await menu.getAttribute('aria-expanded'),'false');
      await menu.click(); await nav.locator('a').first().click();
      assert.ok(page.url().endsWith('about.html'));
      assert.equal(await page.locator('.menu').getAttribute('aria-expanded'),'false');
     }
     console.log('PASS',name,file);
    }catch(e){failures.push(name+' '+file+': '+e.message);}
   }
  }finally{await browser.close();}
 }
 if(failures.length)throw Error(failures.join('\n'));
})().catch(e=>{console.error(e);process.exit(1)});
