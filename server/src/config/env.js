import 'dotenv/config'

const isValidOrigin = (value) => {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && url.origin === value
  } catch {
    return false
  }
}

export function getEnvironment(env = process.env) {
  return {
    nodeEnv: env.NODE_ENV || 'development',
    port: Number(env.PORT || 4000),
    mongodbUri: env.MONGODB_URI || '',
    jwtSecret: env.JWT_SECRET || '',
    csrfSecret: env.CSRF_SECRET || '',
    clientOrigin: env.CLIENT_ORIGIN || 'http://localhost:5173',
    isProduction: env.NODE_ENV === 'production',
  }
}

export function validateEnvironment(env = process.env) {
  const config = getEnvironment(env)
  const errors = []

  if (!['development', 'test', 'production'].includes(config.nodeEnv)) {
    errors.push('NODE_ENV must be development, test, or production.')
  }
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    errors.push('PORT must be an integer between 1 and 65535.')
  }
  if (!/^mongodb(?:\+srv)?:\/\//i.test(config.mongodbUri)) {
    errors.push('MONGODB_URI must be a MongoDB connection URI.')
  }
  if (config.jwtSecret.length < 32) {
    errors.push('JWT_SECRET must contain at least 32 characters.')
  }
  if (config.csrfSecret.length < 32) {
    errors.push('CSRF_SECRET must contain at least 32 characters.')
  }
  if (config.jwtSecret && config.jwtSecret === config.csrfSecret) {
    errors.push('JWT_SECRET and CSRF_SECRET must be different values.')
  }
  if (!isValidOrigin(config.clientOrigin)) {
    errors.push('CLIENT_ORIGIN must be a single HTTP or HTTPS origin.')
  }

  if (errors.length) {
    throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`)
  }

  return config
}
