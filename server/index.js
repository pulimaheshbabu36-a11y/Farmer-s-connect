import { ensureReady, isPostgresMode } from './db.js';
import { createPublicApp } from './public-app.js';
import { createAdminApp } from './admin-app.js';
import { ADMIN_CREDENTIALS } from './admin-config.js';

const PUBLIC_PORT = Number(process.env.PORT || 3000);
const ADMIN_PORT = Number(process.env.ADMIN_PORT || 4000);

await ensureReady();

const publicApp = createPublicApp();
const adminApp = createAdminApp();

publicApp.listen(PUBLIC_PORT, () => {
  console.log(`🌾 Farmer's Connect Public Website running at http://localhost:${PUBLIC_PORT}`);
  console.log(`   Database mode: ${isPostgresMode() ? 'Neon PostgreSQL' : 'Local SQLite'}`);
});

adminApp.listen(ADMIN_PORT, () => {
  console.log(`🛡️  Private Admin Control Portal (separate access) running at http://localhost:${ADMIN_PORT}`);
  console.log(`   Admin User: ${ADMIN_CREDENTIALS.username}`);
});
