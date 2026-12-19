// Run against the live Vite preview with node tests/landing/captureProof.mjs.
import assert from 'node:assert/strict';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

const output = homedir() + '/homer/output/yanqing-app-bg/proof';
const browser = await chromium.launch({
    executablePath: homedir() + '/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell',
});
try {
    for (const variant of ['a', 'b', 'c']) {
        for (const width of [1440, 1024, 768, 767]) {
            const page = await browser.newPage({ viewport: { width, height: width === 1440 ? 900 : 768 } });
            await page.goto('http://127.0.0.1:5199/?proof=' + variant);
            const cards = page.locator('[data-proof="' + variant + '"]');
            await cards.last().waitFor();
            assert.equal(await cards.count(), 3);
            await page.evaluate(() => document.fonts.ready);
            await page.waitForTimeout(1100);
            const shot = suffix => page.screenshot({ path: output + '/' + variant + '-' + suffix + '.png' });
            const row = cards.first().locator('..');
            const size = b => ({ width: b.width, height: b.height });
            const before = size(await row.boundingBox());
            for (const offer of ['enterprise', 'personal', 'training']) {
                const card = page.locator(`[data-offer="${offer}"]`);
                await card.hover();
                if (width === 1440 && offer === 'enterprise') {
                    await page.waitForTimeout(420);
                    await shot('mid');
                }
                await page.waitForTimeout(1100);
                if (width >= 1024) await shot(offer + '-' + width);
                // Hover may scroll the page. Compare only dimensions.
                assert.deepEqual(size(await row.boundingBox()), before);
                assert.equal(await card.getAttribute('data-active'), String(width >= 768));
                if (width < 768) continue;
                assert.equal(await card.locator('.proof-figure').count(), offer === 'training' ? 2 : 3);
                assert.equal(await card.locator('.proof-title').evaluate(el => getComputedStyle(el).opacity), '1');
                for (const [selector, color] of [['.proof-digits', 'rgb(241, 234, 223)'], ['.proof-unit', 'rgb(240, 74, 50)']]) {
                    const colors = await card.locator(selector).evaluateAll(els => els.map(el => getComputedStyle(el).color));
                    for (const actual of colors) assert.equal(actual, color);
                }
                const box = await card.boundingBox();
                if (variant === 'b') {
                    const panel = await card.locator('.proof-panel').boundingBox();
                    const cta = await page.locator('a[href="#work"]').filter({ hasText: 'See the work' }).first().boundingBox();
                    assert.ok(panel.y >= cta.y + cta.height + (width >= 1024 ? 12 : 6));
                    assert.ok(Math.abs(panel.x - box.x) < 0.1 && panel.width <= box.width + 0.1);
                    assert.ok(panel.y + panel.height < box.y);
                } else {
                    const title = await card.locator('.proof-title').boundingBox();
                    const first = await card.locator('.proof-figure').first().boundingBox();
                    assert.ok(first.y >= title.y + title.height);
                }
            }
            await page.mouse.move(0, 0);
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await cards.first().locator('xpath=preceding::a[1]').focus();
            for (const card of await cards.all()) {
                await page.keyboard.press('Tab');
                await page.waitForTimeout(250);
                assert.equal(await card.getAttribute('data-active'), String(width >= 768));
                assert.equal(await card.locator('.proof-layer').evaluate(el => el.getAnimations({ subtree: true }).length), 0);
            }
            await page.close();
        }
    }
} finally {
    await browser.close();
}
