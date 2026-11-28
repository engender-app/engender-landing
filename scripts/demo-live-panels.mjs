export const demoTime = new Date('2026-10-12T20:15:00Z');

export async function startDemoTimer(page) {
  // Replace the fixture's nine-hour session with one that started 42 minutes ago.
  const timer = page.locator('[data-wear-running-tile]');
  await timer.locator('[data-wear-stop]').click();
  await timer.waitFor({ state: 'detached' });
  await page.locator('[data-nav-fab]').click();
  await page.locator('[data-choose="wear"]:enabled').click();
  await timer.waitFor();
  await page.clock.setFixedTime(new Date(demoTime.getTime() + 42 * 60_000));
}

export async function waitForDemoPanels(page) {
  await page.locator('[data-wear-running-tile]').waitFor();
  await page.locator('[data-dose-panel-tile][data-weight="row"]').waitFor();
  await page.locator('[data-wear-duration-cue]').waitFor({ state: 'detached' });
}
