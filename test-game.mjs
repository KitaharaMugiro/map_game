import { chromium } from 'playwright';

async function test() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  console.log('🚀 ブラウザを起動しました');

  // ページを開く
  await page.goto('http://localhost:5173');
  console.log('📱 http://localhost:5173 にアクセスしました');

  // 2秒待機
  await page.waitForTimeout(2000);

  // スクリーンショット撮影
  await page.screenshot({ path: 'test-screenshot-1.png', fullPage: true });
  console.log('📸 スクリーンショット1を撮影しました: test-screenshot-1.png');

  // コンソールエラーをキャプチャ
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
      console.log('❌ コンソールエラー:', msg.text());
    }
  });

  page.on('pageerror', error => {
    console.log('❌ ページエラー:', error.message);
    errors.push(error.message);
  });

  // ページのHTMLを取得
  const html = await page.content();
  console.log('\n📄 ページHTML (最初の500文字):');
  console.log(html.substring(0, 500));

  // キャラクター選択画面の確認
  try {
    const title = await page.locator('h1').first().textContent({ timeout: 5000 });
    console.log('\n✅ タイトル:', title);

    // プレイヤー名入力欄があるか
    const nameInput = await page.locator('input[placeholder*="プレイヤー"]').first();
    if (await nameInput.isVisible()) {
      console.log('✅ プレイヤー名入力欄が表示されています');

      // 名前を入力
      await nameInput.fill('テストプレイヤー');
      console.log('✅ プレイヤー名を入力しました');

      await page.screenshot({ path: 'test-screenshot-2.png', fullPage: true });
      console.log('📸 スクリーンショット2を撮影しました: test-screenshot-2.png');

      // キャラクターを選択
      const narutoCard = await page.locator('text=ナルト').first();
      if (await narutoCard.isVisible()) {
        await narutoCard.click();
        console.log('✅ ナルトを選択しました');

        await page.screenshot({ path: 'test-screenshot-3.png', fullPage: true });
        console.log('📸 スクリーンショット3を撮影しました: test-screenshot-3.png');

        // ゲーム開始ボタンをクリック
        await page.waitForTimeout(500);
        const startButton = await page.locator('button:has-text("ゲーム開始")');
        if (await startButton.isVisible()) {
          await startButton.click();
          console.log('✅ ゲーム開始ボタンをクリックしました');

          // ゲーム画面が表示されるまで待機
          await page.waitForTimeout(2000);

          await page.screenshot({ path: 'test-screenshot-4-game.png', fullPage: true });
          console.log('📸 スクリーンショット4（ゲーム画面）を撮影しました: test-screenshot-4-game.png');

          // Canvasがあるか確認
          const canvas = await page.locator('canvas');
          if (await canvas.isVisible()) {
            console.log('✅ ゲームキャンバスが表示されています');
          } else {
            console.log('❌ ゲームキャンバスが見つかりません');
          }
        } else {
          console.log('❌ ゲーム開始ボタンが見つかりません');
        }
      } else {
        console.log('❌ ナルトカードが見つかりません');
      }
    } else {
      console.log('❌ プレイヤー名入力欄が見つかりません');
    }
  } catch (error) {
    console.log('❌ エラーが発生しました:', error.message);
  }

  // エラーサマリー
  console.log('\n📊 テスト結果サマリー:');
  if (errors.length === 0) {
    console.log('✅ エラーなし');
  } else {
    console.log(`❌ ${errors.length}個のエラーが検出されました:`);
    errors.forEach((err, i) => {
      console.log(`  ${i + 1}. ${err}`);
    });
  }

  // 5秒待ってからクローズ
  console.log('\n⏳ 5秒後にブラウザを閉じます...');
  await page.waitForTimeout(5000);

  await browser.close();
  console.log('👋 テスト完了');
}

test().catch(console.error);
