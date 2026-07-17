# Venti — 卡通桌宠

一只会动的橘猫，住在你的桌面上。

---

## 项目概览

| 属性 | 说明 |
|------|------|
| 运行方式 | Electron 透明无边框窗口 |
| 角色 | CSS/SVG 绘制的橘猫（动态动画） |
| Orca 集成 | 注册为 Orca 宠物系统的自定义宠物 |
| 平台 | macOS（已测试） |

---

## 目录结构

```
venti/
├── main.js              # Electron 主进程 — 透明窗口、IPC 处理
├── preload.js           # 安全桥接 (contextBridge)
├── renderer/
│   ├── index.html       # SVG 猫咪角色 + 对话气泡 + 右键菜单
│   ├── style.css        # CSS 关键帧动画（呼吸 / 走路 / 睡觉 / 兴奋）
│   └── pet.js           # 状态机 + 自主行为调度
├── venti-pet.svg        # 独立动态 SVG（用于 Orca 宠物系统）
├── register-pet.mjs     # 一键注册到 Orca 宠物系统的脚本
└── package.json
```

---

## 快速开始

### 作为独立桌面应用运行

```bash
npm install
npm start
```

窗口会以透明、无边框、始终置顶的形式出现在屏幕底部中央。

### 注册为 Orca 宠物

```bash
node register-pet.mjs
```

脚本会自动：
1. 将 `venti-pet.svg` 复制到 Orca 的 `sidekicks/custom/` 目录
2. 更新 `orca-data.json`（先退出 Orca，再写入，再重启）
3. 等待 Orca runtime 就绪后报告结果

---

## Electron 应用

### 猫咪状态机

| 状态 | 描述 | 触发方式 |
|------|------|---------|
| `idle` | 默认，轻微呼吸 + 摇尾巴 + 头部晃动 | 启动 / 行为结束后 |
| `walking` | 走向屏幕随机位置 | 定时随机（约 8–20 秒一次） |
| `sleeping` | 闭眼 + ZZZ 粒子 | 定时随机 / 右键"哄睡" |
| `excited` | 弹跳 + 开心眼 | 点击 / 被唤醒 / 喂食后 |

### 行为调度

`pet.js` 中的 `doRandomBehavior()` 每 8–20 秒触发一次，概率分布：

- 35% → 走动到随机位置
- 17% → 进入睡眠
- 25% → 随机说一句话
- 23% → 继续发呆

### IPC 接口（通过 `preload.js` 暴露）

```javascript
window.petAPI.moveWindow(x, y)   // 移动窗口（用于走动逻辑）
window.petAPI.getWindowPos()     // 获取当前窗口坐标
window.petAPI.getScreenSize()    // 获取工作区大小
window.petAPI.quit()             // 退出应用
```

### 交互方式

| 操作 | 效果 |
|------|------|
| 单击猫咪 | 进入兴奋状态 + 随机回应 |
| 拖拽 | 移动到新位置，松手后说"放我下来！" |
| 右键 → 喂食 | 兴奋状态 + "谢谢主人！" |
| 右键 → 哄睡 | 强制进入睡眠 |
| 右键 → 退出 | 关闭应用 |

---

## Orca 宠物系统

Orca 的宠物系统通过 `orca-data.json` 中的 `ui.customPets` 数组管理自定义宠物。

### 自定义宠物条目格式

```json
{
  "id": "<uuid>",
  "label": "Venti",
  "fileName": "<uuid>.svg",
  "mimeType": "image/svg+xml",
  "kind": "image"
}
```

### SVG 动画说明

`venti-pet.svg` 是一个完全独立的 SVG 文件，内含 CSS `@keyframes` 动画：

| 动画 | 元素 | 周期 |
|------|------|------|
| `breathe` | `#body` | 3.5s |
| `wag` | `#tail` | 2.6s |
| `blink` | `#eye-l` / `#eye-r` | 4.2s（错位 0.12s） |
| `ear-twitch` | `#ear-right` | 5.5s |
| `head-sway` | `#head-group` | 7s |

Orca 通过 Blob URL 在 `<img>` 标签中渲染 SVG，Chromium 引擎会执行 SVG 内嵌的 CSS 动画。

---

## 注意事项

- `register-pet.mjs` 执行时会短暂关闭 Orca（约 3–5 秒），请提前保存工作
- `node_modules/` 不计入版本控制，首次 clone 后需执行 `npm install`
- Orca 宠物功能需在 **设置 → Experimental → Pet** 中开启
