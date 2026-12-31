const { expect } = require('@playwright/test');

/**
 * Attach pageerror, console.error, and HTTP >= 500 listeners to a Playwright page.
 */
function attachErrorCollectors(page, options = {}) {
  const ignoreConsolePatterns = options.ignoreConsolePatterns || [];
  const ignoreServerErrorPaths = options.ignoreServerErrorPaths || [];
  const pageErrors = [];
  const consoleErrors = [];
  const serverErrors = [];

  const onPageError = (err) => {
    pageErrors.push(err && err.message ? err.message : String(err));
  };

  const onConsole = (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!ignoreConsolePatterns.some((rx) => rx.test(text))) {
        consoleErrors.push(text);
      }
    }
  };

  const onResponse = (res) => {
    if (res.status() >= 500 && !options.ignoreServerErrors) {
      const url = res.url();
      if (!ignoreServerErrorPaths.some((rx) => rx.test(url))) {
        serverErrors.push(`${res.status()} ${res.request().method()} ${url}`);
      }
    }
  };

  page.on('pageerror', onPageError);
  page.on('console', onConsole);
  page.on('response', onResponse);

  return {
    pageErrors,
    consoleErrors,
    serverErrors,
    assertClean({ allowServerErrors = false, allowConsoleErrors = false } = {}) {
      expect(pageErrors, `Uncaught pageerrors: ${pageErrors.join(' | ')}`).toEqual([]);
      if (!allowConsoleErrors) {
        expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
      }
      if (!allowServerErrors) {
        expect(serverErrors, `HTTP 5xx responses: ${serverErrors.join(' | ')}`).toEqual([]);
      }
    },
    detach() {
      page.off('pageerror', onPageError);
      page.off('console', onConsole);
      page.off('response', onResponse);
    },
  };
}

/**
 * Wait for lazy Suspense / loading indicators to settle on route transitions.
 */
async function waitForPageSettled(page) {
  const loader = page.getByText(/memuat halaman/i);
  if (await loader.isVisible().catch(() => false)) {
    await expect(loader).toBeHidden({ timeout: 15_000 });
  }
  await expect(page.locator('#root')).toBeVisible();
}

/**
 * Perform real UI login via #/login.
 */
async function loginViaUi(page, baseUrl, username, password, { expectSuccess = true } = {}) {
  await page.goto(`${baseUrl}/#/login`, { waitUntil: 'domcontentloaded' });
  const userInput = page.locator('#login-username').or(page.getByLabel(/username/i));
  const passInput = page.locator('#login-password').or(page.getByLabel(/kata sandi|password/i));
  await expect(userInput.first()).toBeVisible();
  await userInput.first().fill(username);
  await passInput.first().fill(password);
  await page.getByRole('button', { name: /masuk sistem/i }).click();

  if (expectSuccess) {
    await expect(page).not.toHaveURL(/#\/login$/, { timeout: 15_000 });
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.localStorage.getItem('pos_session'))))
      .toBe(true);
    await waitForPageSettled(page);
  }
}

/**
 * Seed authenticated session via API + localStorage('pos_session') and navigate to targetRoute.
 */
async function loginWithSession(page, baseUrl, apiClient, username, password, targetRoute = null) {
  const loginRes = await apiClient.login(username, password);
  if (!loginRes.ok || !loginRes.token) {
    throw new Error(`API login failed for ${username}: HTTP ${loginRes.status} ${loginRes.rawText}`);
  }
  const session = {
    ...loginRes.user,
    token: loginRes.token,
    sessionStartTime: Date.now(),
  };
  await page.addInitScript((sess) => {
    window.localStorage.setItem('pos_session', JSON.stringify(sess));
  }, session);

  const hash = targetRoute ? `#/${targetRoute}` : '#/';
  await page.goto(`${baseUrl}/${hash}`, { waitUntil: 'domcontentloaded' });
  await waitForPageSettled(page);
  return loginRes;
}

/**
 * Logout via TopNav profile menu -> "Logout / Keluar" -> "Ya, Keluar".
 */
async function logoutViaUi(page) {
  const profileBtn = page.getByRole('button', { name: /menu profil pengguna/i });
  await expect(profileBtn).toBeVisible();
  await profileBtn.click();
  await page.getByRole('button', { name: /logout|keluar/i }).click();
  const dialog = page.getByRole('dialog').last();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /ya, keluar/i }).click();
  await expect(page).toHaveURL(/#\/login/);
  await expect
    .poll(async () => page.evaluate(() => window.localStorage.getItem('pos_session')))
    .toBeNull();
}

