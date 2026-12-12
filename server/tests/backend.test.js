import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, beforeEach, test } from 'node:test'
import mongoose from 'mongoose'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { validateEnvironment } from '../src/config/env.js'
import Activity from '../src/models/Activity.js'
import Application from '../src/models/Application.js'
import Candidate from '../src/models/Candidate.js'
import Job from '../src/models/Job.js'
import User from '../src/models/User.js'

const TEST_DATABASE_NAME = 'recruitflow_test'
const testPassword = `T-${randomBytes(24).toString('base64url')}`

function assertTestDatabaseUri(uri) {
  let url
  let databaseName
  try {
    url = new URL(uri)
    databaseName = decodeURIComponent(url.pathname.slice(1))
  } catch {
    throw new Error('TEST_MONGODB_URI must be a valid MongoDB URI for recruitflow_test.')
  }

  if (
    !['mongodb:', 'mongodb+srv:'].includes(url.protocol)
    || !url.hostname
    || databaseName !== TEST_DATABASE_NAME
  ) {
    throw new Error(`Refusing to run tests: TEST_MONGODB_URI must name only ${TEST_DATABASE_NAME}.`)
  }
  return uri
}

const testUri = assertTestDatabaseUri(
  process.env.TEST_MONGODB_URI || `mongodb://127.0.0.1:27017/${TEST_DATABASE_NAME}`,
)

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = testUri
process.env.JWT_SECRET = randomBytes(32).toString('hex')
process.env.CSRF_SECRET = randomBytes(32).toString('hex')
process.env.CLIENT_ORIGIN = 'http://localhost:5173'

const app = createApp()
const models = [Activity, Application, Candidate, Job, User]

async function createRecruiter(email, name = 'Test Recruiter') {
  const agent = request.agent(app)
  const csrfResponse = await agent.get('/api/v1/auth/csrf').expect(200)
  const csrfToken = csrfResponse.body.data.csrfToken
  const response = await agent
    .post('/api/v1/auth/register')
    .set('X-CSRF-Token', csrfToken)
    .send({ name, email, password: testPassword })
    .expect(201)

  const sessionCookie = [].concat(response.headers['set-cookie'] ?? [])
    .find((cookie) => cookie.startsWith('recruitflow_session='))
  return { agent, csrfToken, user: response.body.data, sessionCookie }
}

function mutating(agent, csrfToken, method, path) {
  return agent[method](path).set('X-CSRF-Token', csrfToken)
}

async function createCandidate(recruiter, values = {}) {
  const response = await mutating(recruiter.agent, recruiter.csrfToken, 'post', '/api/v1/candidates')
    .send({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.test',
      skills: ['Node.js', 'MongoDB'],
      ...values,
    })
    .expect(201)
  return response.body.data
}

async function createJob(recruiter, values = {}) {
  const response = await mutating(recruiter.agent, recruiter.csrfToken, 'post', '/api/v1/jobs')
    .send({
      title: 'Backend Engineer',
      requiredSkills: ['Node.js', 'MongoDB'],
      ...values,
    })
    .expect(201)
  return response.body.data
}

async function createApplication(recruiter, candidateId, jobId) {
  const response = await mutating(recruiter.agent, recruiter.csrfToken, 'post', '/api/v1/applications')
    .send({ candidateId, jobId })
    .expect(201)
  return response.body.data
}

before(async () => {
  const env = {
    NODE_ENV: 'test',
    PORT: '4000',
    MONGODB_URI: testUri,
    JWT_SECRET: process.env.JWT_SECRET,
    CSRF_SECRET: process.env.CSRF_SECRET,
    CLIENT_ORIGIN: process.env.CLIENT_ORIGIN,
  }
  assert.doesNotThrow(() => validateEnvironment(env))
  await mongoose.connect(testUri, { serverSelectionTimeoutMS: 5000 })
  assert.equal(mongoose.connection.name, TEST_DATABASE_NAME)
  await Promise.all(models.map((model) => model.init()))
})

