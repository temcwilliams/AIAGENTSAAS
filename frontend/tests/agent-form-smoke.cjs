// Read/write checks use only browser-intercepted disposable fixtures, never production data.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.AGENT_FORM_TEST_URL||'http://127.0.0.1:3212';
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('This fixture test must never target a hosted or production app.');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[],saved=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/**',async route=>{
   const request=route.request(),url=new URL(request.url()),path=url.pathname.replace(/^\/api/,'');
   const json=value=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(value)});
   if(path==='/auth/me')return json({id:'owner',email:'owner-preview@example.com',role:'admin',business_id:null,business_role:'owner',email_verified:true});
   if(path==='/businesses')return json([{id:'preview',name:'Preview business'}]);
   if(path==='/businesses/preview/inference/check')return json({reachable:true,models:['small:1.5b','balanced:7b','large:14b'],profiles:{light:{model:'small:1.5b',max_tokens:512},medium:{model:'balanced:7b',max_tokens:1536},heavy:{model:'large:14b',max_tokens:4096}}});
   if(path==='/businesses/preview/agents'&&request.method()==='POST'){saved.push(request.postDataJSON());return route.fulfill({status:201,contentType:'application/json',body:JSON.stringify({id:'saved',...saved.at(-1)})})}
   if(path==='/businesses/preview/agents')return json([]);
   if(path==='/businesses/preview/conversations'||path==='/businesses/preview/leads')return json([]);
   if(path==='/businesses/preview/usage')return json({requests:0,conversations:0,leads:0,prompt_tokens:0,completion_tokens:0});
   return route.fulfill({status:404,contentType:'application/json',body:'{"detail":"Fixture route not found"}'});
  });
  await page.goto(base);
  await page.getByRole('button',{name:'Agents',exact:true}).click();
  await page.getByText('Installed AI models detected.',{exact:false}).waitFor();
  assert.equal(await page.getByLabel('Model',{exact:true}).count(),0);
  assert.equal(await page.getByLabel(/max tokens/i).count(),0);
  assert.equal(await page.getByLabel(/temperature/i).count(),0);
  await page.getByLabel('Name',{exact:true}).fill('Preview helper');
  await page.getByLabel('Workload',{exact:true}).selectOption('heavy');
  await page.getByLabel('Describe your agent',{exact:true}).fill('Answer clearly and hand uncertain questions to a person.');
  const slider=page.getByLabel('Response creativity',{exact:true});
  assert.equal(await slider.getAttribute('type'),'range');
  await slider.fill('1.6');
  await page.getByRole('button',{name:'Save agent',exact:true}).click();
  await page.waitForFunction(()=>true);
  assert.deepEqual(saved,[{name:'Preview helper',model:'large:14b',system_prompt:'Answer clearly and hand uncertain questions to a person.',temperature:1.6,max_tokens:4096,enabled:true}]);
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('PASS: model and numeric token fields hidden, detected workloads mapped correctly, system prompt renamed, creativity slider works, and mobile layout fits. No real account, model, or provider used.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
