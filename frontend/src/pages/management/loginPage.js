import { landingPage } from './destination.mjs'
import { panel, bind, passField, request, clearSession, text, showJoin, registrationOpen } from './account.js'
import { loginUser, registerUser } from '@/api/usersApi.js'

export function renderLoginPage() { renderAuth(false) }
export function renderRegistration() { renderAuth(true) }

function passwordInput(name, label, create) {
  return `<label for="pw-${name}">${label}</label>
    <div class="signin-field">${svg('lock')}
      <input id="pw-${name}" type="password" name="${name}" autocomplete="${create?'new-password':'current-password'}"
        placeholder="${name==='confirm'?text('请再次输入密码','Repeat your password'):create?text('至少 12 位，最多 72 字节','12 characters minimum, 72 bytes maximum'):text('请输入密码','Enter your password')}"
        ${create?'minlength="12"':''} required>
      <button type="button" id="${name==='password'?'reveal':'reveal-confirm'}" aria-controls="pw-${name}" aria-label="${text('显示','Show ')+label}" aria-pressed="false">${svg('eye')}</button>
    </div>`
}

function renderAuth(create) {
  const title = create ? text('创建账号','Create an account') : text('欢迎回来','Welcome back')
  document.title = title+' · EU Cottage'
  document.documentElement.lang = text('zh-CN','en')
  document.body.classList.remove('portal-body')
  const app = document.getElementById('app')
  app.innerHTML = `<div class="signin">
    <header>
      <a class="signin-logo" href="#home"><img src="assets/logos/eucottage-brand.png" alt="">
        <span>EU Cottage<small>CHINA TECH TRIP</small></span>
      </a>
      <nav><a href="#home">${svg('back')}${text('返回首页','Home')}</a>
        <button type="button" id="switch-language">${svg('world')}${text('English','中文')}</button>
      </nav>
    </header>
    <main>
      <div class="signin-card">
        <aside>
          <div class="signin-caption"><span>CHINA TECH TRIP</span>
            <p>${text('从一次相遇，<br>到下一段旅程。','New encounters.<br>New journeys.')}</p>
          </div>
        </aside>
        <section>
          <form id="${create?'register-form':'admin-login-form'}" >
            <h1>${title}</h1>
            <p class="signin-lead">${create ? text('注册 EU Cottage，收藏感兴趣的旅程。','Join EU Cottage to save your favorite journeys.') : text('登录 EU Cottage，继续你的科技旅程。','Sign in to EU Cottage to continue your journey.')}</p>
            <label for="signin-user">${text('用户名','Username')}</label>
            <div class="signin-field">${svg('user')}
              <input id="signin-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="${text('请输入用户名','Enter your username')}" required>
            </div>
            ${passwordInput('password',text('密码','Password'),create)}
            ${create?passwordInput('confirm',text('确认密码','Confirm password'),true):''}
            <p id="login-status" role="alert"></p>
            <button class="submit" type="submit" ${create?'disabled':''}><span aria-live="polite">${create?text('注册','Register'):text('登录','Sign in')}</span>${svg('next')}</button>
            ${create ? `<div class="signin-alt">${text('已有账号？','Already registered?')} <a href="#login">${text('立即登录','Sign in')}</a></div>` :
            `<div class="signin-alt" hidden id="registration-link">${text('还没有账号？','New to EU Cottage?')} <a href="#register">${text('立即注册','Create an account')}</a></div>`}
          </form>
        </section>
      </div>
    </main>
  </div>`
  const form = app.querySelector('form')
  for(const reveal of form.querySelectorAll('[aria-controls]')) reveal.onclick = () => {
    const password = reveal.previousElementSibling
    const visible = password.type === 'password'
    password.type = visible ? 'text' : 'password'
    reveal.innerHTML = svg(visible ? 'hidden' : 'eye')
    reveal.setAttribute('aria-pressed',String(visible))
  }
  app.querySelector('#switch-language').onclick = () => {
    if(form.getAttribute('aria-busy')==='true')return
    const name = form.elements.username.value
    localStorage.setItem('trip-language',text('en','zh'))
    renderAuth(create)
    app.querySelector('[name=username]').value = name
  }
  form.oninput = () => {
    if(!form.querySelector('.submit').disabled) form.querySelector('#login-status').textContent=''
  }
  if (create) {
    registrationOpen().then(open=>{
      if(open) form.querySelector('.submit').disabled=false
      else form.querySelector('#login-status').textContent=text('当前未开放注册','Registration is closed')
    }).catch(()=>{
      form.querySelector('#login-status').textContent=text('暂时无法确认注册状态，请刷新。','Please reload to check availability.')
    })
  } else showJoin(form.querySelector('#registration-link'))
  bind(form,async ({username,password})=>{
    const button = form.querySelector('.submit')
    const status = form.querySelector('#login-status')
    const label = button.querySelector('span')
    const original = label.textContent
    delete status.dataset.success
    status.textContent = ''
    form.setAttribute('aria-busy','true')
    label.textContent = create ? text('注册中…','Registering…') : text('登录中…','Signing in…')
    let result
    try {
      const credentials = {username:username.trim(),password}
      if(create){
        await registerUser(credentials)
        if(!form.isConnected)return
        history.replaceState(null,'',location.pathname+location.search+'#login')
        renderLoginPage()
        const message=app.querySelector('#login-status')
        message.dataset.success='true'
        message.textContent=text('注册成功，请输入密码登录。','Account created. Enter your password to sign in.')
        app.querySelector('[name=username]').value=credentials.username
        app.querySelector('[name=password]').focus()
        return
      }
      result = await loginUser(credentials)
    } catch (error) {
      if (error.status === 401) throw new Error(text('用户名或密码错误，或账号已停用。','Incorrect username or password, or account disabled.'))
      if (create && error.status === 429) throw new Error(text('注册请求过多，请稍后再试。','Too many requests. Try again later.'))
      if (error.status === 429) throw new Error(text('尝试次数过多，请 15 分钟后重试。','Too many attempts. Try again in 15 minutes.'))
      throw error
    } finally {
      form.removeAttribute('aria-busy')
      label.textContent = original
    }
    if (!form.isConnected) return
    localStorage.setItem('token',result.token)
    localStorage.setItem('currentUser',JSON.stringify(result.user))
    if (result.user.mustChangePassword) return renderPasswordChange()
    const target = '#' + landingPage(result.user.role)
    label.textContent = text('登录成功，正在加载…','Signed in. Loading…')
    form.setAttribute('aria-busy','true')
    if (location.hash === target) location.reload()
    else location.replace(target)
    return { navigating: true }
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
    document.querySelector('#login-status').dataset.success='true'
    document.querySelector('#login-status').textContent=text('密码已更新，请重新登录。','Password updated. Please sign in again.')
  })
}

const icons = {
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0116 0"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3m-4 5v2"/>',
  eye:'<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  hidden:'<path d="M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 14 7"/>',
  world:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  back:'<path d="M4 12h16M11 5l-7 7 7 7"/>',
  next:'<path d="M4 12h16m-7-7 7 7-7 7"/>'
}
function svg(key){
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>`
}
