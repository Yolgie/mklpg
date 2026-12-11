import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { keyboardFixtures } from './keyboard-fixtures.mjs';

const appFile = new URL('../index.html', import.meta.url);
const appURL = 'http://localhost/mklpg/';
const filteredSymbols = new Set(['`', '~', '\\', '|']);

async function openGenerator(page) {
  await page.route(appURL, route => route.fulfill({
    path: fileURLToPath(appFile),
    contentType: 'text/html; charset=utf-8',
  }));
  await page.goto(appURL);
}

async function expectBatch(page, chars, length) {
  const pills = page.locator('#charsetChars .char-pill');
  await expect(pills).toHaveCount(chars.length);
  expect((await pills.allTextContents()).sort().join('')).toBe(chars);
  await expect(page.locator('#charsetCount')).toHaveText(`(${chars.length} chars)`);
  await expect(page.locator('.entropy-value')).toHaveText(`~${(length * Math.log2(chars.length)).toFixed(1)} bits`);

  const passwords = page.locator('#pwList .pw-text');
  await expect(passwords).toHaveCount(20);
  for (const password of await passwords.allTextContents()) {
    expect(password).toHaveLength(length);
    expect([...password].every(char => chars.includes(char))).toBe(true);
  }
}

const [dvorak] = keyboardFixtures;
const shellSafeDvorak = [...dvorak.chars].filter(char => !filteredSymbols.has(char)).join('');
const afnor = keyboardFixtures.find(({ id }) => id === 'azerty_afnor');

const groupPatterns = {
  Lowercase: /[a-z]/,
  Uppercase: /[A-Z]/,
  Digits: /[0-9]/,
  Symbols: /[^a-zA-Z0-9]/,
};

async function disableAllGroups(page) {
  for (const name of Object.keys(groupPatterns)) {
    await page.getByRole('button', { name, exact: true }).click();
  }
}

