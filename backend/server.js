const dotenv = require('dotenv')
dotenv.config({quiet:true})
if (process.env.NODE_ENV !== 'production') {
  dotenv.config({path:require('path').join(__dirname,'.env.local'),quiet:true})
}

const express = require('express')
const cors = require('cors')
const path = require('path')

const eventRoutes = require('./routes/events')
const userRoutes = require('./routes/users')

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok'
  })
})

app.use('/api/studio', require('./routes/studio'))
app.use('/api/content', require('./routes/content'))
app.use('/assets/uploads', express.static(path.join(require('./lib/platform').storage, 'uploads')))
app.use('/api/events', eventRoutes)
app.use('/api/users', userRoutes)

// 返回 frontend 目录中的 HTML、JS 等静态文件
app.use(express.static(path.join(__dirname, '../frontend')))

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`Server running at http://127.0.0.1:${PORT}`)
})
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `端口 ${PORT} 已被占用，请先停止现有进程。` : error.message)
  process.exit(1)
})
