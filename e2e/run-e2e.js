const fs = require('fs');
const http = require('http');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright-core');

const backendRoot = path.resolve(__dirname, '../backend');
const frontendDist = path.resolve(__dirname, '../frontend/dist');
const screenshotsDir = path.resolve(__dirname, '../screenshots');

const { connectTestDB, closeTestDB } = require(path.join(backendRoot, 'tests/helpers/db'));
const bcrypt = require(path.join(backendRoot, 'node_modules/bcryptjs'));
const app = require(path.join(backendRoot, 'src/app'));
const User = require(path.join(backendRoot, 'src/models/User'));
const Event = require(path.join(backendRoot, 'src/models/Event'));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

const startStaticServer = (distDir, port) => {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(distDir, safePath === '/' ? 'index.html' : safePath);

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }

      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(port, 'localhost', () => resolve(server));
  });
};

const resolveBrowserPath = () => {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error('No local Chrome or Edge browser executable found for Playwright E2E.');
  }
  return found;
};

async function run() {
  fs.mkdirSync(screenshotsDir, { recursive: true });
  process.env.CLIENT_URL = 'http://localhost:5173';

  await connectTestDB();
  console.log('E2E: Isolated MongoMemoryReplSet started.');

  const adminPasswordHash = await bcrypt.hash('AdminPass123!', 10);
  await User.create({
    name: 'EventHub Admin',
    email: 'admin-e2e@eventhub.test',
    passwordHash: adminPasswordHash,
    role: 'admin',
  });

  await Event.create([
    {
      eventCode: 'CONF-2026',
      name: 'Incubyte Craft Summit',
      venue: 'JW Marriott Convention Hall, Pune',
      category: 'conference',
      dateTime: new Date(Date.now() + 7 * 86400000),
      ticketPrice: 49900,
      seatsAvailable: 100,
    },
    {
      eventCode: 'MUS-2026',
      name: 'Indie Horizon Live Concert',
      venue: 'Manpho Convention Center, Bengaluru',
      category: 'concert',
      dateTime: new Date(Date.now() + 12 * 86400000),
      ticketPrice: 79900,
      seatsAvailable: 45,
    },
    {
      eventCode: 'EXPO-2026',
      name: 'Cloud Architecture Forum',
      venue: 'HICC Novotel, Hyderabad',
      category: 'workshop',
      dateTime: new Date(Date.now() + 15 * 86400000),
      ticketPrice: 99900,
      seatsAvailable: 0,
    },
  ]);

  const apiServer = await new Promise((resolve) => {
    const server = app.listen(5000, 'localhost', () => resolve(server));
  });
  const webServer = await startStaticServer(frontendDist, 5173);
  console.log('E2E: Backend (5000) and Frontend dist (5173) listening.');

  const browser = await chromium.launch({
    executablePath: resolveBrowserPath(),
    headless: true,
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    // 1. Landing Page
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: /discover & book live events/i }).waitFor();
    await page.screenshot({ path: path.join(screenshotsDir, '01-landing.png'), fullPage: true });

    // 2. Register new user
    await page.getByRole('link', { name: /get started free/i }).click();
    await page.getByLabel(/full name/i).fill('Priya Nair');
    await page.getByLabel(/email address/i).fill('priya.e2e@example.com');
    await page.getByLabel(/password/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    await page.getByRole('heading', { name: /upcoming events/i }).waitFor();
    await page.getByText('Incubyte Craft Summit').waitFor();
    await page.screenshot({
      path: path.join(screenshotsDir, '02-events-discovery.png'),
      fullPage: true,
    });

    // 3. Search & filter
    await page.getByLabel(/event name/i).fill('Craft');
    await page.getByLabel(/min price/i).fill('200');
    await page.getByLabel(/max price/i).fill('600');
    await page.getByRole('button', { name: /apply filters/i }).click();
    await page.getByText('Incubyte Craft Summit').waitFor();
    const concertCount = await page.getByText('Indie Horizon Live Concert').count();
    assert.strictEqual(concertCount, 0, 'Filtered results should hide non-matching concert');
    await page.getByRole('button', { name: /reset/i }).click();
    await page.getByText('Indie Horizon Live Concert').waitFor();

    // 4. Book 3 tickets on Incubyte Craft Summit
    const summitCard = page.locator('article', { hasText: 'Incubyte Craft Summit' });
    await summitCard.getByRole('button', { name: /book tickets/i }).click();
    await page.getByLabel(/number of tickets/i).fill('3');
    await page.getByText('₹1,497.00').waitFor();
    await page.screenshot({ path: path.join(screenshotsDir, '03-booking-modal.png') });
    await page.getByRole('button', { name: /confirm booking/i }).click();
    await page.getByText(/your seats are reserved/i).waitFor();

    // 5. View My Bookings & Cancel
    await page.getByRole('link', { name: /view my bookings/i }).click();
    await page.getByRole('heading', { name: /my bookings/i }).waitFor();
    await page.getByText('₹1,497.00').waitFor();
    await page.screenshot({
      path: path.join(screenshotsDir, '04-my-bookings.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: /cancel booking/i }).click();
    await page.getByRole('button', { name: /confirm cancellation/i }).click();
    await page.getByText('cancelled', { exact: false }).first().waitFor();

    // 6. Logout & Login as Admin -> Add 20 seats (100 -> 120)
    await page.getByRole('button', { name: /logout/i }).click();
    await page.getByLabel(/email address/i).fill('admin-e2e@eventhub.test');
    await page.getByLabel(/password/i).fill('AdminPass123!');
    await page.getByRole('button', { name: /sign in/i }).click();

    await page.getByRole('heading', { name: /admin dashboard/i }).waitFor();
    await page.getByText('Incubyte Craft Summit').waitFor();
    await page.screenshot({
      path: path.join(screenshotsDir, '05-admin-dashboard.png'),
      fullPage: true,
    });

    const summitRow = page.locator('tr', { hasText: 'Incubyte Craft Summit' });
    await summitRow.getByRole('button', { name: /add seats/i }).click();
    await page.getByLabel(/seats to add/i).fill('20');
    await page.getByRole('button', { name: /confirm add seats/i }).click();
    await summitRow.getByText('120').waitFor();

    console.log('E2E: Full browser booking, cancellation, and admin lifecycle PASSED!');
  } finally {
    await browser.close();
    await new Promise((resolve) => webServer.close(resolve));
    await new Promise((resolve) => apiServer.close(resolve));
    await closeTestDB();
  }
}

run().catch((err) => {
  console.error('E2E failed:', err);
  process.exit(1);
});