test('starts with the documented default settings and lists every supported variant', async ({ page }) => {
  await openGenerator(page);
  const layouts = page.getByRole('combobox', { name: 'Secondary keyboard layout' });
  await expect(layouts).toHaveValue('dvorak');
  await expect(layouts.locator('option')).toHaveText(keyboardFixtures.map(({ label }) => label));
  await expect(page.getByRole('spinbutton', { name: 'Password length' })).toHaveValue('20');
  const shellSafe = page.getByRole('button', { name: 'Shell-safe' });
  await expect(shellSafe).toHaveAttribute('aria-pressed', 'false');
  await expect(shellSafe).toHaveAccessibleDescription("[`~\\\\|]");
  const buttons = page.getByRole('group', { name: 'Password character groups' }).getByRole('button');
  await expect(buttons).toHaveCount(4);
  await expect.poll(() => buttons.evaluateAll(elements =>
    new Set(elements.map(button => getComputedStyle(button).color)).size)).toBe(4);
  for (const button of await buttons.all()) {
    await expect(button).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(page.locator('.controls > :first-child')).toHaveAccessibleName(/Regenerate/);
  const controlHeights = await page.locator('#regenBtn, .length-control, .toggle-btn').evaluateAll(elements =>
    elements.map(element => element.getBoundingClientRect().height));
  expect(new Set(controlHeights).size).toBe(1);
  const unitLabel = page.locator('.length-control label[for="lenInput"]');
  await expect(unitLabel).toHaveText('chars');
  const unitBounds = await unitLabel.boundingBox();
  const inputBounds = await page.getByRole('spinbutton', { name: 'Password length' }).boundingBox();
  expect(unitBounds.y).toBeGreaterThanOrEqual(inputBounds.y + inputBounds.height);
  await expect(page.getByRole('button', { name: 'Regenerate' })).toBeEnabled();
  await expectBatch(page, dvorak.chars, 20);
});

test('turning all groups off clears the batch and disables regeneration', async ({ page }) => {
  await openGenerator(page);
  await disableAllGroups(page);
  const buttons = page.getByRole('group', { name: 'Password character groups' }).getByRole('button');
  await expect.poll(() => buttons.evaluateAll(elements =>
    new Set(elements.map(button => getComputedStyle(button).color)).size)).toBe(1);
  await expect(page.getByRole('button', { name: 'Regenerate' })).toBeDisabled();
  await expect(page.locator('.empty-state')).toHaveText(/Enable at least one/);
  await expect(page.locator('#charsetCount')).toHaveText('(0 chars)');
  await expect(page.locator('#entropyBadge')).toBeEmpty();
  await expect(page.locator('.pw-item')).toHaveCount(0);
});

test('each character group limits the displayed charset and regenerated batch', async ({ page }) => {
  await openGenerator(page);
  await disableAllGroups(page);
  const regenerate = page.getByRole('button', { name: 'Regenerate' });
  for (const [name, pattern] of Object.entries(groupPatterns)) {
    const button = page.getByRole('button', { name, exact: true });
    const chars = [...dvorak.chars].filter(char => pattern.test(char)).join('');
    await button.press('Space');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toHaveAccessibleDescription(`${chars.length} chars`);
    await expectBatch(page, chars, 20);
    await regenerate.click();
    await expectBatch(page, chars, 20);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(button).toHaveAccessibleDescription(`${chars.length} chars`);
    await expect(page.locator('.pw-item')).toHaveCount(0);
  }
});

test('layout changes preserve group selection and shell-safe filters enabled symbols', async ({ page }) => {
  await openGenerator(page);
  await disableAllGroups(page);
  const layouts = page.getByRole('combobox', { name: 'Secondary keyboard layout' });
  const digits = page.getByRole('button', { name: 'Digits' });
  const symbols = page.getByRole('button', { name: 'Symbols' });
  const shellSafe = page.getByRole('button', { name: 'Shell-safe' });
  await digits.click();
  await expect(shellSafe).toBeDisabled();
  await expect(shellSafe).toHaveAccessibleDescription('No effect');
  for (const [layout, symbolCount] of [['azerty', '2 chars'], [afnor.id, '1 char']]) {
    await layouts.selectOption(layout);
    await expect(digits).toBeDisabled();
    await expect(digits).toHaveAttribute('aria-pressed', 'false');
    await expect(digits).toHaveAccessibleDescription('0 chars');
    await expect(symbols).toHaveAccessibleDescription(symbolCount);
    await expect(page.locator('.empty-state')).toHaveText(/No shared characters/);
    await expect(page.locator('.pw-item')).toHaveCount(0);
  }

  await symbols.click();
  await layouts.selectOption('dvorak');
  await expect(digits).toBeEnabled();
  await expect(digits).toHaveAttribute('aria-pressed', 'true');
  await expect(digits).toHaveAccessibleDescription('10 chars');
  await expect(symbols).toHaveAccessibleDescription('14 chars');
  const chars = [...dvorak.chars].filter(char => /[^a-z]/i.test(char)).join('');
  await expectBatch(page, chars, 20);
  await shellSafe.press('Space');
  await expect(shellSafe).toHaveAttribute('aria-pressed', 'true');
  await expect(shellSafe).toHaveAccessibleDescription("[^`~\\\\|]");
  await expect(symbols).toHaveAccessibleDescription('10 chars');
  await expectBatch(page, [...shellSafeDvorak].filter(char => /[^a-z]/i.test(char)).join(''), 20);
  await shellSafe.press('Space');
  await expectBatch(page, chars, 20);
});

for (const { id, variant, label, chars } of keyboardFixtures) {
  test(`${label} matches ${variant} and generates passwords from the displayed overlap`, async ({ page }) => {
    await openGenerator(page);
    const filter = page.getByRole('button', { name: 'Shell-safe' });
    const layouts = page.getByRole('combobox', { name: 'Secondary keyboard layout' });
    const input = page.getByRole('spinbutton', { name: 'Password length' });
    await layouts.selectOption(id);
    await expectBatch(page, chars, 20);

    const filtered = [...chars].filter(char => !filteredSymbols.has(char)).join('');
    if (filtered === chars) {
      await expect(filter).toBeDisabled();
      await expect(filter).toHaveAccessibleDescription('No effect');
      await expect(filter).toHaveAttribute('title', /No shell-unsafe characters/);
    } else {
      await expect(filter).toBeEnabled();
      await filter.click();
    }

    for (const length of [4, 128]) {
      await input.fill(String(length));
      await input.press('Enter');
      await expectBatch(page, filtered, length);
    }
  });
}

test('length responds to buttons, keyboard, wheel, and direct entry with bounds', async ({ page }) => {
  await openGenerator(page);
  const input = page.getByRole('spinbutton', { name: 'Password length' });
  const increase = page.getByRole('button', { name: 'Increase length' });
  const decrease = page.getByRole('button', { name: 'Decrease length' });

  await increase.click();
  await expect(input).toHaveValue('21');
  await decrease.click();
  await expect(input).toHaveValue('20');
  await input.press('ArrowDown');
  await expect(input).toHaveValue('19');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('20');
  await input.dispatchEvent('wheel', { deltaY: -120, cancelable: true });
  await expect(input).toHaveValue('21');
  await input.dispatchEvent('wheel', { deltaY: 120, cancelable: true });
  await expect(input).toHaveValue('20');

  await input.fill('17');
  await expectBatch(page, dvorak.chars, 17);
  await input.fill('');
  await expect(input).toHaveValue('4');
  await decrease.click();
  await expect(input).toHaveValue('4');
  await input.fill('500');
  await input.press('Enter');
  await increase.click();
  await expect(input).toHaveValue('128');
  await expectBatch(page, dvorak.chars, 128);
});

test('entropy display changes at the documented thresholds and caps the bar', async ({ page }) => {
  await openGenerator(page);
  await page.getByRole('button', { name: 'Shell-safe' }).click();
  const input = page.getByRole('spinbutton', { name: 'Password length' });
  const bar = page.locator('.entropy-bar-fill');
  for (const [length, color, width] of [
    [13, /var\(--red\)/, /width:\s*47%/],
    [14, /var\(--accent\)/, /width:\s*50%/],
    [17, /var\(--accent\)/, /width:\s*61%/],
    [18, /var\(--green\)/, /width:\s*64%/],
    [28, /var\(--green\)/, /width:\s*100%/],
  ]) {
    await input.fill(String(length));
    await input.press('Enter');
    await expect(bar).toHaveAttribute('style', color);
    await expect(bar).toHaveAttribute('style', width);
  }
});

test('regenerate draws fresh randomness and renders punctuation as text', async ({ page }) => {
  await openGenerator(page);
  await page.getByRole('combobox', { name: 'Secondary keyboard layout' }).selectOption('colemak');
  const charset = await page.locator('#charsetChars .char-pill').allTextContents();
  const indices = ['<', '>', '&'].map(char => charset.indexOf(char));
  expect(indices.every(index => index >= 0)).toBe(true);
  await page.evaluate(indices => {
    window.randomOffset = 0;
    crypto.getRandomValues = values => {
      for (let index = 0; index < values.length; index++) {
        values[index] = indices[(index + window.randomOffset) % indices.length];
      }
      return values;
    };
  }, indices);

  const regenerate = page.getByRole('button', { name: 'Regenerate' });
  const firstPassword = page.locator('#pwList .pw-text').first();
  await regenerate.click();
  await expect(firstPassword).toHaveText(/^<>&/);
  await expect(firstPassword.locator('span')).toHaveCount(20);
  await page.evaluate(() => { window.randomOffset = 1; });
  await regenerate.click();
  await expect(firstPassword).toHaveText(/^>&</);
});

test('only matches characters at the same physical key and shift level', async ({ page }) => {
  await openGenerator(page);
  const overlap = await page.evaluate(() => computeCharset({
    A: ['A', 'a'],
    D1: ['!', '1'],
    M: ['m', '?'],
    Q: ['A', 'Q'],
  }));
  expect(overlap).toEqual(['m', 'Q']);
});

test('rejection sampling skips the biased tail and refills its buffer', async ({ page }) => {
  await openGenerator(page);
  const result = await page.evaluate(() => {
    let draws = 0;
    crypto.getRandomValues = values => {
      // With three characters, reject 255. The first buffer forces a refill.
      values.fill(255);
      if (++draws > 1) values.set([254, 0, 1, 2]);
      return values;
    };
    const password = generatePassword(['a', 'b', 'c'], 4);
    return { password, draws };
  });
  expect(result).toEqual({ password: 'cabc', draws: 2 });
});

test('copy writes the exact selected password through the Clipboard API', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: appURL });
  }
  await openGenerator(page);
  await page.evaluate(() => {
    document.execCommand = () => { throw new Error('Legacy copy should be unused'); };
  });
  const password = await page.locator('#pwList .pw-text').nth(2).textContent();
  const button = page.getByRole('button', { name: 'Copy password 3', exact: true });
  await button.click();
  await expect(button).toHaveText('✓ Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(password);
  await expect(button).toHaveText('Copy');
});

