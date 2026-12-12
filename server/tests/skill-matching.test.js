import assert from 'node:assert/strict'
import test from 'node:test'
import { matchSkills } from '../src/services/skill-matching.js'

test('matching is case-insensitive, whitespace-normalized, and deduplicates both lists', () => {
  const result = matchSkills(
    [' Node.js ', 'MONGODB', 'node.js', '  Cloud   Run  '],
    ['node.JS', ' MongoDB ', 'node.js'],
  )

  assert.deepEqual(result, {
    score: 67,
    matchedSkills: ['node.js', 'mongodb'],
    missingSkills: ['cloud run'],
    algorithm: 'required-skill-overlap-v1',
  })
})

test('matching returns zero when required skills are present but none match', () => {
  assert.deepEqual(matchSkills(['Rust'], ['Go']), {
    score: 0,
    matchedSkills: [],
    missingSkills: ['rust'],
    algorithm: 'required-skill-overlap-v1',
  })
})

test('matching reports no score when there are no required skills', () => {
  assert.deepEqual(matchSkills([], ['Node.js']), {
    score: null,
    matchedSkills: [],
    missingSkills: [],
    reason: 'No required skills are defined for this job.',
    algorithm: 'required-skill-overlap-v1',
  })
  assert.equal(matchSkills(undefined, ['Node.js']).score, null)
})

test('matching ignores blank and non-string values and scores every requirement at full coverage', () => {
  assert.deepEqual(matchSkills(['', 'JavaScript', 12], ['  JAVASCRIPT  ']), {
    score: 100,
    matchedSkills: ['javascript'],
    missingSkills: [],
    algorithm: 'required-skill-overlap-v1',
  })
})
