const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function check() {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    const home = 'https://saimonkingsley.github.io/autoprognoz-demo/';
    await page.goto(home);
    await page.waitForURL(home + 'live/');
    await page.getByRole('link', {name:'Демо прогноза', exact:true}).click();
    await page.waitForURL(home + 'demo/');
    await page.locator('#make option').first().waitFor({state:'attached'});
    await page.getByRole('link', {name:'Найти реальные предложения автосалонов'}).click();
    await page.waitForURL(home + 'live/');
    const apiResponse = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.origin === 'https://autosalons.ru' && url.pathname === '/api/cars/';
    });
    const [response] = await Promise.all([apiResponse, page.locator('form button').click()]);
    assert.ok(response.ok(), 'Источник вернул HTTP ' + response.status());
    await page.waitForFunction(() => /^(Подходящих объявлений:|Не удалось)/.test(
      document.getElementById('status').textContent), null, { timeout: 35000 });
    const status = await page.locator('#status').innerText();
    const count = /^Подходящих объявлений: (\d+)(?: ·|$)/.exec(status);
    assert.ok(count, status);
    const cards = page.locator('#offers article');
    assert.equal(await cards.count(), Number(count[1]), 'Количество карточек расходится со счётчиком');
    if (!Number(count[1])) {
      console.log('Поиск выполнен. Выдача пуста, переход к продавцу пропущен.');
      return;
    }
    const seller = cards.first().locator(':scope > a');
    const href = new URL(await seller.getAttribute('href'));
    assert.equal(href.origin, 'https://autosalons.ru');
    const [destination] = await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded' }), seller.click()
    ]);
    assert.ok(destination?.ok(), 'Ошибка открытия карточки продавца');
    assert.equal(new URL(page.url()).origin, href.origin);
    console.log(status + '. Страница продавца открылась.');
  } finally {
    await browser.close();
  }
}

check().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
