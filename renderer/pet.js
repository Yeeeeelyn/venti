// ===== DOM 元素 =====
const pet       = document.getElementById('pet')
const bubble    = document.getElementById('bubble')
const bubbleText= document.getElementById('bubble-text')
const ctxMenu   = document.getElementById('ctx-menu')
const eyesNormal= document.getElementById('eyes-normal')
const eyesSleep = document.getElementById('eyes-sleep')
const eyesHappy = document.getElementById('eyes-happy')
const zzzGroup  = document.getElementById('zzz')
const eyeL      = document.getElementById('eye-l')
const eyeR      = document.getElementById('eye-r')

// ===== 状态 =====
let state       = 'idle'   // idle | walking | sleeping | excited
let facingLeft  = false
let isDragging  = false

let screenSize  = { width: 1920, height: 1080 }
let winPos      = { x: 960, y: 800 }
const WIN_W     = 160
const WIN_H     = 215

// ===== 定时器句柄 =====
let bubbleTimer   = null
let behaviorTimer = null
let walkInterval  = null
let blinkTimeout  = null

// ===== 台词 =====
const IDLE_MSG   = ['喵~', '在吗？', '摸摸我！', '喵呜~', '(*^▽^*)',
                    '陪我玩~', '今天心情不错~', '(=^･ω･^=)', 'ฅ^•ﻌ•^ฅ']
const PET_MSG    = ['喵！好痒！', '嘿嘿~', '再来！', 'ฅ(°ω°ฅ)', '舒服~', '(///▽///)']
const DRAG_MSG   = ['放我下来！', '呜呜~', '晕了~', '(╥﹏╥)']
const WAKE_MSG   = ['(´0ω0`) 哈欠~', '..呼..', '嗯？', '已经起床了吗？']

// ===== 工具函数 =====
function rand(arr) { return arr[Math.floor(Math.random() * arr.length)] }

// ===== 初始化 =====
async function init() {
  try {
    screenSize = await window.petAPI.getScreenSize()
    const pos  = await window.petAPI.getWindowPos()
    winPos     = { x: pos[0], y: pos[1] }
  } catch (e) {
    console.error('init failed:', e)
  }

  setEyes('normal')
  setState('idle')
  scheduleBlink()
  scheduleBehavior(10000 + Math.random() * 6000)

  setTimeout(() => showBubble('你好！我是 Venti~ ฅ^•ﻌ•^ฅ', 3000), 800)
}

// ===== 状态切换 =====
function setState(newState) {
  state = newState
  // pet 的 class 控制动画 (idle/walking/sleeping/excited) + facing-left
  pet.className = newState + (facingLeft ? ' facing-left' : '')

  if (newState === 'sleeping') {
    setEyes('sleep')
    zzzGroup.style.display = ''
  } else if (newState === 'excited') {
    setEyes('happy')
    zzzGroup.style.display = 'none'
  } else {
    setEyes('normal')
    zzzGroup.style.display = 'none'
  }
}

function setEyes(type) {
  eyesNormal.style.display = type === 'normal' ? '' : 'none'
  eyesSleep.style.display  = type === 'sleep'  ? '' : 'none'
  eyesHappy.style.display  = type === 'happy'  ? '' : 'none'
}

// ===== 对话气泡 =====
function showBubble(text, duration = 2600) {
  clearTimeout(bubbleTimer)
  bubbleText.textContent = text
  bubble.classList.remove('hidden')
  bubbleTimer = setTimeout(() => bubble.classList.add('hidden'), duration)
}

// ===== 眨眼 =====
function scheduleBlink() {
  clearTimeout(blinkTimeout)
  blinkTimeout = setTimeout(doBlink, 3000 + Math.random() * 5000)
}

function doBlink() {
  if (state === 'sleeping') { scheduleBlink(); return }

  // 通过 CSS transform 快速缩放眼睛
  for (const eye of [eyeL, eyeR]) {
    eye.style.transformBox    = 'fill-box'
    eye.style.transformOrigin = 'center'
    eye.style.transition      = 'transform 0.06s linear'
    eye.style.transform       = 'scaleY(0.08)'
  }
  setTimeout(() => {
    for (const eye of [eyeL, eyeR]) eye.style.transform = 'scaleY(1)'
    scheduleBlink()
  }, 120)
}

// ===== 行为调度 =====
function scheduleBehavior(delay) {
  clearTimeout(behaviorTimer)
  behaviorTimer = setTimeout(doRandomBehavior, delay ?? (9000 + Math.random() * 12000))
}

function doRandomBehavior() {
  if (isDragging || state === 'sleeping') return

  const r = Math.random()
  if      (r < 0.35) startWalking()
  else if (r < 0.52) startSleeping()
  else if (r < 0.75) { showBubble(rand(IDLE_MSG)); scheduleBehavior() }
  else                scheduleBehavior()
}

