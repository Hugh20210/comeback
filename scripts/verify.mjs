import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox','--disable-gpu']})
const page = await browser.newPage()
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
const errors=[]; page.on('pageerror',e=>errors.push(e.message))
await page.goto('http://127.0.0.1:8898/',{waitUntil:'domcontentloaded'})
await new Promise(r=>setTimeout(r,1500))
console.log('EMPTY STATE:', await page.evaluate(()=>document.querySelector('.empty h2')?.textContent))
// 点示例
await page.evaluate(()=>[...document.querySelectorAll('.empty .btn')].find(b=>b.textContent.includes('sample'))?.click())
await new Promise(r=>setTimeout(r,1200))
const state = await page.evaluate(()=>({
  habits: document.querySelectorAll('.habit-card').length,
  streak: document.querySelector('.hero-stats strong')?.textContent,
  names: [...document.querySelectorAll('.habit-name')].map(e=>e.textContent.trim()),
  subs: [...document.querySelectorAll('.habit-sub')].map(e=>e.textContent.trim()),
  restartCard: !!document.querySelector('.restart-sheet'),
  overflow: document.documentElement.scrollWidth > window.innerWidth,
}))
console.log('AFTER SAMPLES:', JSON.stringify(state))
await page.screenshot({path:'docs/preview-home.png'})
// 如果有重启卡，截图
if (state.restartCard) {
  await page.screenshot({path:'docs/preview-restart.png'})
  console.log('RESTART CARD TEXT:', await page.evaluate(()=>document.querySelector('.restart-sheet h2')?.textContent))
}
console.log('ERRORS:', errors)
await browser.close()
