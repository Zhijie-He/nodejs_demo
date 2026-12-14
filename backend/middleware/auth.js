const jwt=require('jsonwebtoken')
const p=require('../lib/platform')
module.exports=async function auth(req,res,next){try{
 await p.ready
 const parts=(req.headers.authorization||'').split(' ')
 if(parts[0]!=='Bearer'||!parts[1])return res.status(401).json({error:'请先登录'})
 let claims;try{claims=jwt.verify(parts[1],process.env.JWT_SECRET)}catch{return res.status(401).json({error:'登录已过期，请重新登录'})}
 const user=await p.get('SELECT id,username,role,status,session_version,must_change_password,activity_ids FROM users WHERE id=?',[claims.id])
 if(!user||user.status!=='active'||claims.sessionVersion!==user.session_version||!claims.jti||await p.get('SELECT jti FROM cms_revoked_sessions WHERE jti=?',[claims.jti]))return res.status(401).json({error:'登录已失效，请重新登录'})
 req.user={id:user.id,username:user.username,role:user.role,activityIds:JSON.parse(user.activity_ids),mustChangePassword:Boolean(user.must_change_password)};req.session={jti:claims.jti,exp:claims.exp}
 if(user.must_change_password&&!['/api/users/me','/api/users/password','/api/users/logout'].includes(req.originalUrl.split('?')[0]))return res.status(403).json({error:'请先修改临时密码'})
 next()
}catch(e){next(e)}}
