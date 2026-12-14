const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto')
const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'eucottage-team-'))
process.env.CMS_DB_PATH=path.join(temp,'test.sqlite');process.env.CMS_STORAGE_PATH=path.join(temp,'storage');process.env.JWT_SECRET=crypto.randomBytes(32).toString('hex')
const express=require(root+'/backend/node_modules/express'),bcrypt=require(root+'/backend/node_modules/bcrypt'),db=require(root+'/backend/database/db')
const run=(sql,args=[])=>new Promise((resolve,reject)=>db.run(sql,args,e=>e?reject(e):resolve()))
let server,base,owner,editor,viewer,editorId,scope
const password='temporary-test-password-2026',newPassword='personal-test-password-2026'
async function call(url,method='GET',body,token=owner){const response=await fetch(base+'/api/'+url,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json()}}
async function login(name,pw=password){const r=await call('users/login','POST',{username:name,password:pw},null);assert.equal(r.status,200,JSON.stringify(r.data));return r.data.token}
async function draft(token=owner){const r=await call('content/draft','GET',null,token);assert.equal(r.status,200,JSON.stringify(r.data));return r.data}
async function save(id,value,token=owner,version){const current=await draft(token);return call('content/draft','PUT',{updates:[{id,version:version??current.resources.find(r=>r.id===id)?.version??0,value}]},token)}
test('team system: migration, scoped access, publishing, session revocation and backups',async t=>{
 try{
  delete process.env.ENABLE_PUBLIC_REGISTRATION
  const hash=await bcrypt.hash(password,4);await run("INSERT INTO users(username,password,role) VALUES('owner',?,'admin')",[hash]);
  const seed=structuredClone(require(root+'/backend/content/default.json'));seed.settings.email='preserved@example.com';
  seed.feedback.push({year:2027,name:'fixture',text:'private-fixture',approved:false})
  await run('CREATE TABLE site_content(id INTEGER PRIMARY KEY,draft TEXT,published TEXT,version INTEGER,updated_at TEXT)');await run('INSERT INTO site_content VALUES(1,?,?,11,?)',[JSON.stringify(seed),JSON.stringify(seed),new Date().toISOString()]);
  const app=express();app.use(express.json({limit:'1mb'}));app.use('/api/users',require(root+'/backend/routes/users'));app.use('/api/content',require(root+'/backend/routes/content'));app.use('/api/studio',require(root+'/backend/routes/studio'));app.use(express.static(root+'/frontend'));
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});base='http://127.0.0.1:'+server.address().port;
  owner=await login('owner');const original=await draft();scope='activity:'+original.content.activities[0].id;const other='activity:'+original.content.activities[1].id;
  await t.test('anonymous response omits unapproved feedback without changing the draft',async()=>{
   assert.ok(original.content.feedback.some(f=>f.text==='private-fixture'))
   const result=await call('content','GET',null,null)
   assert.equal(result.status,200)
   assert.equal(JSON.stringify(result.data).includes('private-fixture'),false)
  })
  await t.test('migration preserves existing content and promotes sole admin',async()=>{assert.equal(original.user.role,'owner');assert.equal(original.content.settings.email,'preserved@example.com');assert.equal(original.content.activities.length,2);assert.ok(fs.readdirSync(process.env.CMS_STORAGE_PATH+'/backups').some(n=>n.startsWith('before-')));assert.equal((await call('content/draft','GET',null,null)).status,401);assert.equal((await call('users/register','POST',{username:'outsider',password})).status,403)})
  await t.test('self registration never grants studio access',async()=>{
   process.env.ENABLE_PUBLIC_REGISTRATION='1'
   const register=body=>call('users/register','POST',body,null)
   const details={username:'visitor',password}
   assert.equal((await register({...details,username:' ' })).status,400)
   assert.equal((await register({...details,password:'short'})).status,400)
   assert.equal((await register({...details,role:'owner'})).status,400)
   assert.equal((await register({...details,username:'Admin'})).status,409)
   assert.equal((await register(details)).status,201)
   assert.equal((await register({...details,username:'Visitor'})).status,409)
   const token=await login(details.username)
   const me=(await call('users/me','GET',null,token)).data
   assert.equal(me.role,'user')
   assert.deepEqual(me.activityIds,[])
   assert.equal((await call('users/me','PATCH',{displayName:'A',role:'owner'},token)).status,400)
   assert.equal((await call('users/me','PATCH',{displayName:' Alice '},token)).status,200)
   const updated=(await call('users/me','GET',null,token)).data
   assert.equal(updated.displayName,'Alice')
   assert.equal(updated.role,'user')
   assert.equal((await call('users/me')).data.displayName,'')
   for(const url of ['content/draft','studio/assets','users']) {
    assert.equal((await call(url,'GET',null,token)).status,403)
   }
   assert.equal((await call('users/logout','POST',{},token)).status,200)
   assert.equal((await call('users/me','GET',null,token)).status,401)
   delete process.env.ENABLE_PUBLIC_REGISTRATION
  })
  await t.test('members must change temporary password and only owner manages members',async()=>{for(const role of ['editor','viewer','admin'])assert.equal((await call('users','POST',{username:role,password,role,status:'active',activityIds:[scope.slice(9)]})).status,201);editor=await login('editor');assert.equal((await call('content/draft','GET',null,editor)).status,403);assert.equal((await call('users/password','POST',{currentPassword:password,password:newPassword},editor)).status,200);assert.equal((await call('users/me','GET',null,editor)).status,401);editor=await login('editor',newPassword);viewer=await login('viewer');await call('users/password','POST',{currentPassword:password,password:newPassword},viewer);viewer=await login('viewer',newPassword);assert.equal((await call('users','GET',null,editor)).status,403);const members=(await call('users')).data;editorId=members.find(x=>x.username==='editor').id})
  await t.test('editor is limited to assigned activity; viewer cannot write',async()=>{const state=await draft(editor);assert.equal(state.content.activities.length,1);assert.equal((await save(other,original.content.activities[1],editor,1)).status,403);assert.equal((await save('settings',{email:'stolen@example.com'},editor,1)).status,403);const value=structuredClone(state.content.activities[0]);value.en='Editor updated programme';assert.equal((await save(scope,value,viewer)).status,403);assert.equal((await save(scope,value,editor)).status,200);assert.equal((await call('content/publish','POST',{id:scope,version:2,message:'unauthorized'},editor)).status,403);assert.equal((await call('content/changes/'+encodeURIComponent(other),'GET',null,editor)).status,403)})
  await t.test('concurrent unrelated save succeeds, stale same-resource save fails',async()=>{const state=await draft();const revision=state.resources.find(x=>x.id===scope).version;assert.equal((await save('settings',{email:'new@example.com'})).status,200);const value=structuredClone(state.content.activities.find(x=>'activity:'+x.id===scope));value.zh='测试活动';assert.equal((await save(scope,value,owner,revision)).status,200);assert.equal((await save(scope,value,editor,revision)).status,409)})
  await t.test('submission, review and single-resource publish preserve unrelated drafts',async()=>{let state=await draft(editor),revision=state.resources[0].version;assert.equal((await call('content/submit','POST',{id:scope,version:revision},editor)).status,200);assert.equal((await draft()).resources.find(x=>x.id===scope).workflow,'review');assert.equal((await call('content/return','POST',{id:scope,version:revision,message:'请补充说明'})).status,200);state=await draft(editor);assert.equal(state.resources[0].reviewNote,'请补充说明');await call('content/submit','POST',{id:scope,version:revision},editor);assert.equal((await call('content/publish','POST',{id:scope,version:revision,message:''})).status,400);assert.equal((await call('content/publish','POST',{id:scope,version:revision,message:'调整活动安排'})).status,200);const publicData=(await call('content','GET',null,null)).data;assert.equal(publicData.settings.email,'preserved@example.com');assert.equal(publicData.activities.find(x=>'activity:'+x.id===scope).en,'Editor updated programme');assert.equal((await draft()).content.settings.email,'new@example.com');const history=(await call('content/history')).data;assert.equal(history[0].message,'调整活动安排');assert.ok(JSON.parse(history[0].edits).some(e=>e.actor==='editor'));assert.ok(JSON.parse(history[0].changes).length)})
  await t.test('restore selected revision only changes its draft',async()=>{const history=(await call('content/history')).data;const state=await draft();assert.equal((await call('content/restore/'+history[0].id,'POST',{version:state.resources.find(x=>x.id===scope).version,which:'before'})).status,200);assert.equal((await draft()).content.settings.email,'new@example.com');assert.equal((await call('content','GET',null,null)).data.activities.find(x=>'activity:'+x.id===scope).en,'Editor updated programme')})
  await t.test('editing after submission resets review; pages publish independently',async()=>{let state=await draft();let resource=state.resources.find(x=>x.id===scope);await call('content/submit','POST',{id:scope,version:resource.version},editor);const value=structuredClone(state.content.activities.find(x=>'activity:'+x.id===scope));value.type='进一步修改';assert.equal((await save(scope,value,editor)).status,200);assert.equal((await draft()).resources.find(x=>x.id===scope).workflow,'draft');const library=structuredClone(state.content.organisationLibrary);library[0].en+=' updated';assert.equal((await save('organisations',library)).status,200);state=await draft();const page=state.resources.find(x=>x.id==='settings');assert.equal((await call('content/publish','POST',{id:page.id,version:page.version,message:'更新邮箱'})).status,200);assert.equal((await call('content','GET',null,null)).data.settings.email,'new@example.com');assert.notEqual((await call('content','GET',null,null)).data.organisationLibrary[0].en,library[0].en)})
  await t.test('asset registration validates URLs and viewer cannot add links',async()=>{assert.equal((await call('studio/assets','POST',{name:'unsafe',url:'javascript:alert(1)'})).status,400);assert.equal((await call('studio/assets','POST',{name:'资料',url:'https://example.com/video'},viewer)).status,403);assert.equal((await call('studio/assets','POST',{name:'资料',url:'https://example.com/video'},editor)).status,200);assert.ok((await call('studio/assets')).data.some(x=>x.name==='资料'));const response=await fetch(base+'/api/content/image',{method:'POST',headers:{Authorization:'Bearer '+owner,'Content-Type':'image/png'},body:'not an image'});assert.equal(response.status,400)})
  await t.test('disabled accounts and changed permissions revoke sessions immediately',async()=>{assert.equal((await call('users/'+editorId,'PATCH',{role:'editor',status:'disabled',activityIds:[scope.slice(9)]})).status,200);assert.equal((await call('content/draft','GET',null,editor)).status,401);assert.equal((await call('users/login','POST',{username:'editor',password:newPassword},null)).status,401);assert.equal((await call('users/1','PATCH',{role:'admin',status:'active',activityIds:[]})).status,400);assert.equal((await call('users/'+editorId,'PATCH',{role:'editor',status:'active',activityIds:[]})).status,200);editor=await login('editor',newPassword);assert.equal((await draft(editor)).content.activities.length,0)})
  await t.test('backups and audit are protected, logout revokes token',async()=>{assert.equal((await call('studio/backups','POST',{},editor)).status,403);const backup=await call('studio/backups','POST',{});assert.equal(backup.status,200);assert.ok(fs.existsSync(process.env.CMS_STORAGE_PATH+'/backups/'+backup.data.name));const audit=(await call('studio/audit')).data;assert.ok(audit.some(x=>x.action==='发布内容'));assert.equal((await call('studio/audit','GET',null,editor)).status,403);assert.equal((await call('users/logout','POST',{},editor)).status,200);assert.equal((await call('users/me','GET',null,editor)).status,401)})
 }finally{if(server)await new Promise(r=>server.close(r));await new Promise(r=>db.close(r));fs.rmSync(temp,{recursive:true,force:true})}
})
