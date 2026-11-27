/** 生成 Comeback 图标：暖色渐变 + 嫩芽 + 回升箭头 */
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'assets')
fs.mkdirSync(OUT, { recursive: true })

const svg = (size) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F59E0B"/>
      <stop offset="55%" stop-color="#F97316"/>
      <stop offset="100%" stop-color="#EC4899"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="230" fill="url(#bg)"/>
  <!-- 上升曲线（连击回升） -->
  <path d="M160 720 Q320 720 420 560 T680 380 T880 300" fill="none" stroke="#ffffff" stroke-width="36" stroke-linecap="round" opacity="0.35"/>
  <!-- 嫩芽茎 -->
  <path d="M512 820 L512 500" stroke="#ffffff" stroke-width="34" stroke-linecap="round"/>
  <!-- 左叶 -->
  <path d="M512 600 Q360 600 340 460 Q460 440 512 560 Z" fill="#ffffff"/>
  <!-- 右叶 -->
  <path d="M512 520 Q664 520 684 380 Q564 360 512 480 Z" fill="#ffffff"/>
  <!-- 嫩芽中心高光 -->
  <circle cx="512" cy="500" r="14" fill="#FDE68A"/>
</svg>`

for (const [name, size] of [
  ['icon-1024.png', 1024], ['icon-180.png', 180],
  ['icon-192.png', 192], ['icon-512.png', 512],
]) {
  await sharp(Buffer.from(svg(size))).png().toFile(path.join(OUT, name))
  console.log('generated', name)
}
