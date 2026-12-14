import { registerUser } from '../../api/usersApi.js'
import { readApiResponse } from '../../api/readApiResponse.mjs'

export function text(zh,en) {
  const pref=localStorage.getItem('trip-language')
  return (pref ? pref==='zh' : navigator.language.startsWith('zh')) ? zh : en
}
export function clearSession(){
  localStorage.removeItem('token')
  localStorage.removeItem('currentUser')
}
export async function request(path,method,body){
  const response=await fetch('/api/'+path,{
    method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+localStorage.getItem('token')},
    body:JSON.stringify(body)
  })
  return readApiResponse(response)
}
async function registrationOpen(){
  const r=await fetch('/api/users/registration',{cache:'no-store'})
  return (await readApiResponse(r)).enabled === true
}
export async function showJoin(link){
  try {link.hidden=!(await registrationOpen())} catch {link.hidden=true}
}
export function field(name,label){
  return `<label>${label}<input name="${name}" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>`
}
export function passField(name,label,current=false){
  const hint=!current && name==='password' ? `<small>${text('至少 12 位，最多 72 字节','At least 12 characters, up to 72 bytes')}</small>`:''
  return `<label for="pw-${name}">${label}</label><div class="secret">
    <input id="pw-${name}" name="${name}" type="password" required ${current?'autocomplete="current-password"':'minlength="12" autocomplete="new-password"'}>
    <button type="button" aria-controls="pw-${name}" aria-pressed="false">${text('显示','Show')}</button></div>${hint}`
}
export function panel(title,content){
  document.documentElement.lang=text('zh-CN','en')
  document.title=title+' · EU Cottage'
  const app=document.getElementById('app')
  app.innerHTML=`<main class="member-shell">
    <aside><a href="#home" class="member-brand">EU Cottage</a>
    <div><small>CHINA TECH TRIP &nbsp; / &nbsp; HANGZHOU</small>
    <p>${text('从一次相遇，<br>到下一段旅程。','New encounters.<br>New journeys.')}</p></div></aside>
    <section><form>
    <div class="member-bar"><a href="#home">← ${text('返回首页','Home')}</a>
    <button type="button" id="switch-language">${text('English','中文')}</button></div>
    <h1>${title}</h1>${content}<p id="login-status" role="alert"></p>
    </form></section></main>`
  const form=app.querySelector('form')
  form.querySelector('#switch-language').onclick=()=>{
    localStorage.setItem('trip-language',text('en','zh'))
    location.reload()
  }
  for(const button of form.querySelectorAll('.secret button')){
    button.onclick=()=>{
      const input=button.previousElementSibling
      const visible=input.type==='password'
      input.type=visible?'text':'password'
      button.textContent=visible?text('隐藏','Hide'):text('显示','Show')
      button.setAttribute('aria-pressed',String(visible))
    }
  }
  return form
}
export function bind(form,action){
  form.onsubmit=async e=>{
    e.preventDefault()
    const submit=form.querySelector('.submit')
    if(submit.disabled)return
    const data=Object.fromEntries(new FormData(form))
    const status=form.querySelector('[role=alert]')
    if('confirm' in data && data.password!==data.confirm){
      status.textContent=text('两次密码不一致','Passwords do not match')
      return
    }
    submit.disabled=true
    status.textContent=text('正在处理…','Please wait…')
    try{
      await action(data)
      status.textContent=''
    }catch(error){
      status.textContent=error instanceof TypeError ? text('连接中断，请检查网络后重试。','Connection lost. Please try again.') : error.message
    }finally{submit.disabled=false}
  }
}
export async function renderRegistration(){
  const form=panel(text('创建个人账号','Create your account'),`
    ${field('username',text('用户名','Username'))}
    <small>${text('2–60 位字母、数字或 _ . @ -','2–60 letters, digits or _ . @ -')}</small>
    ${passField('password',text('密码','Password'))}
    ${passField('confirm',text('确认密码','Confirm password'))}
    <button class="submit" disabled>${text('注册','Register')} ↗</button>
    <a href="#login">${text('已有账号？登录','Already registered? Sign in')}</a>`)
  bind(form,async ({username,password})=>{
    await registerUser({username:username.trim(),password})
    if(form.isConnected)panel(text('注册成功','Account created'),`<a class="submit" href="#login">${text('立即登录','Sign in')} ↗</a>`)
  })
  const status=form.querySelector('[role=alert]')
  try{
    if(await registrationOpen())form.querySelector('.submit').disabled=false
    else status.textContent=text('当前未开放注册','Registration is closed')
  }catch{status.textContent=text('暂时无法确认注册状态，请刷新。','Please reload to check availability.')}
}
export function renderAccountError(){
  panel(text('暂时无法加载账号','Account unavailable'),`<button type="button" class="submit">${text('重新加载','Reload')}</button>`).querySelector('button.submit').onclick=()=>location.reload()
}
export function renderAccount(user){
  const form=panel(text('账号设置','Account settings'),`
    <p id="account-name"></p>
    <label>${text('显示名称','Display name')}<input name="displayName" maxlength="40" autocomplete="nickname"></label>
    <button class="submit">${text('保存资料','Save profile')}</button>
    <p role="status"></p>
    <div class="actions">
    <a href="#account">${text('个人首页','My journeys')} ↗</a>
    ${user.role!=='user'?`<a href="#manage">${text('管理后台','Studio')} ↗</a>`:''}
    <button type="button" id="change">${text('修改密码','Change password')}</button>
    <button type="button" id="logout">${text('退出登录','Sign out')}</button></div>`)
  form.querySelector('#account-name').textContent=text('用户名 · ','Username · ')+user.username
  form.elements.displayName.value=user.displayName||''
  bind(form,async ({displayName})=>{
    const saved=await request('users/me','PATCH',{displayName})
    form.elements.displayName.value=saved.displayName
    form.querySelector('[role=status]').textContent=text('已保存','Saved')
  })
  form.elements.displayName.oninput=()=>form.querySelector('[role=status]').textContent=''
  form.querySelector('#change').onclick=async()=>{
    const {renderPasswordChange}=await import('./loginPage.js')
    if(form.isConnected)renderPasswordChange(false)
  }
  form.querySelector('#logout').onclick=async()=>{
    try{await request('users/logout','POST',{})}
    catch{window.alert(text('服务器未确认退出，将清除本机登录。','Only the local session could be cleared.'))}
    clearSession()
    location.replace('#home')
  }
}
