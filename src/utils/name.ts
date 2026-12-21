interface NamedUser {
  displayName: string | null
  email: string | null
}

export function displayNameFor(user: NamedUser): string {
  const name = user.displayName?.trim()
  if (name) return name
  const email = user.email ?? ''
  return email ? email.split('@')[0] : 'Player'
}
