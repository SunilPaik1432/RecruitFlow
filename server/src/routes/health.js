import { Router } from 'express'
import mongoose from 'mongoose'

const router = Router()

router.get('/health', (req, res) => {
  const database = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  const status = database === 'connected' ? 200 : 503

  res.status(status).json({
    status: status === 200 ? 'ok' : 'unavailable',
    database,
  })
})

export default router
