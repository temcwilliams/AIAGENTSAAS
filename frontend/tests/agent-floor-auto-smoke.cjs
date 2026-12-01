// Creates only a disposable browser fixture agent; never targets production data.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.AGENT_FLOOR_TEST_URL||'http://127.0.0.1:3212';
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('This fixture test must run against localhost.');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  let agent=null,floorChecks=0;
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/**',route=>{
   const request=route.request(),path=new URL(request.url()).pathname.replace(/^\/api/,'');
   const json=(value,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(value)});
   if(path==='/auth/me')return json({id:'owner',email:'floor-preview@example.invalid',role:'admin',business_id:null,business_role:'owner',email_verified:true});
   if(path==='/businesses')return json([{id:'preview',name:'Floor preview'}]);
   if(path==='/businesses/preview/inference/check')return json({reachable:true,profiles:{light:{model:'fixture:1.5b',max_tokens:512},medium:{model:'fixture:7b',max_tokens:1536},heavy:{model:'fixture:14b',max_tokens:4096}}});
   if(path==='/businesses/preview/agents'&&request.method()==='POST'){agent={id:'test-agent',...request.postDataJSON()};return json(agent,201)}
   if(path==='/businesses/preview/agents')return json(agent?[agent]:[]);
   if(path==='/businesses/preview/floor'){
    floorChecks++;
    const working=floorChecks>1;
    return json({updated_at:new Date().toISOString(),inference:'bridge',agents:agent?[{id:agent.id,name:agent.name,workload:'medium',enabled:true,status:working?'working':'ready',conversations:working?1:0,handoffs:0,requests:working?1:0,tokens:working?10:0,last_activity:working?new Date().toISOString():null}]:[]});
   }
   if(path==='/businesses/preview/conversations'||path==='/businesses/preview/leads')return json([]);
   if(path==='/businesses/preview/usage')return json({requests:0,conversations:0,leads:0,prompt_tokens:0,completion_tokens:0});
   return json({detail:'Disposable fixture route missing'},404);
  });
  await page.goto(base);
  await page.getByRole('button',{name:'Agents',exact:true}).click();
  await page.getByText('Installed AI models detected.',{exact:false}).waitFor();
  await page.getByLabel('Name',{exact:true}).fill('Floor test agent');
  await page.getByLabel('Workload',{exact:true}).selectOption('medium');
  await page.getByLabel('Describe your agent',{exact:true}).fill('Help verify the original Agent Meadow floor.');
  await page.getByRole('button',{name:'Save agent',exact:true}).click();
  await page.locator('button').filter({hasText:'Floor test agent'}).waitFor();
  assert.equal(agent.name,'Floor test agent');
  await page.getByRole('button',{name:'Agent floor',exact:true}).click();
  await page.getByText('Ready to help',{exact:true}).waitFor();
  await page.getByText('Working now',{exact:true}).waitFor({timeout:15000});
  assert.ok(floorChecks>=2,'the floor should poll without a manual refresh');
  assert.equal(await page.getByText('1',{exact:true}).count()>0,true);
  assert.deepEqual(errors,[]);
  console.log('PASS: disposable test agent appeared on Meadow Commons and changed from Ready to Working through automatic polling.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
