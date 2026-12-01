import { expect, test } from '@playwright/test';

test('首页资源、工作区和课程深层链接可用', async ({ page }) => {
  const failures: string[] = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
  });

  await page.goto('./');
  await expect(page.getByRole('heading', { name: '知识探索地图' })).toBeVisible();
  await expect(page.getByText('公开', { exact: true })).toBeVisible();
  await expect(page.locator('.course-card')).toHaveCount(4);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.getByRole('link', { name: '浏览课程' }).click();
  await page.getByRole('link', { name: /常微分方程/ }).click();
  await expect(page).toHaveURL(/\/lema-atlas\/#\/courses\/ode/u);
  await page.reload();
  await expect(page.getByRole('heading', { name: '常微分方程', exact: true })).toBeVisible();
  await expect(page.locator('script[type=module]')).toHaveAttribute('src', /^\/lema-atlas\/assets\//u);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(failures).toEqual([]);
});

test('搜索、图谱、复习的公开入口可用', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: '搜索知识' }).click();
  const dialog = page.getByRole('dialog', { name: '全局知识搜索' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('searchbox').fill('zz-test-missing-lematlas-23');
  await expect(dialog.getByText('0 条匹配')).toBeVisible();
  await dialog.getByRole('button', { name: '关闭搜索' }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole('link', { name: '图谱', exact: true }).click();
  await expect(page.getByRole('heading', { name: '知识图谱', exact: true })).toBeVisible();
  await page.getByRole('link', { name: '复习', exact: true }).click();
  await expect(page.getByRole('heading', { name: '复习桌' })).toBeVisible();
});
