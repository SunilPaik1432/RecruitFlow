import { emitKeypressEvents } from 'node:readline'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const serverDirectory = path.resolve(scriptDirectory, '..')
const envFile = path.join(serverDirectory, '.env')
const DEMO_EMAIL = 'recruiter@example.com'
const DEVELOPMENT_DATABASE = 'recruitflow'
const candidatesToSeed = [
  {
    firstName: 'Aarav',
    lastName: 'Sharma',
    email: 'aarav@example.com',
    phone: '9000000001',
    experienceYears: 3,
    location: 'Pune',
    skills: ['Java', 'Spring Boot', 'SQL'],
  },
  {
    firstName: 'Priya',
    lastName: 'Patil',
    email: 'priya@example.com',
    phone: '9000000002',
    experienceYears: 2,
    location: 'Hyderabad',
    skills: ['React', 'Node.js', 'MongoDB'],
  },
  {
    firstName: 'Rahul',
    lastName: 'Verma',
    email: 'rahul@example.com',
    phone: '9000000003',
    experienceYears: 4,
    location: 'Bangalore',
    skills: ['Python', 'SQL', 'Excel'],
  },
]

const cookies = new Map()
let csrfToken = ''

function assertDevelopmentTarget() {
  const dotenvResult = dotenv.config({ path: envFile })
  if (dotenvResult.error && dotenvResult.error.code !== 'ENOENT') {
    throw new Error(`Could not load the server environment file: ${dotenvResult.error.message}`)
  }

  const nodeEnvironment = process.env.NODE_ENV || 'development'
  if (nodeEnvironment !== 'development') {
    throw new Error('Refusing to seed: NODE_ENV must be development.')
  }

  const mongoUri = process.env.MONGODB_URI
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not configured. Set it in server\\.env before seeding.')
  }

  let databaseName
  let mongoHost
  try {
    const parsedMongoUri = new URL(mongoUri)
    if (!['mongodb:', 'mongodb+srv:'].includes(parsedMongoUri.protocol)) {
      throw new Error('Unsupported MongoDB URI scheme.')
    }
    databaseName = decodeURIComponent(parsedMongoUri.pathname.slice(1))
    mongoHost = parsedMongoUri.hostname
  } catch {
    throw new Error('Refusing to seed: MONGODB_URI is invalid.')
  }
  if (databaseName !== DEVELOPMENT_DATABASE) {
    throw new Error(`Refusing to seed database "${databaseName || '(not specified)'}"; expected "${DEVELOPMENT_DATABASE}".`)
  }
  if (!['localhost', '127.0.0.1', '[::1]'].includes(mongoHost)) {
    throw new Error('Refusing to seed: MONGODB_URI must point to a local development MongoDB instance.')
  }

  const port = process.env.PORT || '4000'
  const apiUrl = new URL(process.env.RECRUITFLOW_API_URL || `http://127.0.0.1:${port}/api/v1`)
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(apiUrl.hostname)
  const actualPort = apiUrl.port || (apiUrl.protocol === 'https:' ? '443' : '80')
  if (
    !['http:', 'https:'].includes(apiUrl.protocol)
    || !isLoopback
    || apiUrl.username
    || apiUrl.password
    || apiUrl.search
    || apiUrl.hash
    || apiUrl.pathname.replace(/\/+$/, '') !== '/api/v1'
    || actualPort !== String(port)
  ) {
    throw new Error('RECRUITFLOW_API_URL must target the local server port and /api/v1 route.')
  }

  apiUrl.pathname = '/api/v1'
  apiUrl.search = ''
  apiUrl.hash = ''
  return apiUrl
}

