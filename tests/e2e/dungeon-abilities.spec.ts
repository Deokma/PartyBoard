import {test,expect} from '@playwright/test';
test('deterministic ability example previews actual monster and equipment bonuses, then plays into the shown victory',async({page})=>{
 await page.setViewportSize({width:320,height:640});await page.goto('/#/host');
 await page.evaluate(async()=>{const module='/src/dungeon-ability.fixture.tsx';(await import(module)).showAbilityFixture('player')});
 await expect(page.getByTestId('dungeon-monster-ability')).toContainText('без брони');
 await expect(page.getByTestId('dungeon-monster-ability')).toContainText('Снаряжение +3');
 await page.getByTestId('dungeon-card-fixture-boost').click();
 await expect(page.getByTestId('dungeon-card-dialog')).toBeVisible();
 await expect(page.getByTestId('dungeon-card-dialog').locator('.loot-description')).toContainText('Монстр теряет до 2 силы');
 await expect(page.getByTestId('dungeon-forecast')).toContainText('14 против 8');
 expect(await page.getByTestId('dungeon-card-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1)).toBe(true);
 await page.screenshot({path:'test-results/dungeon-ability-preview.jpg',type:'jpeg',quality:90});
 await page.getByTestId('dungeon-play-card').click();
 await expect(page.locator('.phone-battle')).toContainText('14');
 await expect(page.locator('.phone-battle')).toContainText('8');
 await expect(page.locator('.battle-actions')).toHaveAttribute('data-winning','true');
 await page.getByTestId('dungeon-fight').click();
 await expect(page.locator('.dungeon-victory > h2')).toHaveText('Первый');
});

test('double-aid card shows exact two-card reward before play on a 320 pixel phone',async({page})=>{
 await page.setViewportSize({width:320,height:640});await page.goto('/#/host');
 await page.evaluate(async()=>{const module='/src/dungeon-ability.fixture.tsx';(await import(module)).showAbilityFixture('player','aid')});
 await page.getByTestId('dungeon-card-fixture-aid').click();
 await expect(page.getByTestId('dungeon-card-dialog').locator('.loot-description')).toContainText('вы (помощник) получите 2 карты вместо 1');
 await expect(page.getByTestId('dungeon-forecast')).toContainText('При победе героя вы получите 2 карт');
 expect(await page.getByTestId('dungeon-card-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1)).toBe(true);
 await page.screenshot({path:'test-results/dungeon-ability-aid.jpg',type:'jpeg',quality:90});
 await page.getByTestId('dungeon-play-card').click();
 await expect(page.getByTestId('dungeon-card-fixture-aid')).toHaveCount(0);
 await expect(page.locator('.phone-battle')).toContainText('13');
});
