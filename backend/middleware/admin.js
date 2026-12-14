module.exports=(req,res,next)=>['owner','admin'].includes(req.user.role)?next():res.status(403).json({error:'此操作需要管理员权限'})
