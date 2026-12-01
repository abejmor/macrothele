export const getUserInitials = (
  name: string,
  maxInitials: number = 2
): string => {
  if (!name) {
    return ''
  }

  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(part => part[0])
    .join('')
    .toUpperCase()
    .slice(0, maxInitials)
}
