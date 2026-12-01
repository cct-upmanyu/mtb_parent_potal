import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const qaDir=resolve(process.cwd(),'../docs/qa')
mkdirSync(qaDir,{recursive:true})

test.beforeEach(async({page})=>{
  await page.route('https://images.unsplash.com/**',route=>route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#e8ded3"/></svg>'}))
  await page.goto('/guide')
  await page.evaluate(async()=>{
    localStorage.clear()
    await new Promise<void>(resolve=>{const request=indexedDB.deleteDatabase('mtb-guide-v1');request.onsuccess=()=>resolve();request.onerror=()=>resolve();request.onblocked=()=>resolve()})
  })
  await page.reload()
})

test('guide update opens from the trip card and appears in the parent dashboard',async({page})=>{
  const errors:string[]=[]
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  page.on('pageerror',error=>errors.push(error.message))
  await page.setViewportSize({width:390,height:844})
  await expect(page.getByRole('heading',{name:'Today',exact:true})).toBeVisible()
  await page.screenshot({path:resolve(qaDir,'guide-trips-390.png'),fullPage:true})
  await page.setViewportSize({width:1440,height:1000})
  await page.screenshot({path:resolve(qaDir,'guide-trips-1440.png'),fullPage:true})
  await page.setViewportSize({width:390,height:844})
  await page.locator('.guide-hero-actions').getByRole('button',{name:'Post update'}).click()
  const sheet=page.locator('.console-action-sheet')
  await expect(sheet).toBeVisible()
  await page.screenshot({path:resolve(qaDir,'guide-update-390.png'),fullPage:true})
  await page.getByPlaceholder('Where is the group and what are they doing?').fill('The group reached the museum safely.')
  await sheet.getByRole('button',{name:'Post update'}).click()
  await expect(page.getByText('Published. Parents can see this now.')).toBeVisible()
  await page.goto('/app/student/stu-001')
  await expect(page.getByRole('heading',{name:'Japan Educational Program 2026'})).toBeVisible()
  await expect(page.getByText('The group reached the museum safely.')).toBeVisible()
  await page.screenshot({path:resolve(qaDir,'parent-dashboard-1440.png'),fullPage:true})
  expect(errors).toEqual([])
})

test('guide photos can be added and are shown in the parent gallery',async({page})=>{
  const errors:string[]=[]
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  page.on('pageerror',error=>errors.push(error.message))
  await page.setViewportSize({width:390,height:844})
  await page.locator('.guide-hero-actions').getByRole('button',{name:'Add photos'}).click()
  const sheet=page.locator('.console-action-sheet')
  await expect(sheet).toBeVisible()
  await page.getByPlaceholder('Defaults to the last check-in').fill('Tokyo National Museum')
  await page.getByPlaceholder('Optional. Defaults to the location').fill('Museum visit')
  await page.locator('input[type=file]').setInputFiles({name:'museum.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pN8AAAAASUVORK5CYII=','base64')})
  await expect(page.getByAltText('Cropped photo preview')).toBeVisible()
  await sheet.getByRole('button',{name:'Add 1 photo to gallery'}).click()
  await expect(page.getByText('Photos added to the family gallery.')).toBeVisible()
  await page.goto('/guide/gallery')
  await expect(page.getByRole('heading',{name:'Trip gallery'})).toBeVisible()
  await page.setViewportSize({width:1440,height:1000})
  await page.screenshot({path:resolve(qaDir,'guide-gallery-1440.png'),fullPage:true})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:resolve(qaDir,'guide-gallery-390.png'),fullPage:true})
  await page.goto('/app/gallery')
  await expect(page.getByText('Museum visit')).toBeVisible()
  await expect(page.getByText('Tokyo National Museum')).toBeVisible()
  await page.screenshot({path:resolve(qaDir,'parent-gallery-390.png'),fullPage:true})
  expect(errors).toEqual([])
})

test('trips outside the guide posting window explain why actions are disabled',async({page})=>{
  await page.getByRole('link',{name:'Singapore Discovery Program 2026'}).click()
  await expect(page.locator('.guide-hero-actions').getByRole('button',{name:'Post update'})).toBeDisabled()
  await expect(page.locator('.guide-hero-window')).toContainText('Updates open 24 hours before departure')
  await page.getByRole('link',{name:'Japan Spring Learning Program'}).click()
  await expect(page.locator('.guide-hero-actions').getByRole('button',{name:'Post update'})).toBeDisabled()
  await expect(page.locator('.guide-hero-window')).toContainText('This trip ended on')
})
