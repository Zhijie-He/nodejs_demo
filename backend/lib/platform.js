const fs=require('fs'),path=require('path'),crypto=require('crypto')
const db=require('../database/db')
const run=(sql,args=[])=>new Promise((resolve,reject)=>db.run(sql,args,function(e){e?reject(e):resolve(this)}))
const get=(sql,args=[])=>new Promise((resolve,reject)=>db.get(sql,args,(e,row)=>e?reject(e):resolve(row)))
const all=(sql,args=[])=>new Promise((resolve,reject)=>db.all(sql,args,(e,rows)=>e?reject(e):resolve(rows)))
let queue=Promise.resolve()
function serial(work){const result=queue.then(work);queue=result.catch(()=>{});return result}
async function transaction(work){return serial(async()=>{await run('BEGIN IMMEDIATE');try{const result=await work();await run('COMMIT');return result}catch(e){await run('ROLLBACK');throw e}})}
const storage=process.env.CMS_STORAGE_PATH||path.join(__dirname,'../storage')
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})}
async function backup(prefix='manual') {const dir=path.join(storage,'backups');fs.mkdirSync(dir,{recursive:true});const name=prefix+'-'+Date.now()+'-'+crypto.randomBytes(3).toString('hex')+'.sqlite';await run('VACUUM INTO ?', [path.join(dir,name)]);return name}
const ready=(async()=>{
 await run('CREATE TABLE IF NOT EXISTS cms_migrations (name TEXT PRIMARY KEY, created_at TEXT NOT NULL)')
 if(!await get("SELECT name FROM cms_migrations WHERE name='team-system-v1'")){
  await backup('before-team-system')
  await transaction(async()=>{
   const cols=await all('PRAGMA table_info(users)');for(const [name,type] of Object.entries({status:"TEXT NOT NULL DEFAULT 'active'",session_version:'INTEGER NOT NULL DEFAULT 0',must_change_password:'INTEGER NOT NULL DEFAULT 0',activity_ids:"TEXT NOT NULL DEFAULT '[]'",created_at:'TEXT',last_login_at:'TEXT'}))if(!cols.some(c=>c.name===name))await run('ALTER TABLE users ADD COLUMN '+name+' '+type)
   // Only an unambiguous existing sole administrator is migrated to owner.
   const admins=await all("SELECT id FROM users WHERE role IN ('admin','owner')");if(admins.length===1)await run("UPDATE users SET role='owner' WHERE id=?",[admins[0].id])
   await run("INSERT INTO cms_migrations VALUES ('team-system-v1',?)",[new Date().toISOString()])
  })
 }
 await run('CREATE TABLE IF NOT EXISTS user_profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id), display_name TEXT NOT NULL)')
 await run('CREATE TABLE IF NOT EXISTS cms_audit (id INTEGER PRIMARY KEY, actor_id INTEGER, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT, detail TEXT, created_at TEXT NOT NULL)')
 await run('CREATE TABLE IF NOT EXISTS cms_revoked_sessions (jti TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)')
 await run('CREATE TABLE IF NOT EXISTS cms_documents (id TEXT PRIMARY KEY, kind TEXT NOT NULL, draft TEXT, published TEXT, version INTEGER NOT NULL DEFAULT 1, workflow TEXT NOT NULL DEFAULT \'draft\', updated_by TEXT, updated_at TEXT, submitted_by TEXT, submitted_at TEXT, review_note TEXT)')
 await run('CREATE TABLE IF NOT EXISTS cms_releases (id INTEGER PRIMARY KEY, document_id TEXT NOT NULL, title TEXT NOT NULL, before_content TEXT, after_content TEXT, message TEXT NOT NULL, actor TEXT NOT NULL, changes TEXT NOT NULL, edits TEXT NOT NULL, created_at TEXT NOT NULL)')
 await run('CREATE TABLE IF NOT EXISTS cms_edits (id INTEGER PRIMARY KEY, document_id TEXT NOT NULL, version INTEGER NOT NULL, actor TEXT NOT NULL, changes TEXT NOT NULL, created_at TEXT NOT NULL, release_id INTEGER)')
 await run('CREATE TABLE IF NOT EXISTS cms_assets (id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL UNIQUE, kind TEXT NOT NULL, actor TEXT NOT NULL, created_at TEXT NOT NULL)')
})()
async function audit(user,action,target,detail=''){await run('INSERT INTO cms_audit(actor_id,actor,action,target,detail,created_at) VALUES(?,?,?,?,?,?)',[user.id,user.username,action,target,detail,new Date().toISOString()])}
const privileged=user=>['owner','admin'].includes(user.role)
const canRead=(user,doc)=>privileged(user)||doc.kind==='activity'&&user.activityIds.includes(doc.id.slice(9))
const canWrite=(user,doc)=>privileged(user)||user.role==='editor'&&canRead(user,doc)
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next)
const errors=(e,req,res,next)=>{if(!e.status)console.error('CMS:',e.message);res.status(e.status||500).json({error:e.status?e.message:'服务暂时不可用，请稍后重试'})}
module.exports={db,run,get,all,serial,transaction,storage,backup,ready,fail,audit,privileged,canRead,canWrite,wrap,errors}