beforeEach(async () => {
  assert.equal(mongoose.connection.name, TEST_DATABASE_NAME)
  await Promise.all(models.map((model) => model.deleteMany({})))
})

after(async () => {
  await mongoose.disconnect()
})

test('environment validation rejects weak or missing secrets and malformed origins', () => {
  const valid = {
    NODE_ENV: 'test',
    PORT: '4000',
    MONGODB_URI: testUri,
    JWT_SECRET: 'a'.repeat(32),
    CSRF_SECRET: 'b'.repeat(32),
    CLIENT_ORIGIN: 'http://localhost:5173',
  }
  assert.doesNotThrow(() => validateEnvironment(valid))
  assert.throws(() => validateEnvironment({ ...valid, JWT_SECRET: 'short' }), /JWT_SECRET/)
  assert.throws(() => validateEnvironment({ ...valid, CLIENT_ORIGIN: 'http:\/\/localhost:5173/path' }), /CLIENT_ORIGIN/)
})

test('test database guard rejects development databases and non-Mongo URIs', () => {
  for (const uri of [
    'mongodb://127.0.0.1:27017/recruitflow',
    'mongodb://127.0.0.1:27017/recruitflow_test/other',
    'https://127.0.0.1/recruitflow_test',
  ]) {
    assert.throws(() => assertTestDatabaseUri(uri), /Refusing to run tests/)
  }
})

test('health endpoint reports readiness once MongoDB is connected', async () => {
  const response = await request(app).get('/api/v1/health').expect(200)
  assert.deepEqual(response.body, { status: 'ok', database: 'connected' })
})

test('health reports unavailable while MongoDB is disconnected', async () => {
  await mongoose.disconnect()
  try {
    const response = await request(app).get('/api/v1/health').expect(503)
    assert.deepEqual(response.body, { status: 'unavailable', database: 'disconnected' })
  } finally {
    await mongoose.connect(testUri, { serverSelectionTimeoutMS: 5000 })
    assert.equal(mongoose.connection.name, TEST_DATABASE_NAME)
  }
})

test('registration, login, profile and logout use protected cookies and CSRF', async () => {
  const recruiter = await createRecruiter('secure@example.test')
  assert.equal(recruiter.user.email, 'secure@example.test')
  assert.equal('passwordHash' in recruiter.user, false)
  const persistedUser = await User.findById(recruiter.user.id).select('+passwordHash')
  assert.notEqual(persistedUser.passwordHash, testPassword)

  assert.match(recruiter.sessionCookie, /HttpOnly/i)

  const profile = await recruiter.agent.get('/api/v1/auth/me').expect(200)
  assert.equal(profile.body.data.id, recruiter.user.id)

  const csrf = await recruiter.agent.get('/api/v1/auth/csrf').expect(200)
  await recruiter.agent
    .post('/api/v1/auth/register')
    .set('X-CSRF-Token', csrf.body.data.csrfToken)
    .send({ name: 'Duplicate', email: 'secure@example.test', password: testPassword })
    .expect(409)
  await recruiter.agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', csrf.body.data.csrfToken)
    .send({ email: 'secure@example.test', password: randomBytes(24).toString('hex') })
    .expect(401)
  await recruiter.agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', csrf.body.data.csrfToken)
    .send({ email: 'unknown@example.test', password: testPassword })
    .expect(401)

  const login = await recruiter.agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', csrf.body.data.csrfToken)
    .send({ email: 'SECURE@example.test', password: testPassword })
    .expect(200)
  assert.equal(login.body.data.email, 'secure@example.test')

  await mutating(recruiter.agent, csrf.body.data.csrfToken, 'post', '/api/v1/auth/logout')
    .expect(204)
  await recruiter.agent.get('/api/v1/auth/me').expect(401)
})