/**
 * Navigate via hash route and wait for page content to settle.
 */
async function navigateToRoute(page, baseUrl, routeKey) {
  await page.goto(`${baseUrl}/#/${routeKey}`, { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(new RegExp(`#/${routeKey}`));
  await waitForPageSettled(page);
}

/**
 * Navigate via TopNav desktop group dropdown.
 */
async function navigateViaTopNav(page, groupLabel, itemLabel, subItemLabel = null) {
  const nav = page.getByRole('navigation', { name: /menu utama/i });
  await expect(nav).toBeVisible();
  if (groupLabel) {
    const groupBtn = nav.getByRole('button', { name: new RegExp(groupLabel, 'i') });
    await groupBtn.hover();
    const expanded = await groupBtn.getAttribute('aria-expanded');
    if (expanded !== 'true') {
      await groupBtn.click();
    }
  }
  await page.getByRole('button', { name: new RegExp(itemLabel, 'i') }).first().click();
  if (subItemLabel) {
    await page.getByRole('button', { name: new RegExp(subItemLabel, 'i') }).first().click();
  }
  await waitForPageSettled(page);
}

/**
 * Confirm an active Modal or SweetAlert2 dialog by accessible button pattern.
 */
async function confirmActiveDialog(page, buttonPattern = /ya|simpan|konfirmasi|ok|hapus|keluar|mengerti|lanjut/i) {
  const dialog = page.getByRole('dialog').last();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: buttonPattern }).last().click();
}

/**
 * Dismiss an open SweetAlert2 or modal dialog if present.
 */
async function dismissDialogIfVisible(page, buttonPattern = /ok|mengerti|tutup|batal|ya/i) {
  const dialog = page.getByRole('dialog').last();
  if (await dialog.isVisible().catch(() => false)) {
    const btn = dialog.getByRole('button', { name: buttonPattern }).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
  }
}

/**
 * Resilient input filler: tries getByLabel, then getByPlaceholder, then label-text container lookup
 * (handles legacy forms where <label> lacks htmlFor as well as COUI17 forms with htmlFor).
 */
async function fillField(scope, { label, placeholder }, value) {
  if (label) {
    const byLabel = scope.getByLabel(label);
    if ((await byLabel.count()) > 0 && (await byLabel.first().isVisible().catch(() => false))) {
      await byLabel.first().fill(String(value));
      return;
    }
  }
  if (placeholder) {
    const byPlaceholder = scope.getByPlaceholder(placeholder);
    if ((await byPlaceholder.count()) > 0 && (await byPlaceholder.first().isVisible().catch(() => false))) {
      await byPlaceholder.first().fill(String(value));
      return;
    }
  }
  if (label) {
    const container = scope
      .locator('div')
      .filter({ has: scope.locator('label', { hasText: label }) })
      .filter({ has: scope.locator('input, textarea') })
      .last();
    const field = container.locator('input, textarea').first();
    await expect(field).toBeVisible();
    await field.fill(String(value));
    return;
  }
  throw new Error(`fillField could not locate input for label=${label} placeholder=${placeholder}`);
}

/**
 * Resilient select helper: tries getByLabel, then label-text container lookup.
 */
async function selectField(scope, labelPattern, optionValue) {
  const byLabel = scope.getByLabel(labelPattern);
  if ((await byLabel.count()) > 0 && (await byLabel.first().isVisible().catch(() => false))) {
    await byLabel.first().selectOption(optionValue);
    return;
  }
  const container = scope
    .locator('div')
    .filter({ has: scope.locator('label', { hasText: labelPattern }) })
    .filter({ has: scope.locator('select') })
    .last();
  const sel = container.locator('select').first();
  await expect(sel).toBeVisible();
  await sel.selectOption(optionValue);
}

/**
 * Wait for a specific API response triggered by UI action.
 */
function waitForApiResponse(page, method, pathSubstring) {
  const expectedMethod = method.toUpperCase();
  return page.waitForResponse(
    (res) => res.request().method() === expectedMethod && res.url().includes(pathSubstring)
  );
}

/**
 * Verify no unexpected horizontal page overflow at current viewport.
 */
async function expectNoHorizontalOverflow(page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

module.exports = {
  attachErrorCollectors,
  waitForPageSettled,
  loginViaUi,
  loginWithSession,
  logoutViaUi,
  navigateToRoute,
  navigateViaTopNav,
  confirmActiveDialog,
  dismissDialogIfVisible,
  fillField,
  selectField,
  waitForApiResponse,
  expectNoHorizontalOverflow,
};
