import {test,expect} from '@playwright/test';
test('matching road edges and terminal junctions render on TV and phone',async({page})=>{
 await page.goto('/#/host');
 await page.evaluate(async()=>{const path='/src/board/road-preview.fixture.tsx';const fixture=await import(path);fixture.mountRoadFixture('3d')});
 let board=page.getByTestId('game-board');
 await expect(board).toHaveAttribute('data-renderer','three',{timeout:25000});await expect(board).toHaveAttribute('data-tile-count','7');
 await page.waitForTimeout(500);await board.screenshot({path:'test-results/roads-3d.jpg',type:'jpeg',quality:90});
 await page.setViewportSize({width:700,height:560});await page.reload();
 await page.evaluate(async()=>{const path='/src/board/road-preview.fixture.tsx';const fixture=await import(path);fixture.mountRoadFixture('2d')});
 board=page.getByTestId('game-board');await expect(board.locator('canvas')).toBeVisible({timeout:25000});
 await page.waitForTimeout(500);await board.screenshot({path:'test-results/roads-2d.jpg',type:'jpeg',quality:90});
});
