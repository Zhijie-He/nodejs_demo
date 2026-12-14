const express=require('express'),bcrypt=require('bcrypt'),jwt=require('jsonwebtoken'),crypto=require('crypto')
const p=require('../lib/platform'),auth=require('../middleware/auth')
const router=express.Router(),w=p.wrap
router.use(w(async(req,res,next)=>{await p.ready;res.set('Cache-Control','no-store');next()}))
const owner=(req,res,next)=>req.user.role==='owner'?next():res.status(403).json({error:'只有所有者可以管理团队成员'})
const password=value=>{if(typeof value!=='string'||value.length<12||Buffer.byteLength(value)>72)p.fail('密码须为12位以上，且不超过72字节')}
const attempts=new Map()
const registrationEnabled = () => process.env.ENABLE_PUBLIC_REGISTRATION === '1'
router.get('/registration', (req,res)=>res.json({enabled:registrationEnabled()}))
const registrations = new Map()
router.post('/register',w(async(req,res)=>{
 if (!registrationEnabled()) p.fail('当前未开放注册',403)
 const body = req.body
 if (!body || typeof body.username !== 'string' ||
     Object.keys(body).some(k=>!['username','password'].includes(k))) p.fail('注册信息格式错误')
 const name = body.username.trim()
 if (!/^[\p{L}\p{N}_.@-]{2,60}$/u.test(name)) p.fail('用户名须为 2–60 位字母、数字或 _ . @ -')
 if (/^(admin|owner|eucottage-admin)$/i.test(name)) p.fail('此用户名保留给管理账号',409)
 password(body.password)
 const now = Date.now()
 for (const [ip,v] of registrations) if (v.until <= now) registrations.delete(ip)
 const bucket = registrations.get(req.ip) || {count:0,until:now+60000}
 if (++bucket.count > 10) p.fail('注册请求过多，请稍后再试',429)
 registrations.set(req.ip,bucket)
 const hash = await bcrypt.hash(body.password,12)
 await p.transaction(async()=>{
  if (await p.get('SELECT id FROM users WHERE username=? COLLATE NOCASE',[name])) p.fail('用户名已被使用，请更换',409)
  const result = await p.run("INSERT INTO users(username,password,role,status,activity_ids,created_at) VALUES(?,?,'user','active','[]',?)",[name,hash,new Date().toISOString()])
  await p.audit({id:result.lastID,username:name},'自主注册','普通账号')
 })
 res.status(201).json({ok:true})
}))
router.post('/login',w(async(req,res)=>{
 const name=typeof req.body.username==='string'?req.body.username.trim():'';const key=req.ip+'|'+name.toLowerCase(),now=Date.now();for(const [k,v] of attempts)if(v.until<now)attempts.delete(k)
 const previous=attempts.get(key);if(previous?.count>=8)p.fail('尝试次数过多，请15分钟后重试',429)
 const user=await p.get('SELECT * FROM users WHERE username=?',[name]);const valid=typeof req.body.password==='string'&&Buffer.byteLength(req.body.password)<=72&&user&&await bcrypt.compare(req.body.password,user.password)
 if(!valid||user.status!=='active'){attempts.set(key,{count:(previous?.count||0)+1,until:previous?.until||now+900000});p.fail('用户名或密码错误，或账号已停用',401)}
 attempts.delete(key);const jti=crypto.randomUUID();const token=jwt.sign({id:user.id,sessionVersion:user.session_version},process.env.JWT_SECRET,{expiresIn:'8h',jwtid:jti})
 await p.run('UPDATE users SET last_login_at=? WHERE id=?',[new Date().toISOString(),user.id]);await p.audit(user,'登录','账号')
 res.json({token,user:{id:user.id,username:user.username,role:user.role,activityIds:JSON.parse(user.activity_ids),mustChangePassword:Boolean(user.must_change_password)}})
}))
router.get('/me',auth,w(async(req,res)=>{
 const profile = await p.get('SELECT display_name FROM user_profiles WHERE user_id=?',[req.user.id])
 res.json({...req.user,displayName:profile?.display_name || ''})
}))
router.patch('/me',auth,w(async(req,res)=>{
 const name = req.body?.displayName
 if(typeof name !== 'string' || Object.keys(req.body).length !== 1 ||
    [...name.trim()].length > 40 || /[\x00-\x1f\x7f]/.test(name)) p.fail('显示名称最多 40 个字符')
 await p.transaction(async()=>{
  await p.run('INSERT INTO user_profiles(user_id,display_name) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name',[req.user.id,name.trim()])
  await p.audit(req.user,'更新个人资料','自己的账号')
 })
 res.json({displayName:name.trim()})
}))
router.post('/logout',auth,w(async(req,res)=>{await p.run('INSERT OR IGNORE INTO cms_revoked_sessions VALUES (?,?)',[req.session.jti,req.session.exp]);await p.run('DELETE FROM cms_revoked_sessions WHERE expires_at<?',[Math.floor(Date.now()/1000)]);res.json({ok:true})}))
router.post('/password',auth,w(async(req,res)=>{password(req.body.password);const user=await p.get('SELECT * FROM users WHERE id=?',[req.user.id]);if(typeof req.body.currentPassword!=='string'||!await bcrypt.compare(req.body.currentPassword,user.password))p.fail('当前密码不正确');const hash=await bcrypt.hash(req.body.password,12);await p.transaction(async()=>{await p.run('UPDATE users SET password=?,must_change_password=0,session_version=session_version+1 WHERE id=?',[hash,user.id]);await p.audit(req.user,'修改密码','自己的账号')});res.json({ok:true,relogin:true})}))
router.get('/',auth,owner,w(async(req,res)=>res.json((await p.all('SELECT id,username,role,status,activity_ids,created_at,last_login_at,must_change_password FROM users ORDER BY id')).map(u=>({...u,activityIds:JSON.parse(u.activity_ids)})))))
const validateMember=async body=>{if(!['owner','admin','editor','viewer','user'].includes(body.role))p.fail('请选择有效角色');if(!['active','disabled'].includes(body.status))p.fail('请选择有效账号状态');if(!Array.isArray(body.activityIds)||body.activityIds.some(x=>typeof x!=='string'))p.fail('活动权限格式错误');for(const id of body.activityIds)if(!await p.get("SELECT id FROM cms_documents WHERE id=? AND kind='activity'",['activity:'+id]))p.fail('所分配的活动不存在')}
router.post('/',auth,owner,w(async(req,res)=>{await validateMember(req.body);const name=typeof req.body.username==='string'?req.body.username.trim():'';if(!/^[\p{L}\p{N}_.@-]{2,60}$/u.test(name))p.fail('用户名须为2—60位字母、数字或 _ . @ -');password(req.body.password);const hash=await bcrypt.hash(req.body.password,12);await p.transaction(async()=>{if(await p.get('SELECT id FROM users WHERE username=?',[name]))p.fail('用户名已存在');await p.run('INSERT INTO users(username,password,role,status,activity_ids,must_change_password,created_at) VALUES(?,?,?,?,?,1,?)',[name,hash,req.body.role,req.body.status,JSON.stringify([...new Set(req.body.activityIds)]),new Date().toISOString()]);await p.audit(req.user,'新增成员',name,req.body.role)});res.status(201).json({ok:true})}))
router.patch('/:id',auth,owner,w(async(req,res)=>{await validateMember(req.body);await p.transaction(async()=>{const target=await p.get('SELECT * FROM users WHERE id=?',[req.params.id]);if(!target)p.fail('成员不存在',404);if(target.role==='owner'&&target.status==='active'&&(req.body.role!=='owner'||req.body.status!=='active')){const count=await p.get("SELECT COUNT(*) n FROM users WHERE role='owner' AND status='active'");if(count.n<=1)p.fail('至少保留一位启用中的所有者')}await p.run('UPDATE users SET role=?,status=?,activity_ids=?,session_version=session_version+1 WHERE id=?',[req.body.role,req.body.status,JSON.stringify([...new Set(req.body.activityIds)]),target.id]);await p.audit(req.user,'调整成员权限',target.username,JSON.stringify({before:{role:target.role,status:target.status,activityIds:JSON.parse(target.activity_ids)},after:{role:req.body.role,status:req.body.status,activityIds:req.body.activityIds}}))});res.json({ok:true})}))
router.post('/:id/reset-password',auth,owner,w(async(req,res)=>{password(req.body.password);const hash=await bcrypt.hash(req.body.password,12);await p.transaction(async()=>{const target=await p.get('SELECT username FROM users WHERE id=?',[req.params.id]);if(!target)p.fail('成员不存在',404);await p.run('UPDATE users SET password=?,must_change_password=1,session_version=session_version+1 WHERE id=?',[hash,req.params.id]);await p.audit(req.user,'重置成员密码',target.username)});res.json({ok:true})}))
router.use(p.errors);module.exports=router
