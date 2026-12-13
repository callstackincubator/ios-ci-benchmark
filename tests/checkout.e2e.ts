import { beforeAll, test } from '@e2e-dev/mobile';
import { expect } from 'e2e';
import { writeFileSync } from 'node:fs';

beforeAll(async ({ device }) => {
  if (process.platform !== "linux") await device.installApp();
});

test('Ada checks out with pickup and cash', async ({ app, screen }) => {
  const start = Date.now();
  await app.open();
  await screen.getByLabel('Form').tap();
  await expect(screen.getByText('Checkout form')).toBeVisible();
  await screen.getByTestId('field-name').fill('Ada Lovelace');
  const email = screen.getByTestId('field-email');
  await email.fill('ada@example.com');
  // A tap on non-interactive text dismisses the keyboard in this ScrollView.
  await screen.getByText('Contact details').tap();
  for (const id of ['shipping-pickup', 'payment-cash', 'checkbox-agree', 'submit-order']) {
    const control = screen.getByTestId(id);
    await screen.scrollUntilVisible(control, { momentum: 'none' });
    await control.tap();
  }
  await screen.scrollUntilVisible(screen.getByText('Order summary'), { direction: 'up', momentum: 'none' });
  await expect(screen.getByText('Order summary')).toBeVisible();
  await expect(screen.getByText('Ada Lovelace chose pickup with cash payment.')).toBeVisible();
  writeFileSync('checkout-time.json', JSON.stringify({ start, end: Date.now() }));
});
