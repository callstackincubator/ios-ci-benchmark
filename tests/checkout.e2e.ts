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
  await email.press('Enter');
  await screen.getByTestId('shipping-pickup').tap();
  await screen.getByTestId('payment-cash').tap();
  await screen.getByTestId('checkbox-agree').tap();
  await screen.getByTestId('submit-order').tap();
  await expect(screen.getByText('Order summary')).toBeVisible();
  await expect(screen.getByText('Ada Lovelace chose pickup with cash payment.')).toBeVisible();
  writeFileSync('checkout-time.json', JSON.stringify({ start, end: Date.now() }));
});
