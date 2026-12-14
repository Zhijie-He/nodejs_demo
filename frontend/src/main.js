import { renderRegistration, renderAccount } from './pages/management/account.js'
import { renderContentPage } from '@/pages/management/contentPage.js'
import { renderLoginPage, renderPasswordChange } from '@/pages/management/loginPage.js'
import { renderEventsPage } from '@/pages/management/eventsPage.js'
import { renderPortalPage } from '@/pages/public/portalPage.js'
import { getCurrentUser } from '@/api/usersApi.js'

async function renderManagement(legacy = false) {
  const token = localStorage.getItem('token')

  if (!token) {
    renderLoginPage()
    return
  }

  try {
    const user = await getCurrentUser()
    localStorage.setItem('currentUser', JSON.stringify(user))
    if(user.mustChangePassword){renderPasswordChange();return}
    if(['owner','admin','editor','viewer'].includes(user.role)) { if(legacy) await renderEventsPage(); else await renderContentPage() }
    else renderAccount(user)
  } catch (error) {
    localStorage.removeItem('token')
    localStorage.removeItem('currentUser')
    renderLoginPage()
  }
}

async function startApp() {
  document.body.classList.remove('portal-body')
  const route = window.location.hash.slice(1) || 'home'

  if (route === 'register' && !localStorage.getItem('token')) return renderRegistration()
  if (route === 'account' || route === 'register') return renderManagement()
  if (route === 'content') { await renderManagement(); return }
  if (route === 'legacy-events') { await renderManagement(true); return }

  if (route === 'manage') {
    await renderManagement()
    return
  }

  await renderPortalPage(route)
}

window.addEventListener('hashchange', startApp)
startApp()
