import {test,expect} from '@playwright/test';
test('all 19 original card illustrations render through production role and card components',async({page})=>{
 await page.setViewportSize({width:1280,height:1060});await page.goto('/#/host');
 await page.evaluate(async()=>{const path='/src/new-art-gallery.fixture.tsx';const m=await import(path);m.showNewArtGallery()});
 const role=page.getByTestId('court-art-gallery').locator('img.court-portrait'),city=page.getByTestId('horizon-art-gallery').locator('img.horizon-illustration');
 await expect(role).toHaveCount(7);await expect(city).toHaveCount(12);
 const images=page.locator('main img[data-art]');await expect.poll(async()=>images.evaluateAll(nodes=>nodes.every(n=>(n as HTMLImageElement).complete&&(n as HTMLImageElement).naturalWidth>0))).toBe(true);
 const ids=await images.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-art')));expect(new Set(ids).size).toBe(19);
 await page.screenshot({path:'test-results/new-art-gallery.jpg',type:'jpeg',quality:90,fullPage:true});
});
