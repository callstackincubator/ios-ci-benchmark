import { beforeAll, test } from '@e2e-dev/mobile';
import { expect } from 'e2e';
import { appendFileSync } from 'node:fs';

beforeAll(async ({ device }) => {
  if (process.platform !== 'linux') await device.installApp();
});

const names = ['Ada', 'Ben', 'Cam', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jay'];
const count = process.env.BENCH_CASES === '10' ? 10 : 1;

for (let i = 0; i < count; i++) {
  const name = names[i]!;
  test(`Case ${i + 1} - ${name} checks out with pickup and cash`, async ({ app, screen }) => {
    const start = Date.now();
    // Keep the simulator and installation, reset only the app's in-memory form state.
    if (i === 0) await app.open();
    else await app.restart();
    await screen.getByLabel('Form').tap();
    await expect(screen.getByText('Checkout form')).toBeVisible();
    await screen.getByTestId('field-name').fill(name);
    const email = screen.getByTestId('field-email');
    await email.fill(`${name.toLowerCase()}@example.com`);
    // A tap on non-interactive text dismisses the keyboard in this ScrollView.
    await screen.getByText('Contact details').tap();
    for (const id of ['shipping-pickup', 'payment-cash', 'checkbox-agree', 'submit-order']) {
      const control = screen.getByTestId(id);
      await screen.scrollUntilVisible(control, { momentum: 'none' });
      await control.tap();
    }
    await screen.scrollUntilVisible(screen.getByText('Order summary'), {
      direction: 'up',
      momentum: 'none',
    });
    await expect(screen.getByText('Order summary')).toBeVisible();
    await expect(
      screen.getByText(new RegExp(name + ' chose pickup with cash payment[.]', 'i')),
    ).toBeVisible();
    appendFileSync('checkout-time.json', JSON.stringify({ index: i, start, end: Date.now() }) + '\n');
  });
}
