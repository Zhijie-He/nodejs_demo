// Private, persistent test data. Do not load backend/.env or reuse its JWT key.
const path = require('node:path')
const fs = require('node:fs')
const crypto = require('node:crypto')
const dir = path.resolve(__dirname, '../backend/storage/local-test')
fs.mkdirSync(dir, {recursive:true, mode:0o700})
Object.assign(process.env, {
  DOTENV_CONFIG_PATH: path.join(dir, '.env.local-only'),
  CMS_DB_PATH: path.join(dir, 'test.sqlite'),
  CMS_STORAGE_PATH: dir,
  JWT_SECRET: crypto.randomBytes(32).toString('hex'),
  ENABLE_PUBLIC_REGISTRATION: '1',
  NODE_ENV: 'development',
  PORT: '33128'
})
process.chdir(dir)
if (process.argv[2] === 'create') {
  require('./manage-owner.cjs')
  return
}
console.log('本地测试 · 独立数据 · http://127.0.0.1:33128/#register')
require('../backend/server')
