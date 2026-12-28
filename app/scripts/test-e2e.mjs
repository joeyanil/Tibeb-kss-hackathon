// Runs the end-to-end API test against a fresh, temporary local server. Used by `npm test`.
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { root, preflight, migrate, startServer, waitUp, stopServer } from './wr.mjs';

preflight();
const PORT = 8799, BASE = `http://127.0.0.1:${PORT}`, STATE = join(root, '.wrangler', 'test-state');
const OWNER = { email: 'owner@kilinto.test', password: 'owner-test-password' };

rmSync(STATE, { recursive: true, force: true });
migrate(STATE);
const srv = startServer({ port: PORT, state: STATE, vars: { AI_STUB: '1', OWNER_EMAIL: OWNER.email, OWNER_PASSWORD: OWNER.password } });
await waitUp(BASE, srv);
const t = spawn(process.execPath, ['test/run.mjs'], { cwd: root, stdio: 'inherit', env: { ...process.env, BASE, OWNER_EMAIL: OWNER.email, OWNER_PASSWORD: OWNER.password } });
t.on('exit', async code => {
  await stopServer(srv.proc);
  if (code === 0) {                                  // a second, fresh server with the test mail switch: many requests at once must not pass a limit
    rmSync(STATE, { recursive: true, force: true }); migrate(STATE);
    const srv2 = startServer({ port: PORT, state: STATE, vars: { AI_STUB: '1', MAIL_STUB: '1' } });
    await waitUp(BASE, srv2);
    code = await new Promise(res => spawn(process.execPath, ['test/race.mjs'], { cwd: root, stdio: 'inherit', env: { ...process.env, BASE } }).on('exit', res));
    await stopServer(srv2.proc);
  }
  rmSync(STATE, { recursive: true, force: true }); process.exit(code ?? 1);
});
