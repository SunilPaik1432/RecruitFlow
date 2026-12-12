const ALGORITHM = 'required-skill-overlap-v1'

function normalizedUniqueSkills(skills) {
  if (!Array.isArray(skills)) return []

  const seen = new Set()
  const result = []

  for (const skill of skills) {
    if (typeof skill !== 'string') continue
    const normalized = skill.trim().replace(/\s+/g, ' ').toLowerCase()
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized)
      result.push(normalized)
    }
  }

  return result
}

export function matchSkills(requiredSkills, candidateSkills) {
  const required = normalizedUniqueSkills(requiredSkills)
  const candidate = new Set(normalizedUniqueSkills(candidateSkills))

  if (!required.length) {
    return {
      score: null,
      matchedSkills: [],
      missingSkills: [],
      reason: 'No required skills are defined for this job.',
      algorithm: ALGORITHM,
    }
  }

  const matchedSkills = required.filter((skill) => candidate.has(skill))
  const missingSkills = required.filter((skill) => !candidate.has(skill))

  return {
    score: Math.round((matchedSkills.length / required.length) * 100),
    matchedSkills,
    missingSkills,
    algorithm: ALGORITHM,
  }
}
