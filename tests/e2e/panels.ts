/** The ways to MENU and SETTINGS that all browser tests share. */
import { expect, type Page } from '@playwright/test';

export type Tab = 'Sound' | 'Rhythm' | 'Room' | 'Check-ins' | 'Alerts';

const dialog = (page: Page, name: 'Menu' | 'Settings') =>
  page.getByRole('dialog', { name, exact: true });

async function open(page: Page, name: 'Menu' | 'Settings') {
  const panel = dialog(page, name);
  if (!(await panel.isVisible())) await page.getByRole('button', { name, exact: true }).click();
  await expect(panel).toBeVisible();
  return panel;
}

export const openMenu = (page: Page) => open(page, 'Menu');

export async function openSettings(page: Page, tab: Tab) {
  const panel = await open(page, 'Settings');
  await panel.getByRole('tab', { name: tab }).click();
  await expect(panel.getByRole('tabpanel', { name: tab })).toBeVisible();
  return panel;
}

export async function closePanel(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** Opens MENU and chooses an entry. */
export async function choose(page: Page, entry: string) {
  const menu = await openMenu(page);
  await menu.getByRole('button', { name: entry, exact: true }).click();
  await expect(menu).toHaveCount(0);
}

/** So that "Start focus" leaves everything in the tab. */
export async function withoutFloatingWindow(page: Page) {
  const settings = await openSettings(page, 'Alerts');
  await settings.getByRole('checkbox', { name: 'Open the floating window when I start' }).uncheck();
  await closePanel(page);
}
