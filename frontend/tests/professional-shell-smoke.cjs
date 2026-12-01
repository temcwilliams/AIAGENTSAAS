// Visual shell checks use intercepted disposable fixtures and never production data.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.PROFESSIONAL_SHELL_TEST_URL||'http://127.0.0.1:3214';
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('This visual fixture test must run against localhost.');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const publicPage=await browser.newPage({viewport:{width:1440,height:1000}});
  await publicPage.goto(base);
  await publicPage.getByRole('heading',{name:'Welcome back.'}).waitFor();
  assert.match(await publicPage.locator('.auth-story h2').innerText(),/Your agents[\s\S]*One clear workspace/);
  assert.equal(await publicPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

  const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/**',route=>{
   const path=new URL(route.request().url()).pathname.replace(/^\/api/,'');
   const json=value=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(value)});
   if(path==='/auth/me')return json({id:'owner',email:'owner-preview@example.invalid',role:'admin',business_id:null,business_role:'owner',email_verified:true});
   if(path==='/businesses')return json([{id:'preview',name:'Harbor & Pine'}]);
   if(path==='/businesses/preview/agents')return json([{id:'agent',name:'Front Desk Guide',model:'fixture',system_prompt:'',temperature:.7,max_tokens:1536,enabled:true}]);
   if(path==='/businesses/preview/conversations')return json([]);
   if(path==='/businesses/preview/leads')return json([]);
   if(path==='/businesses/preview/usage')return json({requests:8,conversations:4,leads:2,prompt_tokens:800,completion_tokens:200});
   if(path==='/businesses/preview/floor')return json({updated_at:new Date().toISOString(),inference:'bridge',agents:[{id:'agent',name:'Front Desk Guide',workload:'medium',enabled:true,status:'working',conversations:4,handoffs:0,requests:8,tokens:1000,last_activity:new Date().toISOString()}]});
   return route.fulfill({status:404,contentType:'application/json',body:'{"detail":"Fixture route missing"}'});
  });
  await page.goto(base);
  await page.getByRole('heading',{name:'Your agent operation, in one calm view.'}).waitFor();
  assert.equal(await page.getByRole('navigation',{name:'Workspace navigation'}).count(),1);
  assert.equal(await page.getByText('Harbor & Pine',{exact:true}).count()>0,true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole('button',{name:'Agent floor',exact:true}).click();
  await page.getByText('Meadow Commons',{exact:true}).waitFor();
  await page.setViewportSize({width:820,height:1180});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.locator('.app-sidebar').evaluate(element=>getComputedStyle(element).width), '820px');
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('PASS: professional sign-in, dashboard shell, Meadow Commons, iPad, and mobile layouts render without overflow or browser errors.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
