import {test,expect} from '@playwright/test';
test('all 168 dungeon cards have distinct local paintings and display their actual art',async({page})=>{
 await page.setViewportSize({width:1280,height:1100});await page.goto('/#/host');
 await page.evaluate(async()=>{const path='/src/dungeon-gallery.fixture.tsx';const m=await import(path);m.showDungeonGallery()});
 const cards=page.getByTestId('gallery-cards'),monsters=page.getByTestId('gallery-monsters'),doors=page.getByTestId('gallery-doors');
 await expect(cards.locator('.loot-card')).toHaveCount(96);await expect(monsters.locator('.dungeon-illustration')).toHaveCount(42);await expect(doors.locator('.dungeon-illustration')).toHaveCount(30);
 const paintings=page.locator('main img[data-art-source=illustration]');
 await expect(paintings).toHaveCount(168);
 await expect.poll(async()=>paintings.evaluateAll(nodes=>nodes.every(n=>(n as HTMLImageElement).complete&&(n as HTMLImageElement).naturalWidth>0))).toBe(true);
 const art=await paintings.evaluateAll(nodes=>nodes.map(n=>({identity:n.getAttribute('data-card-art'),src:(n as HTMLImageElement).currentSrc})));
 expect(art.every(x=>x.identity)).toBe(true);expect(new Set(art.map(x=>x.identity)).size).toBe(168);expect(new Set(art.map(x=>x.src)).size).toBe(168);
 await expect(cards.getByText('Монстр теряет до 2 силы',{exact:false}).first()).toBeVisible();
 await page.screenshot({path:'test-results/dungeon-gallery.jpg',type:'jpeg',quality:90});
});