test('mutating authenticated requests reject missing or invalid CSRF tokens', async () => {
  const recruiter = await createRecruiter('csrf@example.test')
  await recruiter.agent
    .post('/api/v1/candidates')
    .send({ firstName: 'No', lastName: 'Token', email: 'no-token@example.test' })
    .expect(403)

  await recruiter.agent
    .post('/api/v1/candidates')
    .set('X-CSRF-Token', 'forged-token')
    .send({ firstName: 'No', lastName: 'Token', email: 'no-token@example.test' })
    .expect(403)

  await recruiter.agent
    .post('/api/v1/candidates')
    .set('Origin', 'https://untrusted.example')
    .set('X-CSRF-Token', recruiter.csrfToken)
    .send({ firstName: 'No', lastName: 'Token', email: 'no-origin@example.test' })
    .expect(403)
})

test('candidate CRUD, filtering, sorting and pagination stay user scoped', async () => {
  const recruiter = await createRecruiter('candidate-owner@example.test')
  const candidate = await createCandidate(recruiter)

  const list = await recruiter.agent
    .get('/api/v1/candidates?q=ada&sort=firstName&page=1&limit=1')
    .expect(200)
  assert.equal(list.body.data.length, 1)
  assert.equal(list.body.pagination.total, 1)

  const detail = await recruiter.agent.get(`/api/v1/candidates/${candidate._id}`).expect(200)
  assert.equal(detail.body.data.candidate.email, 'ada@example.test')

  const updated = await mutating(recruiter.agent, recruiter.csrfToken, 'patch', `/api/v1/candidates/${candidate._id}`)
    .send({ location: 'London' })
    .expect(200)
  assert.equal(updated.body.data.location, 'London')

  await mutating(recruiter.agent, recruiter.csrfToken, 'delete', `/api/v1/candidates/${candidate._id}`)
    .expect(204)
  await recruiter.agent.get(`/api/v1/candidates/${candidate._id}`).expect(404)
})

test('job CRUD, filtering, sorting and pagination stay user scoped', async () => {
  const recruiter = await createRecruiter('job-owner@example.test')
  const job = await createJob(recruiter)

  const list = await recruiter.agent.get('/api/v1/jobs?status=open&sort=-createdAt').expect(200)
  assert.equal(list.body.data.length, 1)

  const updated = await mutating(recruiter.agent, recruiter.csrfToken, 'patch', `/api/v1/jobs/${job._id}`)
    .send({ status: 'paused', location: 'Remote' })
    .expect(200)
  assert.equal(updated.body.data.status, 'paused')

  await recruiter.agent.get(`/api/v1/jobs/${job._id}`).expect(200)
  await mutating(recruiter.agent, recruiter.csrfToken, 'delete', `/api/v1/jobs/${job._id}`)
    .expect(204)
  await recruiter.agent.get(`/api/v1/jobs/${job._id}`).expect(404)
})