function promptPassword(message) {
  if (!stdin.isTTY || !stdout.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Run this command in an interactive PowerShell terminal to enter the password securely.')
  }

  emitKeypressEvents(stdin)
  stdout.write(message)
  const previousRawMode = stdin.isRaw
  stdin.setRawMode(true)
  stdin.resume()

  return new Promise((resolve, reject) => {
    let password = ''
    let settled = false

    function finish(error) {
      if (settled) return
      settled = true
      stdin.off('keypress', onKeypress)
      stdin.setRawMode(Boolean(previousRawMode))
      stdin.pause()
      stdout.write('\n')
      if (error) reject(error)
      else if (!password) reject(new Error('The demo account password cannot be empty.'))
      else resolve(password)
    }

    function onKeypress(character, key = {}) {
      if (key.ctrl && key.name === 'c') {
        finish(new Error('Password entry cancelled.'))
      } else if (key.name === 'return' || key.name === 'enter') {
        finish()
      } else if (key.name === 'backspace') {
        password = Array.from(password).slice(0, -1).join('')
      } else if (character && !key.ctrl && !key.meta) {
        password += character
      }
    }

    stdin.on('keypress', onKeypress)
  })
}

async function confirmDevelopmentDatabase() {
  const prompt = createInterface({ input: stdin, output: stdout })
  try {
    const answer = await prompt.question(
      `Confirm the local API uses server\\.env with NODE_ENV=development and database ${DEVELOPMENT_DATABASE}. Type ${DEVELOPMENT_DATABASE}: `,
    )
    if (answer.trim() !== DEVELOPMENT_DATABASE) {
      throw new Error('Database confirmation did not match; no records were written.')
    }
  } finally {
    prompt.close()
  }
}

function captureCookies(response) {
  for (const cookieHeader of response.headers.getSetCookie()) {
    const [pair, ...attributes] = cookieHeader.split(';')
    const separator = pair.indexOf('=')
    if (separator < 1) continue

    const name = pair.slice(0, separator).trim()
    const value = pair.slice(separator + 1).trim()
    const isExpired = attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute))
    if (isExpired) cookies.delete(name)
    else cookies.set(name, value)
  }
}

async function apiRequest(apiBase, route, { method = 'GET', body } = {}) {
  const headers = new Headers({ Accept: 'application/json' })
  if (cookies.size) {
    headers.set('Cookie', [...cookies].map(([name, value]) => `${name}=${value}`).join('; '))
  }
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  if (method !== 'GET' && csrfToken) {
    headers.set('X-CSRF-Token', csrfToken)
  }

  const apiPath = `${apiBase.pathname.replace(/\/+$/, '')}${route.startsWith('/') ? route : `/${route}`}`
  const response = await fetch(new URL(apiPath, apiBase.origin), {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    redirect: 'error',
  })
  captureCookies(response)

  const responseText = await response.text()
  let payload = null
  if (responseText) {
    try {
      payload = JSON.parse(responseText)
    } catch {
      throw new Error(`The API returned an invalid response (${response.status}).`)
    }
  }
  if (!response.ok) {
    const message = payload?.error?.message || response.statusText || 'Request failed.'
    throw new Error(`API request failed (${response.status}): ${message}`)
  }
  return { status: response.status, data: payload }
}

async function refreshCsrfToken(apiBase) {
  const response = await apiRequest(apiBase, '/auth/csrf')
  csrfToken = response.data?.data?.csrfToken || ''
  if (!csrfToken) throw new Error('The API did not return a CSRF token.')
}

async function findCandidatesByEmail(apiBase, email) {
  const matches = []
  let page = 1
  let pages = 1

  do {
    const query = new URLSearchParams({
      q: email,
      sort: 'email',
      page: String(page),
      limit: '100',
    })
    const response = await apiRequest(apiBase, `/candidates?${query}`)
    const result = response.data
    if (!Array.isArray(result?.data) || !Number.isInteger(result?.pagination?.pages)) {
      throw new Error('The candidates API returned an unexpected list response.')
    }
    matches.push(...result.data.filter((candidate) => candidate.email?.toLowerCase() === email.toLowerCase()))
    pages = result.pagination.pages
    page += 1
  } while (page <= pages)

  return matches
}

function candidateMatches(actual, expected) {
  return actual.firstName === expected.firstName
    && actual.lastName === expected.lastName
    && actual.email?.toLowerCase() === expected.email.toLowerCase()
    && actual.phone === expected.phone
    && actual.experienceYears === expected.experienceYears
    && actual.location === expected.location
    && Array.isArray(actual.skills)
    && actual.skills.length === expected.skills.length
    && actual.skills.every((skill, index) => skill === expected.skills[index])
}

