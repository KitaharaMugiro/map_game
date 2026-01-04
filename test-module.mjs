import { chromium } from 'playwright';

async function test() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newContext().then(ctx => ctx.newPage());

  // types.tsの内容を取得
  page.on('response', async response => {
    if (response.url().includes('/src/types')) {
      console.log('📦 types.ts loaded from:', response.url());
      console.log('Status:', response.status());
      const text = await response.text().catch(() => 'Could not read');
      console.log('Content length:', text.length);
      console.log('First 500 chars:\n', text.substring(0, 500));
      console.log('\nSearching for "export interface MapChunk"...');
      console.log('Found:', text.includes('export interface MapChunk'));
    }
  });

  await page.goto('http://localhost:5173');
  await page.waitForTimeout(3000);

  await browser.close();
}

test().catch(console.error);