test('application creation prevents duplicates and enforces valid stage transitions', async () => {
  const recruiter = await createRecruiter('application-owner@example.test')
  const candidate = await createCandidate(recruiter)
  const job = await createJob(recruiter)
  const createAttempt = () => mutating(
    recruiter.agent,
    recruiter.csrfToken,
    'post',
    '/api/v1/applications',
  ).send({ candidateId: candidate._id, jobId: job._id })
    .ok((response) => response.status === 201 || response.status === 409)
  const attempts = await Promise.all([createAttempt(), createAttempt()])
  assert.deepEqual(attempts.map(({ status }) => status).sort((a, b) => a - b), [201, 409])
  const application = attempts.find(({ status }) => status === 201).body.data

  await mutating(recruiter.agent, recruiter.csrfToken, 'post', '/api/v1/applications')
    .send({ candidateId: candidate._id, jobId: job._id })
    .expect(409)

  await mutating(
    recruiter.agent,
    recruiter.csrfToken,
    'patch',
    `/api/v1/applications/${application._id}/stage`,
  ).send({ stage: 'offer' }).expect(409)

  for (const stage of ['screening', 'interview', 'offer', 'hired']) {
    const response = await mutating(
      recruiter.agent,
      recruiter.csrfToken,
      'patch',
      `/api/v1/applications/${application._id}/stage`,
    ).send({ stage }).expect(200)
    assert.equal(response.body.data.stage, stage)
  }
  await mutating(
    recruiter.agent,
    recruiter.csrfToken,
    'patch',
    `/api/v1/applications/${application._id}/stage`,
  ).send({ stage: 'rejected' }).expect(409)

  const history = await recruiter.agent
    .get(`/api/v1/applications/${application._id}`)
    .expect(200)
  assert.equal(history.body.data.activities.length, 5)

  await mutating(recruiter.agent, recruiter.csrfToken, 'delete', `/api/v1/applications/${application._id}`)
    .expect(204)
  await recruiter.agent.get(`/api/v1/applications/${application._id}`).expect(404)
})

test('invalid input receives structured errors and unsupported fields are rejected', async () => {
  const recruiter = await createRecruiter('validation@example.test')

  const invalid = await mutating(recruiter.agent, recruiter.csrfToken, 'post', '/api/v1/candidates')
    .send({ firstName: '', lastName: 'Candidate', email: 'not-an-email' })
    .expect(400)
  assert.equal(invalid.body.error.code, 'VALIDATION_ERROR')
  assert.equal(JSON.stringify(invalid.body).includes(testPassword), false)
  const unknown = await mutating(recruiter.agent, recruiter.csrfToken, 'post', '/api/v1/jobs')
    .send({ title: 'Engineer', ownerId: '000000000000000000000000' })
    .expect(400)
  assert.equal(unknown.body.error.code, 'UNKNOWN_FIELDS')

  await recruiter.agent.get('/api/v1/candidates?page=1x').expect(400)
  await recruiter.agent.get('/api/v1/candidates?sort=ownerId').expect(400)
  await recruiter.agent.get('/api/v1/candidates/not-an-id').expect(400)
  await recruiter.agent
    .post('/api/v1/auth/login')
    .set('X-CSRF-Token', recruiter.csrfToken)
    .send({ email: 'validation@example.test', password: 'x'.repeat(73) })
    .expect(400)

  const malformedJson = await recruiter.agent
    .post('/api/v1/candidates')
    .set('X-CSRF-Token', recruiter.csrfToken)
    .set('Content-Type', 'application/json')
    .send('{')
    .expect(400)
  assert.equal(malformedJson.body.error.code, 'INVALID_JSON')
})

test('users cannot read, change, delete, apply with, or count another user data', async () => {
  const owner = await createRecruiter('owner@example.test')
  const other = await createRecruiter('other@example.test')
  const candidate = await createCandidate(owner)
  const job = await createJob(owner)
  const application = await createApplication(owner, candidate._id, job._id)

  await other.agent.get(`/api/v1/candidates/${candidate._id}`).expect(404)
  await other.agent.get(`/api/v1/jobs/${job._id}`).expect(404)
  await other.agent.get(`/api/v1/applications/${application._id}`).expect(404)
  assert.equal((await other.agent.get('/api/v1/candidates').expect(200)).body.pagination.total, 0)
  assert.equal((await other.agent.get('/api/v1/jobs').expect(200)).body.pagination.total, 0)
  assert.equal((await other.agent.get('/api/v1/applications').expect(200)).body.pagination.total, 0)
  assert.equal((await other.agent.get('/api/v1/activities').expect(200)).body.pagination.total, 0)

  await mutating(other.agent, other.csrfToken, 'patch', `/api/v1/candidates/${candidate._id}`)
    .send({ location: 'Elsewhere' })
    .expect(404)
  await mutating(other.agent, other.csrfToken, 'delete', `/api/v1/candidates/${candidate._id}`).expect(404)
  await mutating(other.agent, other.csrfToken, 'patch', `/api/v1/jobs/${job._id}`)
    .send({ location: 'Elsewhere' })
    .expect(404)
  await mutating(other.agent, other.csrfToken, 'delete', `/api/v1/jobs/${job._id}`).expect(404)
  await mutating(other.agent, other.csrfToken, 'patch', `/api/v1/applications/${application._id}/stage`)
    .send({ stage: 'screening' })
    .expect(404)
  await mutating(other.agent, other.csrfToken, 'delete', `/api/v1/applications/${application._id}`).expect(404)
  await mutating(other.agent, other.csrfToken, 'post', '/api/v1/applications')
    .send({ candidateId: candidate._id, jobId: job._id })
    .expect(404)
})

