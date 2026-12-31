import {test,expect,devices,type Page} from '@playwright/test';
async function show(page:Page,viewer:'a'|'b'|'c'|'host',scene:'rich'|'long'|'guarded'|'encounter'|'loot'|'trap'|'outcome'){
 await page.goto('/#/host');
 await page.evaluate(async({viewer,scene})=>{const module='/src/dungeon-ability.fixture.tsx';(await import(module)).showDungeonLayoutFixture(viewer,scene)},{viewer,scene});
}
async function inspectLayout(page:Page,compact:boolean){
 const hand=page.locator('.dungeon-hand'),footer=page.locator('.phone-action'),context=page.locator('.phone-combat-context');
 await expect(hand.locator('.loot-card')).toHaveCount(7);
 await expect(context).toBeVisible();
 const metrics=await page.evaluate(()=>{
  const rect=(selector:string)=>document.querySelector(selector)!.getBoundingClientRect();
  const hand=document.querySelector('.dungeon-hand')! as HTMLElement;return {handHeight:hand.clientHeight,handScroll:hand.scrollHeight,handBottom:rect('.dungeon-hand').bottom,footerTop:rect('.phone-action').top,contextHeight:rect('.phone-combat-context').height,battleHeight:rect('.phone-battle').height,abilityHeight:[...document.querySelectorAll('.phone-monster-ability')].reduce((n,e)=>n+e.getBoundingClientRect().height,0),horizontal:document.documentElement.scrollWidth>innerWidth+2,visual:window.visualViewport?.height??innerHeight};
 });
 expect(metrics.horizontal).toBe(false);expect(metrics.abilityHeight).toBeLessThan(110);expect(metrics.contextHeight-metrics.battleHeight).toBeLessThan(130);
 expect(metrics.handHeight).toBeGreaterThan(85);
 if(compact){
  expect(metrics.handBottom).toBeLessThanOrEqual(metrics.footerTop+2);
  if(metrics.handScroll>metrics.handHeight+3){await hand.evaluate(el=>el.scrollTop=el.scrollHeight);expect(await hand.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);}
 }
 const last=hand.locator('.loot-card').last();await last.click();await expect(page.getByTestId('dungeon-card-dialog')).toBeVisible();await page.getByTestId('dungeon-close-card').click();
}
for(const size of [{width:320,height:568},{width:390,height:844},{width:576,height:1280},{width:740,height:850},{width:844,height:390}]){
 test('mobile battle response: both viewers, rich and long effect at '+size.width+'x'+size.height,async({browser},testInfo)=>{
  const mobile=size.width<=576;const context=await browser.newContext({...mobile?devices['Pixel 7']:{},viewport:size,deviceScaleFactor:1});
  try{const p=await context.newPage();
   for(const scene of ['rich','long'] as const)for(const viewer of ['a','b'] as const){
    await show(p,viewer,scene);
    await expect(p.getByTestId('dungeon-monster-ability')).toContainText(scene==='rich'?'сражающийся герой получает +1 карту':'слабейшее снаряжение');
    await expect(p.getByTestId('dungeon-pass')).toHaveCount(viewer==='b'?1:0);
    await inspectLayout(p,size.height>=446);
    if((size.width===320&&scene==='rich'&&viewer==='b')||(size.width===576&&scene==='long'&&viewer==='a')){
     await p.locator('.dungeon-hand').evaluate(el=>el.scrollTop=0);await p.screenshot({path:testInfo.outputPath('mobile-'+scene+'-'+viewer+'.jpg'),type:'jpeg',quality:90});
    }
   }
   if(size.width===320){await show(p,'c','guarded');await expect(p.locator('.phone-monster-ability')).toHaveCount(2);await inspectLayout(p,true);}
  }finally{await context.close()}
 });
}
test('only the choosing hero sees event choices; a waiting phone can inspect its own hand',async({page})=>{
 await page.setViewportSize({width:320,height:568});
 await show(page,'b','encounter');await expect(page.getByTestId('dungeon-encounter')).toHaveCount(0);await expect(page.getByTestId('dungeon-choice-safe')).toHaveCount(0);
 await expect(page.locator('.phone-action')).toContainText('Сейчас решает Первый');await expect(page.locator('.dungeon-hand .loot-card')).toHaveCount(7);
 await page.locator('.dungeon-hand .loot-card').last().click();await expect(page.getByTestId('dungeon-card-dialog')).toBeVisible();await page.getByTestId('dungeon-close-card').click();
 await show(page,'a','encounter');await expect(page.getByTestId('dungeon-encounter')).toBeVisible();await expect(page.getByTestId('dungeon-choice-safe')).toBeEnabled();await expect(page.getByTestId('dungeon-choice-risk')).toBeEnabled();
});

test('resolved door loot, trap and event are illustrated to host and owner only',async({page})=>{
 for(const scene of ['loot','trap','outcome'] as const){
  await page.setViewportSize({width:1280,height:720});await show(page,'host',scene);
  const card=page.getByTestId('dungeon-door-result');await expect(card).toBeVisible();await expect(card.locator('img')).toBeVisible();await expect(card.locator('h2')).not.toBeEmpty();
  await page.setViewportSize({width:320,height:568});await show(page,'a',scene);
  await expect(card).toBeVisible();await expect(card.locator('img')).toBeVisible();await expect(page.locator('.dungeon-hand .loot-card').first()).toBeVisible();
  await show(page,'b',scene);await expect(card).toHaveCount(0);await expect(page.getByTestId('dungeon-open')).toBeEnabled();
 }
});

test('inspect actual equipped bonuses without revealing private hands',async({page})=>{
 await page.setViewportSize({width:1280,height:720});await show(page,'host','rich');
 await page.getByTestId('dungeon-gear-inspect-a').click();const modal=page.getByTestId('dungeon-gear-inspector');await expect(modal).toBeVisible();await expect(modal.getByTestId('dungeon-public-gear')).toHaveCount(1);await expect(modal).toContainText('Базовая сила');await page.getByTestId('dungeon-close-gear').click();
 await page.setViewportSize({width:320,height:568});await show(page,'b','rich');await page.getByTestId('dungeon-gear-inspect-b').click();await modal.getByTestId('dungeon-gear-select').selectOption('a');await expect(modal.getByTestId('dungeon-public-gear')).toHaveCount(1);await expect(modal).toContainText('Базовая сила');await expect(modal).not.toContainText('Термос');await page.getByTestId('dungeon-close-gear').click();await expect(page.getByTestId('dungeon-pass')).toBeEnabled();
});
