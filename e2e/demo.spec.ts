import { test,expect } from '@playwright/test'
test('account-free demo routes preserve navigation and reload',async({page})=>{
 const forbidden:string[]=[];page.on('request',req=>{if(/api\/hevy|api\/coach|api\/insights|api\/chat/.test(req.url()))forbidden.push(req.url())})
 await page.goto('/');await page.getByRole('link',{name:'Try with demo data'}).click();await expect(page.getByText('DEMO DATA',{exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Overview',exact:true})).toBeVisible()
 const nav=page.getByRole('navigation',{name:/Main navigation|Mobile navigation/}).filter({visible:true})
 await nav.getByRole('link',{name:/Exercises/}).click();await expect(page).toHaveURL(/\/exercises\?demo=1/);await page.getByPlaceholder('Find an exercise…').fill('pulldown');await expect(page.getByRole('link',{name:/Lat Pulldown/})).toBeVisible()
 await page.reload();await expect(page.getByRole('heading',{name:'Exercises',exact:true})).toBeVisible();await page.goBack();await expect(page.getByRole('heading',{name:'Overview',exact:true})).toBeVisible()
 expect(forbidden).toEqual([])
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('direct demo link and chart table work without a session',async({page})=>{
 await page.goto('/dashboard?demo=1');await page.getByText('View exact values',{exact:true}).first().click();await expect(page.getByRole('table',{name:'Weekly volume'})).toBeVisible();await expect(page.getByRole('heading',{name:'Weekly volume'})).toBeVisible()
})
test('range and comparison are shareable, global, and restored by history',async({page})=>{
 await page.goto('/dashboard?demo=1');await expect(page.getByTestId('kpi-sessions')).toHaveText('40')
 await page.getByRole('button',{name:'All',exact:true}).click();await expect(page).toHaveURL(/range=all/);await expect(page.getByTestId('kpi-sessions')).toHaveText('252');await expect(page.getByRole('checkbox',{name:'Compare previous period'})).toBeDisabled()
 await page.getByRole('button',{name:'4w',exact:true}).click();await expect(page.getByRole('button',{name:'4w',exact:true})).toHaveAttribute('aria-pressed','true');await page.getByRole('checkbox',{name:'Compare previous period'}).check();await expect(page).toHaveURL(/compare=1/);await expect(page.getByTestId('comparison')).toHaveCount(6)
 const count=await page.getByTestId('kpi-sessions').textContent();expect(Number(count)).toBeLessThan(40)
 const nav=page.getByRole('navigation',{name:/Main navigation|Mobile navigation/}).filter({visible:true});await nav.getByRole('link',{name:/Exercises/}).click();await expect(page).toHaveURL(/exercises.*range=4w.*compare=1/);await page.goBack();await expect(page).toHaveURL(/dashboard.*compare=1/);await expect(page.getByTestId('kpi-sessions')).toHaveText(count!)
 await page.reload();await expect(page.getByTestId('comparison')).toHaveCount(6)
})
test('custom period and invalid query are handled consistently',async({page})=>{
 await page.goto('/dashboard?demo=1&range=custom&from=2026-10-01&to=2026-10-07&compare=1');await expect(page.getByTestId('kpi-sessions')).toHaveText('4');await expect(page.getByLabel('Range start')).toHaveValue('2026-10-01')
 await page.goto('/dashboard?demo=1&range=garbage&tz=Invalid');await expect(page.getByTestId('kpi-sessions')).toHaveText('40');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('exercise detail exposes exact records, history, and a reasoned next session',async({page})=>{
 await page.goto('/exercises?demo=1&range=12w');await page.getByRole('link',{name:/Bench Press \(Barbell\)/}).click();await expect(page).toHaveURL(/exercises\/bench\?demo=1&range=12w/)
 await expect(page.getByRole('heading',{name:'Bench Press (Barbell)',exact:true})).toBeVisible();await expect(page.getByRole('table',{name:'Rep personal records'}).getByRole('row')).toHaveCount(16)
 await expect(page.getByRole('heading',{name:'Your next session'})).toBeVisible();await expect(page.getByText(/Build reps at the same load|All .* working sets reached/)).toBeVisible()
 await expect(page.getByRole('table',{name:'Full exercise set history'})).toBeVisible();await page.locator('summary').filter({hasText:'Analysis settings'}).click();await page.getByLabel('e1RM formula').selectOption('brzycki');await expect(page.getByText('brzycki · 1–12 reps only')).toBeVisible()
 await page.goto('/exercises/missing?demo=1');await expect(page.getByRole('heading',{name:'No exercise data in this period'})).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('rich overview offers progression, training patterns, and volume-based workout drill-down',async({page})=>{
 await page.goto('/dashboard?demo=1');await expect(page.getByRole('heading',{name:'Lift progression',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Rep ranges',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Weekly sets by muscle',exact:true})).toBeVisible()
 const calendar=page.getByRole('link',{name:/2026-10-21: 1 sessions.*working volume/});await calendar.focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/workouts\/demo-2026-10-21/);await expect(page.getByRole('heading',{name:'Pull',exact:true})).toBeVisible();await expect(page.getByRole('table',{name:'Lat Pulldown (Cable) sets',exact:true})).toBeVisible();await expect(page.getByText('Working volume',{exact:true})).toBeVisible();await page.getByRole('link',{name:/Lat Pulldown/}).click();await expect(page).toHaveURL(/exercises\/pulldown/)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('muscle map and weekly-set table share accessible evidence',async({page})=>{
 await page.goto('/dashboard?demo=1');await expect(page.getByRole('heading',{name:'Weekly muscle volume',exact:true})).toBeVisible();const map=page.getByRole('group',{name:/Original front and back muscle map/});const chest=map.getByRole('button',{name:/Front chest:/}).first();await chest.focus();await page.keyboard.press('Enter');await expect(chest).toHaveAttribute('aria-pressed','true');await expect(page.getByRole('table',{name:'Weekly estimated hard sets'})).toBeVisible();await expect(page.getByText(/broad hypertrophy guideline/)).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
