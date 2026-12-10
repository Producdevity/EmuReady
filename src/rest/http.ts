import axios, { type AxiosError } from 'axios'
import { logger } from '@/lib/logger'

const http = axios.create({
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
})

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    logger.error('HTTP Error:', error)
    return Promise.reject(error)
  },
)

export default http
