import { landingPage } from './destination.mjs'
import { panel, bind, field, passField, request, clearSession, text, showJoin } from './account.js'
import { loginUser } from '@/api/usersApi.js'

export function renderLoginPage(studio = ['#manage','#content','#legacy-events'].includes(location.hash)) {
  const form = panel(studio ? text('团队登录','Team sign in') : text('欢迎回来','Welcome back'), `
    ${field('username',text('用户名','Username'))}
    ${passField('password',text('密码','Password'),true)}
    <button class="submit">${text('登录','Sign in')} ↗</button>
    <a href="#register" hidden id="registration-link">${text('没有账号？创建个人账号','Create a personal account')}</a>`)
  form.id='admin-login-form'
  showJoin(form.querySelector('#registration-link'))
  bind(form,async ({username,password})=>{
    const result = await loginUser({username:username.trim(),password})
    if (!form.isConnected) return
    localStorage.setItem('token',result.token)
    localStorage.setItem('currentUser',JSON.stringify(result.user))
    if (result.user.mustChangePassword) return renderPasswordChange()
    const target = '#' + landingPage(result.user.role)
    if (location.hash === target) location.reload()
    else location.replace(target)
  })
}

export function renderPasswordChange(required=true) {
  const form = panel(text('修改密码','Change password'),`
    ${passField('currentPassword',text('当前密码','Current password'),true)}
    ${passField('password',text('新密码','New password'))}
    ${passField('confirm',text('确认新密码','Confirm new password'))}
    <button class="submit">${text('保存并重新登录','Save and sign in again')}</button>
    <button type="button" id="back">${required?text('退出登录','Sign out'):text('取消','Cancel')}</button>`)
  form.querySelector('#back').onclick=async()=>{
    if(!required) return location.reload()
    try { await request('users/logout','POST',{}) } finally { clearSession(); location.reload() }
  }
  bind(form,async ({currentPassword,password})=>{
    await request('users/password','POST',{currentPassword,password})
    clearSession()
    renderLoginPage()
    document.querySelector('#login-status').textContent=text('密码已更新，请重新登录。','Password updated. Please sign in again.')
  })
}
