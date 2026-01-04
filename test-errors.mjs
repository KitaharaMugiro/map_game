import { chromium } from 'playwright';

async function test() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const errors = [];
  const consoleMessages = [];

  // すべてのコンソールメッセージをキャプチャ
  page.on('console', msg => {
    const message = `[${msg.type()}] ${msg.text()}`;
    consoleMessages.push(message);
    console.log(message);
  });

  // ページエラーをキャプチャ
  page.on('pageerror', error => {
    const errorMsg = `PAGE ERROR: ${error.message}\nStack: ${error.stack}`;
    errors.push(errorMsg);
    console.log('❌', errorMsg);
  });

  // リクエストの失敗をキャプチャ
  page.on('requestfailed', request => {
    console.log('❌ Request failed:', request.url(), request.failure().errorText);
  });

  console.log('🚀 ページを開きます...');
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });

  // 少し待機
  await page.waitForTimeout(3000);

  console.log('\n\n=== エラーサマリー ===');
  if (errors.length > 0) {
    console.log(`❌ ${errors.length}個のエラーが見つかりました:\n`);
    errors.forEach((err, i) => {
      console.log(`${i + 1}. ${err}\n`);
    });
  } else {
    console.log('✅ ページエラーなし');
  }

  await browser.close();
}

test().catch(console.error);