// ===== 走动 =====
async function startWalking() {
  if (isDragging) return

  const pos = await window.petAPI.getWindowPos()
  winPos = { x: pos[0], y: pos[1] }

  const pad = 30
  const tx  = pad + Math.random() * (screenSize.width  - WIN_W - pad * 2)
  const ty  = pad + Math.random() * (screenSize.height - WIN_H - pad * 2)

  const dx   = tx - winPos.x
  const dy   = ty - winPos.y
  const dist = Math.hypot(dx, dy)

  if (dist < 90) { setState('idle'); scheduleBehavior(); return }

  facingLeft = dx < 0
  setState('walking')

  const speed = 2.4           // px / frame
  const steps = dist / speed
  const sx    = dx / steps
  const sy    = dy / steps
  let   step  = 0

  if (walkInterval) clearInterval(walkInterval)

  walkInterval = setInterval(async () => {
    if (state !== 'walking' || isDragging) {
      clearInterval(walkInterval); walkInterval = null
      if (!isDragging) { setState('idle'); scheduleBehavior() }
      return
    }

    step++
    winPos.x += sx
    winPos.y += sy
    await window.petAPI.moveWindow(winPos.x, winPos.y)

    if (step >= steps) {
      clearInterval(walkInterval); walkInterval = null
      setState('idle')
      scheduleBehavior(5000 + Math.random() * 5000)
    }
  }, 30) // ~33 fps
}

function stopWalking() {
  if (walkInterval) { clearInterval(walkInterval); walkInterval = null }
}

// ===== 睡觉 =====
function startSleeping() {
  stopWalking()
  clearTimeout(behaviorTimer)
  setState('sleeping')
  showBubble('Zzz...', 99999)

  behaviorTimer = setTimeout(wakeUp, 14000 + Math.random() * 16000)
}

function wakeUp() {
  clearTimeout(behaviorTimer)
  setState('excited')
  showBubble(rand(WAKE_MSG), 2200)
  setTimeout(() => {
    if (state === 'excited') { setState('idle'); scheduleBehavior(3000) }
  }, 2200)
}

// ===== 点击互动 =====
pet.addEventListener('click', (e) => {
  if (isDragging) return
  e.stopPropagation()

  if (state === 'sleeping') { wakeUp(); return }

  stopWalking()
  clearTimeout(behaviorTimer)

  setState('excited')
  showBubble(rand(PET_MSG), 2000)

  setTimeout(() => {
    if (state === 'excited') { setState('idle'); scheduleBehavior(4000) }
  }, 2000)
})

// ===== 拖拽 =====
let dragStartMouse = null
let dragStartWin   = null

pet.addEventListener('mousedown', async (e) => {
  if (e.button !== 0) return

  if (state === 'sleeping') wakeUp()

  const pos   = await window.petAPI.getWindowPos()
  dragStartWin   = { x: pos[0], y: pos[1] }
  dragStartMouse = { x: e.screenX, y: e.screenY }
  isDragging     = true

  stopWalking()
  clearTimeout(behaviorTimer)

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup',   onMouseUp)
})

async function onMouseMove(e) {
  if (!isDragging) return
  const nx = dragStartWin.x + (e.screenX - dragStartMouse.x)
  const ny = dragStartWin.y + (e.screenY - dragStartMouse.y)
  winPos = { x: nx, y: ny }
  await window.petAPI.moveWindow(nx, ny)
}

function onMouseUp() {
  isDragging = false
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup',   onMouseUp)

  setState('idle')
  showBubble(rand(DRAG_MSG), 2000)
  scheduleBehavior(4000)
}

// ===== 右键菜单 =====
pet.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  ctxMenu.style.left = e.clientX + 'px'
  ctxMenu.style.top  = e.clientY + 'px'
  ctxMenu.classList.add('show')
})

document.addEventListener('click', (e) => {
  if (!ctxMenu.contains(e.target)) ctxMenu.classList.remove('show')
})

document.getElementById('ctx-feed').addEventListener('click', () => {
  ctxMenu.classList.remove('show')
  stopWalking()
  clearTimeout(behaviorTimer)
  if (state === 'sleeping') setState('idle')
  setState('excited')
  showBubble('谢谢主人！ 🐟', 2500)
  setTimeout(() => { if (state === 'excited') { setState('idle'); scheduleBehavior(3000) } }, 2500)
})

document.getElementById('ctx-sleep').addEventListener('click', () => {
  ctxMenu.classList.remove('show')
  startSleeping()
})

document.getElementById('ctx-quit').addEventListener('click', () => {
  window.petAPI.quit()
})

// ===== 启动 =====
init()
