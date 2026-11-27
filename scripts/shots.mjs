import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox','--disable-gpu']})
const page = await browser.newPage()
await page.setViewport({width:430,height:932,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await page.goto('http://127.0.0.1:8898/',{waitUntil:'domcontentloaded'})
await new Promise(r=>setTimeout(r,1200))
// 加载示例
await page.evaluate(()=>[...document.querySelectorAll('.empty .btn')].find(b=>b.textContent.includes('sample'))?.click())
await new Promise(r=>setTimeout(r,800))
// 关掉重启卡看首页
await page.evaluate(()=>document.querySelector('.restart-skip')?.click())
await new Promise(r=>setTimeout(r,600))
await page.screenshot({path:'docs/store/01-home.png'})
// 重启卡
await page.evaluate(()=>document.querySelector('.restart-chip')?.click())
await new Promise(r=>setTimeout(r,400))
await page.screenshot({path:'docs/store/02-restart.png'})
await page.evaluate(()=>document.querySelector('.restart-skip')?.click())
await new Promise(r=>setTimeout(r,300))
// habits 页
await page.evaluate(()=>document.querySelectorAll('.tabbar button')[1].click())
await new Promise(r=>setTimeout(r,500))
await page.screenshot({path:'docs/store/03-habits.png'})
console.log('shots done')
await browser.close()
