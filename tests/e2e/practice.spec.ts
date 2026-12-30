import {test,expect} from '@playwright/test';

const lessons:Record<string,number[]>={
  'tile-kingdom':[0,1,0], 'island-traders':[1,0,1], 'loot-betrayal':[0,1,0],
  'crown-conspiracy':[1,0,1], 'seven-horizons':[0,1,0]
};
for(const width of [320,1280]){
  test('practice on '+width+'px needs no room and gives feedback for every option',async({page})=>{
    const requests:string[]=[];
    page.on('request',req=>{if(req.url().includes('/api/rooms')) requests.push(req.url())});
    await page.setViewportSize({width,height:width===320?640:720});
    for(const [id,answers] of Object.entries(lessons)){
      await page.goto('/#/host?game='+id);
      await page.locator('.feature-details').getByTestId('practice-'+id).click();
      const panel=page.getByTestId('practice'), next=panel.getByTestId('lesson-next');
      await expect(panel).toBeVisible();
      for(const [step,answer] of answers.entries()){
        await expect(panel.locator('h2')).toContainText((step+1)+'/3');
        await panel.getByTestId('answer-'+(1-answer)).click();
        await expect(next).toBeDisabled();
        await panel.getByTestId('answer-'+answer).click();
        await expect(next).toBeEnabled();
        expect(await panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
        if(step===1)await page.screenshot({path:'test-results/practice-'+id+'-'+width+'.jpg',quality:92});
        await next.click();
      }
      await expect(panel).not.toBeVisible();
      await expect(page.getByTestId('host-create-submit')).toBeVisible();
    }
    expect(requests).toEqual([]);
  });
}
