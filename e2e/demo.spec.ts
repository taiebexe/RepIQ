import { test,expect } from '@playwright/test'
test('account-free demo routes preserve navigation and reload',async({page})=>{
 const forbidden:string[]=[];page.on('request',req=>{if(/api\/hevy|api\/coach|api\/insights|api\/chat/.test(req.url()))forbidden.push(req.url())})
 await page.goto('/');await page.getByRole('link',{name:'Try with demo data'}).click();await expect(page.getByText('DEMO DATA',{exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Overview',exact:true})).toBeVisible()
 const nav=page.getByRole('navigation',{name:/Main navigation|Mobile navigation/}).filter({visible:true})
 await nav.getByRole('link',{name:/Exercises/}).click();await expect(page).toHaveURL(/\/exercises\?demo=1/);await page.getByPlaceholder('Find an exercise…').fill('pulldown');await expect(page.getByText('Lat Pulldown (Cable)',{exact:true})).toBeVisible()
 await page.reload();await expect(page.getByRole('heading',{name:'Exercises',exact:true})).toBeVisible();await page.goBack();await expect(page.getByRole('heading',{name:'Overview',exact:true})).toBeVisible()
 expect(forbidden).toEqual([])
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('direct demo link and chart table work without a session',async({page})=>{
 await page.goto('/dashboard?demo=1');await page.getByText('View exact values',{exact:true}).click();await expect(page.getByRole('table',{name:'Weekly volume'})).toBeVisible();await expect(page.getByRole('heading',{name:'The work adds up'})).toBeVisible()
})