for (const outcome of ['copied', 'denied', 'unsupported']) {
  test(`clipboard fallback reports ${outcome} and removes its temporary field`, async ({ page }) => {
    await openGenerator(page);
    const password = await page.locator('#pwList .pw-text').first().textContent();
    await page.evaluate(outcome => {
      Object.defineProperty(navigator.clipboard, 'writeText', {
        value: () => Promise.reject(new Error('Clipboard permission denied')),
      });
      document.execCommand = command => {
        window.copyAttempt = { command, value: document.activeElement?.value };
        if (outcome === 'unsupported') throw new Error('Legacy copy unavailable');
        return outcome === 'copied';
      };
    }, outcome);

    const button = page.getByRole('button', { name: 'Copy password 1', exact: true });
    await button.click();
    await expect(button).toHaveText(outcome === 'copied' ? '✓ Copied' : '✗ Failed');
    await expect(page.locator('textarea')).toHaveCount(0);
    expect(await page.evaluate(() => window.copyAttempt)).toEqual({ command: 'copy', value: password });
  });
}

test('the shipped page loads both embedded fonts and makes no follow-up network requests', async ({ page }) => {
  const requests = [];
  const errors = [];
  page.on('request', request => requests.push(request.url()));
  page.on('pageerror', error => errors.push(error.message));
  // Block every other request even if a future regression adds an external URL.
  await page.route('**/*', route => route.abort());
  await openGenerator(page);
  const colemak = keyboardFixtures.find(({ id }) => id === 'colemak');
  await page.getByRole('combobox', { name: 'Secondary keyboard layout' }).selectOption(colemak.id);
  await page.getByRole('button', { name: 'Regenerate' }).click();
  await expectBatch(page, colemak.chars, 20);
  const loadedFonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter(font => font.status === 'loaded')
      .map(font => font.family.replace(/^['"]|['"]$/g, ''));
  });
  expect(loadedFonts).toEqual(expect.arrayContaining(['JetBrains Mono', 'Syne']));
  expect(requests).toEqual([appURL]);
  expect(errors).toEqual([]);
});

test('opens directly from disk while offline and fits a narrow viewport', async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await context.setOffline(true);
  await page.goto(appFile.href);
  await page.getByRole('combobox', { name: 'Secondary keyboard layout' }).selectOption(afnor.id);
  const input = page.getByRole('spinbutton', { name: 'Password length' });
  await input.fill('128');
  await input.press('Enter');
  await expectBatch(page, afnor.chars, 128);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