test('activity history is user scoped and candidate deletion is blocked when linked', async () => {
  const owner = await createRecruiter('activity-owner@example.test')
  const candidate = await createCandidate(owner)
  const job = await createJob(owner)
  await createApplication(owner, candidate._id, job._id)

  await mutating(owner.agent, owner.csrfToken, 'delete', `/api/v1/candidates/${candidate._id}`)
    .expect(409)
  await mutating(owner.agent, owner.csrfToken, 'delete', `/api/v1/jobs/${job._id}`)
    .expect(409)

  const activities = await owner.agent.get('/api/v1/activities?entityType=application').expect(200)
  assert.equal(activities.body.pagination.total, 1)
})

test('matching endpoints return explainable skill results without exposing unrelated candidate fields', async () => {
  const recruiter = await createRecruiter('matching@example.test')
  const candidate = await createCandidate(recruiter, {
    notes: 'Private recruiter note',
    skills: ['NODE.JS', 'node.js', 'Mongo  DB', 'Other'],
  })
  const job = await createJob(recruiter, {
    requiredSkills: [' Node.js ', 'NODE.JS', 'Mongo  DB', 'Rust', 'rust'],
  })
  const application = await createApplication(recruiter, candidate._id, job._id)

  const appMatch = await recruiter.agent
    .get(`/api/v1/applications/${application._id}/match`)
    .expect(200)
  assert.deepEqual(appMatch.body.data.match, {
    score: 67,
    matchedSkills: ['node.js', 'mongo db'],
    missingSkills: ['rust'],
    algorithm: 'required-skill-overlap-v1',
  })

  const jobMatches = await recruiter.agent.get(`/api/v1/jobs/${job._id}/matches`).expect(200)
  assert.equal(jobMatches.body.data[0].candidate._id, candidate._id)
  assert.equal(jobMatches.body.data[0].match.score, 67)
  assert.equal('notes' in jobMatches.body.data[0].candidate, false)

  const emptySkillsJob = await createJob(recruiter, { requiredSkills: [] })
  const emptySkillsApplication = await createApplication(recruiter, candidate._id, emptySkillsJob._id)
  const emptySkillMatch = await recruiter.agent
    .get(`/api/v1/applications/${emptySkillsApplication._id}/match`)
    .expect(200)
  assert.deepEqual(emptySkillMatch.body.data.match, {
    score: null,
    matchedSkills: [],
    missingSkills: [],
    reason: 'No required skills are defined for this job.',
    algorithm: 'required-skill-overlap-v1',
  })

  const other = await createRecruiter('non-owner-matching@example.test')
  await other.agent.get(`/api/v1/applications/${application._id}/match`).expect(404)
  await other.agent.get(`/api/v1/jobs/${job._id}/matches`).expect(404)
})

test('health, auth and recruiter routes return generic failures for missing resources', async () => {
  await request(app).get('/api/v1/auth/me').expect(401)
  await request(app).get('/api/v1/candidates').expect(401)
  await request(app).get('/api/v1/not-a-route').expect(404)
})
