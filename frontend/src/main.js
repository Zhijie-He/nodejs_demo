import { memberPage } from './pages/management/destination.mjs'
import { renderRegistration, clearSession, renderAccountError } from './pages/management/account.js'
import { renderLoginPage, renderPasswordChange } from '@/pages/management/loginPage.js'
import { getCurrentUser } from '@/api/usersApi.js'
import { renderPortalPage } from '@/pages/public/portalPage.js'

const memberRoutes = ['login','account','settings','register','manage','content','legacy-events']
async function startApp() {
  document.body.classList.remove('portal-body')
  const route = location.hash.slice(1) || 'home'
  if (!memberRoutes.includes(route)) return renderPortalPage(route)
  window.scrollTo(0,0)
  const studio = ['manage','content','legacy-events'].includes(route)
  const signedOut = () => route === 'register' ? renderRegistration() : renderLoginPage(studio)
  if (!localStorage.getItem('token')) return signedOut()
  const current = () => location.hash === '#' + route
  try {
    const user = await getCurrentUser()
    if (!current()) return
    localStorage.setItem('currentUser',JSON.stringify(user))
    if (user.mustChangePassword) return renderPasswordChange()
    const destination = memberPage(route,user.role)
    if (destination !== route) return location.replace('#' + destination)
    if (destination === 'settings') {
      const { renderSettings } = await import('./pages/management/settings.js')
      if (current()) renderSettings(user)
      return
    }
    if (destination === 'account') {
      const { renderMemberHome } = await import('./pages/public/memberHome.js')
      if (current()) return await renderMemberHome(user)
      return
    }
    if (route === 'legacy-events') {
      const {renderEventsPage} = await import('@/pages/management/eventsPage.js')
      if (current()) await renderEventsPage()
    } else {
      const {renderContentPage} = await import('@/pages/management/contentPage.js')
      if (current()) await renderContentPage()
    }
  } catch (error) {
    if (!current()) return
    if (error.status === 401) {
      clearSession()
      return signedOut()
    }
    renderAccountError()
  }
}
window.addEventListener('hashchange', startApp)
startApp()
