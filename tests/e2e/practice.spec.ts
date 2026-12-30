import {test,expect} from '@playwright/test';

const lessons:Record<string,number[]>={
  'tile-kingdom':[0,1,0], 'island-traders':[1,0,1], 'loot-betrayal':[0,1,0],
  'crown-conspiracy':[1,0,1], 'seven-horizons':[0,1,0]
};
for(const width of [320,1280]){
  test('practice on '+width+'px needs no room and gives feedback for every option',async({page})=>{
    const requests:string[]=[];
    const sockets:string[]=[];
    page.on('websocket',socket=>{if(socket.url().includes('/api/rooms'))sockets.push(socket.url())});
    page.on('request',req=>{if(req.url().includes('/api/rooms')) requests.push(req.url())});
    await page.setViewportSize({width,height:width===320?640:720});
    for(const [id,answers] of Object.entries(lessons)){
      await page.goto('/#/host?game='+id);
      const start=page.locator('.feature-details').getByTestId('practice-'+id);
      await start.click();
      const panel=page.getByTestId('practice'), next=panel.getByTestId('lesson-next');
      await expect(panel).toBeVisible();
      for(const [step,answer] of answers.entries()){
        await expect(panel.locator('h2')).toContainText((step+1)+'/3');
        await expect(panel.getByRole('status').last()).toHaveAttribute('data-state','hint');
        await panel.getByTestId('answer-'+(1-answer)).click();
        await expect(next).toBeDisabled();
        await expect(panel.locator('[data-state=retry]')).toBeVisible();
        await panel.getByTestId('answer-'+answer).click();
        await expect(next).toBeEnabled();
        await expect(panel.locator('[data-state=success]')).toBeVisible();
        await expect.poll(()=>panel.locator('img').evaluateAll(images=>images.every(img=>(img as HTMLImageElement).naturalWidth>0))).toBe(true);
        expect(await panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
        if(step===1)await page.screenshot({path:'test-results/practice-'+id+'-'+width+'.jpg',quality:92,animations:'disabled'});
        await next.click();
      }
      await expect(panel).not.toBeVisible();
      await expect(start).toBeFocused();
      await expect(page.getByTestId('host-create-submit')).toBeVisible();
    }
    expect(requests).toEqual([]);
    expect(sockets).toEqual([]);
    expect(await page.evaluate(()=>('__THREE__' in window))).toBe(false);
  });
}

test('guided demo, replay, keyboard and English rules stay in the same game',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/#/host?game=island-traders');
  await page.getByRole('button',{name:'RU / EN'}).click();
  await page.getByTestId('open-rules').click();
  const rules=page.getByTestId('rules-dialog');
  const entry=rules.getByRole('button',{name:'Try a turn'});
  await entry.click();
  const lesson=page.getByTestId('practice');
  await expect(lesson).toContainText('Island Traders');
  await lesson.getByRole('button',{name:'Show move'}).click();
  await expect(lesson.getByTestId('lesson-next')).toBeEnabled();
  await lesson.getByRole('button',{name:'Replay'}).click();
  await expect(lesson.getByTestId('lesson-next')).toBeDisabled();
  await lesson.getByRole('button',{name:'Two corners away',exact:true}).first().press('Enter');
  await lesson.getByTestId('lesson-next').click();
  await expect(lesson.locator('h2')).toContainText('2/3');
  await page.keyboard.press('Escape');
  await expect(lesson).toHaveCount(0);
  await expect(entry).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(rules).not.toBeVisible();
  await expect(page.getByTestId('choose-island-traders')).toHaveAttribute('aria-pressed','true');
});
