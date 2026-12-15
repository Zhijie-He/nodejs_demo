// Only chooses navigation. The API enforces permissions on every protected request.
export function hasStudio(role) {
  return ['owner', 'admin', 'editor', 'viewer'].includes(role)
}

export function landingPage(role) {
  return hasStudio(role) ? 'manage' : 'account'
}

export function memberPage(route, role) {
  if (route === 'saved' || route === 'account' || route === 'settings') return route
  if (route === 'login' || route === 'register') return landingPage(role)
  return hasStudio(role) ? route : 'account'
}
