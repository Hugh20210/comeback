import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox','--disable-gpu']})
const page = await browser.newPage()
await page.setViewport({width:430,height:932,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await page.goto('http://127.0.0.1:8898/',{waitUntil:'domcontentloaded'})
await new Promise(r=>setTimeout(r,1000))
await page.evaluate(()=>[...document.querySelectorAll('.empty .btn')].find(b=>b.textContent.includes('sample'))?.click())
await new Promise(r=>setTimeout(r,700))
await page.evaluate(()=>document.querySelector('.restart-skip')?.click())
await new Promise(r=>setTimeout(r,2600)) // 等 toast 消失
await page.screenshot({path:'docs/store/01-home.png'})
console.log('clean shot done')
await browser.close()