async function main() {
  const apiBase = assertDevelopmentTarget()
  console.log(`Target: ${apiBase.origin}${apiBase.pathname}; database: ${DEVELOPMENT_DATABASE}.`)

  let authenticated = false
  try {
    const health = await apiRequest(apiBase, '/health')
    if (health.data?.status !== 'ok' || health.data?.database !== 'connected') {
      throw new Error('The local API is not healthy or its database is disconnected.')
    }
    console.log('Local API health check passed.')

    let password = await promptPassword(`Password for ${DEMO_EMAIL} (input hidden): `)
    try {
      await refreshCsrfToken(apiBase)
      const login = await apiRequest(apiBase, '/auth/login', {
        method: 'POST',
        body: { email: DEMO_EMAIL, password },
      })
      authenticated = true
      if (login.data?.data?.email?.toLowerCase() !== DEMO_EMAIL) {
        throw new Error('The API authenticated a different account; refusing to seed.')
      }
    } finally {
      password = ''
    }

    console.log(`Authenticated as ${DEMO_EMAIL}.`)
    await confirmDevelopmentDatabase()

    const existingByEmail = new Map()
    for (const candidate of candidatesToSeed) {
      const existing = await findCandidatesByEmail(apiBase, candidate.email)
      if (existing.length > 1) {
        throw new Error(`Found ${existing.length} existing records for ${candidate.email}; refusing to create or alter records.`)
      }
      if (existing.length === 1 && !candidateMatches(existing[0], candidate)) {
        throw new Error(`An existing record for ${candidate.email} differs from the requested demo data; it was not modified.`)
      }
      existingByEmail.set(candidate.email, existing)
    }

    let created = 0
    for (const candidate of candidatesToSeed) {
      const existing = existingByEmail.get(candidate.email)
      if (existing.length) {
        console.log(`${candidate.email}: already exists; preserving existing data.`)
        continue
      }

      const rechecked = await findCandidatesByEmail(apiBase, candidate.email)
      if (rechecked.length > 1) {
        throw new Error(`Found duplicate records for ${candidate.email}; refusing to create another.`)
      }
      if (rechecked.length === 1) {
        if (!candidateMatches(rechecked[0], candidate)) {
          throw new Error(`An existing record for ${candidate.email} differs from the requested demo data; it was not modified.`)
        }
        console.log(`${candidate.email}: already exists; preserving existing data.`)
        continue
      }

      const response = await apiRequest(apiBase, '/candidates', {
        method: 'POST',
        body: candidate,
      })
      if (!response.data?.data?._id) {
        throw new Error(`The API did not confirm creation of ${candidate.email}.`)
      }
      created += 1
      console.log(`${candidate.email}: created.`)
    }

    let verified = 0
    for (const candidate of candidatesToSeed) {
      const records = await findCandidatesByEmail(apiBase, candidate.email)
      if (records.length !== 1) {
        throw new Error(`Verification failed for ${candidate.email}: expected one record, found ${records.length}.`)
      }
      if (!candidateMatches(records[0], candidate)) {
        throw new Error(`Verification failed for ${candidate.email}: an existing record differs; it was not modified.`)
      }
      verified += 1
      console.log(`Verified ${candidate.firstName} ${candidate.lastName} (${candidate.email}).`)
    }

    console.log(`Finished: ${created} candidate(s) created; ${candidatesToSeed.length - created} preserved; ${verified} verified. No jobs were created.`)
  } finally {
    if (authenticated) {
      try {
        await refreshCsrfToken(apiBase)
        await apiRequest(apiBase, '/auth/logout', { method: 'POST' })
        console.log('Demo account session closed.')
      } catch {
        console.error('Warning: Could not close the demo account session; its short-lived cookie was kept in this process only.')
      }
    }
  }
}

main().catch((error) => {
  console.error(`Demo seed failed: ${error.message}`)
  process.exitCode = 1
})
