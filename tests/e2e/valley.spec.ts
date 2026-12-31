import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

test('animated valley: castle entrance, clouds and flags',async({page},info)=>{
 await page.setViewportSize({width:1280,height:720});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/games/');
 const canvas=page.locator('.scenery.live canvas');
 await expect(canvas).toBeVisible({timeout:20000});
 const dir=resolve(__dirname,'../..','test-results','valley');
 await mkdir(dir,{recursive:true});
 // Real browser frames verify that the landscape remains animated.
 await page.waitForTimeout(1400);
 const first=await page.screenshot({path:resolve(dir,'valley-1.jpg'),type:'jpeg',quality:90});
 await page.waitForTimeout(1800);
 const second=await page.screenshot({path:resolve(dir,'valley-2.jpg'),type:'jpeg',quality:90});
 await page.waitForTimeout(1800);
 await page.screenshot({path:resolve(dir,'valley-3.jpg'),type:'jpeg',quality:90});
 expect(first.equals(second)).toBe(false);
 expect(errors).toEqual([]);
 await info.attach('animated valley',{body:second,contentType:'image/jpeg'});
});
