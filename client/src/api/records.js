export function parseSkillList(value) {
  return value
    .split(/,|\n/)
    .map((skill) => skill.trim())
    .filter(Boolean)
}

export function toSkillText(skills = []) {
  return skills.join(', ')
}

export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

export function fullName(record = {}) {
  return [record.firstName, record.lastName].filter(Boolean).join(' ')
}
