import { beforeAll, test } from '@e2e-dev/mobile';
import { expect } from 'e2e';
import { appendFileSync, readdirSync, writeFileSync } from 'node:fs';

beforeAll(async ({ device }) => {
  if (process.platform !== 'linux') await device.installApp();
  const barrier = process.env.BENCH_BARRIER;
  if (barrier) {
    writeFileSync(barrier + '/' + process.env.BENCH_SESSION, '');
    const deadline = Date.now() + 90000;
    while (readdirSync(barrier).length < Number(process.env.BENCH_WORKERS)) {
      if (Date.now() > deadline) throw Error('Timed out waiting for other shards');
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
});

const names = ['Ada', 'Ben', 'Cam', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jay'];
const verifyInputs = process.env.BENCH_VERIFY_INPUTS === 'true';
const count = Number(process.env.BENCH_CASES ?? 1);

for (let i = 0; i < count; i++) {
  const name = names[(i + Number(process.env.BENCH_OFFSET ?? 0)) % names.length]!;
  test(`Case ${i + 1} - ${name} checks out with pickup and cash`, async ({ app, screen }) => {
    const start = Date.now();
    const record = (stage: string) =>
      appendFileSync(
        'checkout-time.json',
        JSON.stringify({ index: i, start, end: Date.now(), stage }) + '\n',
      );
    record('started');
    // Keep the simulator and installation, reset only the app's in-memory form state.
    if (i === 0) await app.open();
    else await app.restart();
    await screen.getByLabel('Form').tap();
    await expect(screen.getByText('Checkout form')).toBeVisible();
    const fullName = screen.getByTestId('field-name');
    await fullName.fill(name);
    if (verifyInputs) {
      record('checking-name');
      await expect(fullName).toHaveValue(new RegExp('^' + name + '$', 'i'));
    }
    const email = screen.getByTestId('field-email');
    const address = `${name.toLowerCase()}@example.com`;
    await email.fill(address);
    if (verifyInputs) {
      record('checking-email');
      await expect(email).toHaveValue(address);
      record('fields-verified');
    }
    // A tap on non-interactive text dismisses the keyboard in this ScrollView.
    await screen.getByText('Contact details').tap();
    for (const id of ['shipping-pickup', 'payment-cash', 'checkbox-agree', 'submit-order']) {
      const control = screen.getByTestId(id);
      await screen.scrollUntilVisible(control, { momentum: 'none' });
      await control.tap();
      if (verifyInputs && id !== 'submit-order') {
        record('checking-' + id);
        if (id === 'checkbox-agree') await expect(control).toBeChecked();
        else await expect(control).toBeSelected();
        record(id + '-verified');
      }
    }
    await screen.scrollUntilVisible(screen.getByText('Order summary'), {
      direction: 'up',
      momentum: 'none',
    });
    await expect(screen.getByText('Order summary')).toBeVisible();
    record('summary-visible');
    const expected = screen.getByText(new RegExp(name + ' chose pickup with cash payment[.]', 'i'));
    try {
      await expect(expected).toBeVisible();
    } catch (failure) {
      // Only fixed categories from synthetic checkout data may leave this runner.
      const messages = await screen
        .getByText(/chose .* payment/i)
        .allTextContents()
        .catch(() => []);
      const summary = messages
        .map((text) => /([a-z ]*) chose (pickup|delivery) with (cash|card) payment/i.exec(text))
        .find(Boolean);
      if (summary) {
        const actual = summary[1]!.trim().toLowerCase();
        record(
          actual === name.toLowerCase()
            ? 'name-correct'
            : actual.length < name.length
              ? 'short-name'
              : actual.length > name.length
                ? 'long-name'
                : 'other-name',
        );
        record(summary[2]!.toLowerCase() === 'pickup' ? 'pickup' : 'delivery');
        record(summary[3]!.toLowerCase() === 'cash' ? 'cash' : 'card');
      } else record('summary-text-absent');
      try {
        await screen.scrollUntilVisible(expected, { direction: 'down', momentum: 'none', timeout: 8000 });
        await expect(expected).toBeVisible({ timeout: 2000 });
        record('visible-after-scroll');
      } catch {
        record('still-missing');
      }
      throw failure;
    }
    record('verified');
  });
}
