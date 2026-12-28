import {test,expect} from '@playwright/test';
test('original illustrated deck has all ten card designs and six monster portraits',async({page})=>{
 await page.setViewportSize({width:1280,height:1100});await page.goto('/#/host');
 await page.evaluate(async()=>{const path='/src/dungeon-gallery.fixture.tsx';const m=await import(path);m.showDungeonGallery()});
 const cards=page.getByTestId('gallery-cards'),monsters=page.getByTestId('gallery-monsters');
 await expect(cards.locator('.loot-card')).toHaveCount(10);await expect(monsters.locator('.dungeon-illustration')).toHaveCount(6);
 const art=await page.locator('main .dungeon-illustration').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-art')));
 expect(new Set(art).size).toBe(16);await expect(page.locator("main img[data-art-source=illustration]")).toHaveCount(16);await expect.poll(async()=>page.locator("main img[data-art-source=illustration]").evaluateAll(nodes=>nodes.every(n=>(n as HTMLImageElement).complete&&(n as HTMLImageElement).naturalWidth>0))).toBe(true);await page.screenshot({path:'test-results/dungeon-gallery.jpg',type:'jpeg',quality:90,fullPage:true})
});
