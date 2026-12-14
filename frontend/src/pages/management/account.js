import { registerUser } from '../../api/usersApi.js'
import { request } from './studioTools.js'

const registrationOpen = async () => {
  const response = await fetch('/api/users/registration', {cache:'no-store'})
  return response.ok && (await response.json()).enabled === true
}

export async function showRegistrationLink(link) {
  try { link.hidden = !(await registrationOpen()) } catch { link.hidden = true }
}

function panel(title, fields) {
  const app = document.querySelector('#app')
  app.innerHTML = `<main class="admin-login">
    <section class="login-story">
      <a href="#home" class="login-brand">EU Cottage <span>CHINA TECH TRIP</span></a>
      <div><h1>中欧科技与文化之旅</h1><p>Technology · Culture · Exchange</p></div>
      <small>EU Cottage</small>
    </section>
    <section class="login-form-panel"><form>
      <span class="login-eyebrow">EU COTTAGE / ACCOUNT</span><h2>${title}</h2>
      ${fields}
      <p id="login-status" role="alert"></p>
      <a href="#home">← 返回网站</a>
    </form></section>
  </main>`
  return app.querySelector('form')
}

export async function renderRegistration() {
  const form = panel('创建个人账号', `
    <p>注册后可使用个人账号，不授予后台管理权限。</p>
    <label>用户名<input name="username" minlength="2" maxlength="60" autocomplete="username" required></label>
    <label>密码（至少 12 位，最多 72 字节）<input name="password" type="password" minlength="12" autocomplete="new-password" required></label>
    <label>确认密码<input name="confirm" type="password" autocomplete="new-password" required></label>
    <button disabled>注册</button>
    <a href="#account">已有账号？登录 →</a><br>`)
  const status = form.querySelector('[role=alert]')
  const button = form.querySelector('button')
  form.onsubmit = async event => {
    event.preventDefault()
    if (button.disabled) return
    const {username,password,confirm} = Object.fromEntries(new FormData(form))
    if (password !== confirm) {
      status.textContent = '两次密码不一致'
      return
    }
    button.disabled = true
    status.textContent = '正在注册…'
    try {
      await registerUser({username:username.trim(),password})
      if (form.isConnected) {
        panel('注册成功','<p>请使用刚才设置的用户名和密码登录。</p><a href="#account">立即登录 →</a><br>')
      }
    } catch (error) {
      status.textContent = error.message
      button.disabled = false
    }
  }
  try {
    if (await registrationOpen()) button.disabled = false
    else status.textContent = '当前未开放注册'
  } catch { status.textContent = '暂时无法确认注册状态，请刷新重试。' }
}

export function renderAccount(user) {
  const form = panel('我的账号', `
    <p id="account-name"></p><p>普通用户 · 无后台管理权限</p>
    <a href="#travel">浏览科技旅程 →</a>
    <button type="button">退出登录</button>`)
  form.querySelector('#account-name').textContent = user.username
  form.querySelector('button').onclick = async event => {
    event.currentTarget.disabled = true
    try { await request('users/logout','POST',{}) }
    catch { window.alert('服务器未确认退出，将清除本机登录。') }
    localStorage.removeItem('token')
    localStorage.removeItem('currentUser')
    location.hash = 'home'
  }
}
