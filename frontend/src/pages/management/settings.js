import { header } from '../public/portalPage.js'
import { hasStudio } from './destination.mjs'
import { text as t, request, clearSession, passField, wireSecrets } from './account.js'
import { renderLoginPage } from './loginPage.js'

const paths = {
  person:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0116 0"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3m-4 5v2"/>',
  exit:'<path d="M10 4H5v16h5m-1-8h12m-5-5 5 5-5 5"/>',
  edit:'<path d="m4 16 12-12 4 4-12 12-5 1zM13 7l4 4"/>',
  arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  back:'<path d="M20 12H4m7-7-7 7 7 7"/>'
}
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[key]}</svg>`
const roles = {
  owner:['所有者','Owner'], admin:['管理员','Administrator'], editor:['编辑者','Editor'],
  viewer:['查看者','Viewer'], user:['个人用户','Member']
}

export function renderSettings(user) {
  const app = document.getElementById('app')
  const title = t('账号设置','Account settings')
  document.documentElement.lang = t('zh-CN','en')
  document.title = title+' · EU Cottage'
  document.body.classList.add('portal-body')
  app.innerHTML = `<div class="trip-site">${header('settings')}</div>
    <main class="preferences">
      <a class="pref-back" href="#account">${icon('back')}${t('我的旅程','My journeys')}</a>
      <h1>${title}</h1>
      <div class="pref-grid">
        <aside>
          <div class="pref-cover"></div>
          <div class="pref-avatar" aria-hidden="true"></div>
          <strong id="identity"></strong>
          <span class="pref-role">${t(...(roles[user.role] || roles.user))}</span>
          <div class="pref-links">
            ${hasStudio(user.role)?`<a href="#manage">${t('进入工作台','Open studio')}${icon('arrow')}</a>`:''}
            <button id="logout">${icon('exit')}${t('退出登录','Sign out')}</button>
          </div>
        </aside>
        <div class="pref-content">
          <section aria-labelledby="profile-title">
            <h2 id="profile-title">${icon('person')}${t('个人资料','Profile')}</h2>
            <div class="pref-row">
              <div><span>${t('用户名','Username')}</span><strong id="account-name"></strong></div>
              <small>${t('用于登录，不可修改','Used to sign in · Read only')}</small>
            </div>
            <div class="pref-row" id="display-row">
              <div><span>${t('显示名称','Display name')}</span><strong id="display-name"></strong></div>
              <button id="edit" class="pref-outline">${icon('edit')}${t('编辑','Edit')}</button>
            </div>
            <form id="edit-profile" hidden>
              <label for="nickname">${t('显示名称','Display name')}</label>
              <input id="nickname" name="displayName" maxlength="40" autocomplete="nickname">
              <small>${t('用于个人首页的问候，留空时显示用户名。','Shown on your home page. Leave blank to use your username.')}</small>
              <p role="alert"></p>
              <div class="pref-buttons"><button type="button" class="cancel">${t('取消','Cancel')}</button>
              <button class="submit">${t('保存更改','Save changes')}</button></div>
            </form>
            <p role="status"></p>
          </section>
          <section aria-labelledby="security-title">
            <h2 id="security-title">${icon('lock')}${t('账号安全','Security')}</h2>
            <div class="pref-row">
              <div><strong>${t('登录密码','Password')}</strong>
              <small>${t('修改后，所有设备需要重新登录。','Changing your password signs you out on all devices.')}</small></div>
              <button class="pref-outline" id="change">${t('修改密码','Change password')}</button>
            </div>
          </section>
        </div>
      </div>
      <dialog aria-labelledby="password-title">
        <form id="change-password">
          <h2 id="password-title">${t('修改密码','Change password')}</h2>
          ${passField('currentPassword',t('当前密码','Current password'),true)}
          ${passField('password',t('新密码','New password'))}
          ${passField('confirm',t('确认新密码','Confirm new password'))}
          <p role="alert"></p>
          <div class="pref-buttons"><button type="button" class="cancel">${t('取消','Cancel')}</button>
          <button class="submit">${t('保存并重新登录','Save and sign in again')}</button></div>
        </form>
      </dialog>
    </main>`
  const find = selector => app.querySelector(selector)
  const menu = find('.menu-toggle')
  menu.onclick = () => menu.setAttribute('aria-expanded',String(find('#navigation').classList.toggle('is-open')))
  for(const b of app.querySelectorAll('[data-lang]')) b.onclick=()=>{
    localStorage.setItem('trip-language',b.dataset.lang)
    location.reload()
  }
  const root = find('.preferences')
  const edit = find('#edit')
  const row = find('#display-row')
  const form = find('#edit-profile')
  const input = form.elements.displayName
  const status = find('[role=status]')
  const error = form.querySelector('[role=alert]')
  let nickname = user.displayName || ''
  find('#account-name').textContent = user.username
  function refresh() {
    const name = nickname || user.username
    find('#identity').textContent = name
    find('.pref-avatar').textContent = [...name][0].toUpperCase()
    find('#display-name').textContent = nickname || t('未设置','Not set')
    input.value = nickname
    form.hidden = true
    row.hidden = false
  }
  refresh()
  const save = form.querySelector('.submit')
  edit.onclick = () => {
    error.textContent = status.textContent = ''
    row.hidden = true
    form.hidden = false
    save.disabled = true
    input.select()
  }
  input.oninput = () => { save.disabled = input.value.trim() === nickname }
  const cancel = form.querySelector('.cancel')
  cancel.onclick = () => { refresh(); edit.focus() }
  form.onkeydown = e => { if (e.key === 'Escape') cancel.click() }
  form.onsubmit = async e => {
    e.preventDefault()
    if (save.disabled) return
    save.disabled = cancel.disabled = input.disabled = true
    try {
      const result = await request('users/me','PATCH',{displayName:input.value})
      if (!root.isConnected) return
      nickname = result.displayName
      refresh()
      status.textContent = t('显示名称已更新','Display name updated')
      edit.focus()
    } catch (err) { error.textContent = err.message }
    finally { save.disabled = cancel.disabled = input.disabled = false }
  }
  const dialog = find('dialog')
  const passwordForm = find('#change-password')
  const alert = passwordForm.querySelector('[role=alert]')
  wireSecrets(passwordForm)
  find('#change').onclick = () => dialog.showModal()
  passwordForm.querySelector('.cancel').onclick = () => dialog.close()
  dialog.onclose = () => {
    passwordForm.reset()
    alert.textContent = ''
    for (const b of dialog.querySelectorAll('[aria-pressed=true]')) b.click()
  }
  passwordForm.onsubmit = async e => {
    e.preventDefault()
    const {currentPassword,password,confirm} = Object.fromEntries(new FormData(passwordForm))
    if (password !== confirm) {
      alert.textContent = t('两次密码不一致','Passwords do not match')
      return
    }
    const submit = passwordForm.querySelector('.submit')
    if (submit.disabled) return
    submit.disabled = true
    dialog.oncancel = event => event.preventDefault()
    passwordForm.querySelector('.cancel').disabled = true
    try {
      await request('users/password','POST',{currentPassword,password})
      clearSession()
      dialog.close()
      if (!root.isConnected) return
      history.replaceState(null,'',location.pathname+location.search+'#login')
      document.body.classList.remove('portal-body')
      renderLoginPage(false)
      find('#login-status').dataset.success='true'
      find('#login-status').textContent = t('密码已更新，请重新登录。','Password updated. Please sign in again.')
    } catch(err) { alert.textContent = err.message }
    finally {
      submit.disabled = false
      dialog.oncancel = null
      passwordForm.querySelector('.cancel').disabled = false
    }
  }
  find('#logout').onclick = async e => {
    e.currentTarget.disabled = true
    try { await request('users/logout','POST',{}) }
    catch { window.alert(t('服务器未确认退出，将清除本机登录。','Only the local session could be cleared.')) }
    clearSession()
    location.replace('#home')
  }
}
