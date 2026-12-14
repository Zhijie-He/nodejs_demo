// Only chooses navigation. The API enforces permissions on every protected request.
export function hasStudio(role) {
  return ['owner', 'admin', 'editor', 'viewer'].includes(role)
}

export function landingPage(role) {
  return hasStudio(role) ? 'manage' : 'travel'
}

export function memberPage(route, role) {
  if (route === 'account') return 'account'
  if (route === 'login' || route === 'register') return landingPage(role)
  return hasStudio(role) ? route : 'travel'
}
