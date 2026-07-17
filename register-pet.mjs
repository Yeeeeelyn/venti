#!/usr/bin/env node
/**
 * register-pet.mjs
 * 将 venti-pet.svg 注册到 Orca 的宠物系统，然后重启 Orca。
 */

import fs       from 'node:fs'
import path     from 'node:path'
import os       from 'node:os'
import crypto   from 'node:crypto'
import { execSync } from 'node:child_process'

// ===== 路径配置 =====
const ORCA_DATA_DIR  = path.join(os.homedir(), 'Library', 'Application Support', 'Orca')
const SIDEKICKS_DIR  = path.join(ORCA_DATA_DIR, 'sidekicks', 'custom')
const DATA_FILE      = path.join(ORCA_DATA_DIR, 'orca-data.json')
const SVG_SRC        = new URL('./venti-pet.svg', import.meta.url).pathname

const PET_LABEL      = 'Venti'
const PET_MIME       = 'image/svg+xml'

// ===== 工具函数 =====
function log(msg)  { process.stdout.write(`\x1b[36m[pet]\x1b[0m ${msg}\n`) }
function ok(msg)   { process.stdout.write(`\x1b[32m[ ok]\x1b[0m ${msg}\n`) }
function warn(msg) { process.stdout.write(`\x1b[33m[warn]\x1b[0m ${msg}\n`) }

// ===== 1. 检查 SVG 源文件 =====
if (!fs.existsSync(SVG_SRC)) {
  throw new Error(`找不到 venti-pet.svg: ${SVG_SRC}`)
}
log(`SVG 源文件: ${SVG_SRC}`)

// ===== 2. 生成 UUID 并复制 SVG =====
const petId   = crypto.randomUUID()
const fileName = `${petId}.svg`
const svgDest  = path.join(SIDEKICKS_DIR, fileName)

fs.mkdirSync(SIDEKICKS_DIR, { recursive: true })
fs.copyFileSync(SVG_SRC, svgDest)
ok(`已复制: ${svgDest}`)

// ===== 3. 读取 orca-data.json =====
if (!fs.existsSync(DATA_FILE)) {
  throw new Error(`找不到 orca-data.json: ${DATA_FILE}`)
}

const rawJson  = fs.readFileSync(DATA_FILE, 'utf-8')
const data     = JSON.parse(rawJson)

// 备份原文件
const backupPath = DATA_FILE + '.venti-bak'
fs.writeFileSync(backupPath, rawJson, 'utf-8')
log(`已备份: ${backupPath}`)

// ===== 4. 注入宠物条目 =====
const newPet = {
  id:       petId,
  label:    PET_LABEL,
  fileName: fileName,
  mimeType: PET_MIME,
  kind:     'image',
}

// 确保 customPets 存在
if (!data.ui) data.ui = {}
if (!Array.isArray(data.ui.customPets)) data.ui.customPets = []

// 移除同名旧条目，添加新条目
data.ui.customPets = [
  ...data.ui.customPets.filter(p => p.label !== PET_LABEL),
  newPet,
]

// 激活这个宠物
data.ui.petId = petId

// 确保 experimentalPet 已开启
if (!data.settings) data.settings = {}
data.settings.experimentalPet = true

// ===== 5. 先退出 Orca（让它把内存状态写完），再改文件 =====
log('正在退出 Orca（等待进程消失后再写入）…')
try {
  execSync(`osascript -e 'tell application "Orca" to quit'`, { timeout: 8000 })
} catch {
  warn('osascript quit 失败，尝试 SIGTERM…')
  try { execSync('pkill -TERM -x Orca', { timeout: 3000 }) } catch { /* ignore */ }
}

// 轮询直到 Orca 进程完全退出（最多等 15 秒）
let exited = false
for (let i = 0; i < 30; i++) {
  await new Promise(r => setTimeout(r, 500))
  try {
    execSync('pgrep -x Orca', { stdio: 'ignore' })
    // 如果没抛，说明进程还在
  } catch {
    exited = true
    break
  }
}
if (!exited) warn('Orca 进程未在 15 秒内退出，强制继续…')
else ok('Orca 已退出')

// 再等一拍，确保文件写盘完成
await new Promise(r => setTimeout(r, 800))

// ===== 6. 写回 JSON（此时 Orca 不在运行，不会覆盖） =====
fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8')
ok(`已更新 orca-data.json (petId = ${petId})`)

// ===== 7. 重新启动 Orca =====
log('正在启动 Orca…')
execSync('open /Applications/Orca.app')

// ===== 8. 等待 Orca runtime 就绪（最多 30 秒） =====
log('等待 Orca runtime 就绪…')
let ready = false
for (let i = 0; i < 30; i++) {
  await new Promise(r => setTimeout(r, 1000))
  try {
    const result = execSync('orca status --json', { timeout: 3000 }).toString()
    const status = JSON.parse(result)
    if (status?.result?.runtime?.state === 'ready') {
      ready = true
      break
    }
  } catch { /* 还没就绪，继续等 */ }
}

if (ready) {
  ok('Orca 已就绪！')
  ok(`宠物 "${PET_LABEL}" 已注册并激活 🐱`)
  ok(`如果在 Orca 界面看不到宠物，请在设置里确认 "Pet" 功能已开启`)
} else {
  warn('Orca 启动超时，请手动检查是否正常运行')
}
