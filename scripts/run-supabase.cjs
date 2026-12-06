const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const action = process.argv[2];
if (!['start', 'build'].includes(action)) throw new Error('Use start ou build.');
const config = require('dotenv').parse(fs.readFileSync(path.join(root, '.env.supabase.local')));
if (!config.REACT_APP_SUPABASE_URL?.startsWith('https://') || !config.REACT_APP_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) {
  throw new Error('Configure somente a URL HTTPS e a chave publicável em .env.supabase.local.');
}
const env = {
  ...process.env,
  REACT_APP_SUPABASE_URL: config.REACT_APP_SUPABASE_URL,
  REACT_APP_SUPABASE_PUBLISHABLE_KEY: config.REACT_APP_SUPABASE_PUBLISHABLE_KEY,
  REACT_APP_BACKEND: 'supabase', REACT_APP_PUBLIC_READING_ONLY: 'false',
  ...(action === 'build' ? { BUILD_PATH: 'build-public', GENERATE_SOURCEMAP: 'false' } : {}),
};
function run(file, args, options = {}) {
  const result = spawnSync(file, args, { cwd: root, env, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
run(process.execPath, [require.resolve(`react-scripts/scripts/${action}.js`)]);
if (action === 'build') {
  fs.writeFileSync(path.join(root, 'build-public/release-info.json'), JSON.stringify({ mode: 'supabase', accounts: true, backend: 'supabase' }));
  const headersPath = path.join(root, 'build-public/_headers');
  const origin = new URL(config.REACT_APP_SUPABASE_URL).origin;
  fs.writeFileSync(headersPath, fs.readFileSync(headersPath, 'utf8').replace("connect-src 'self';", `connect-src 'self' ${origin};`));
  run(process.execPath, [path.join(__dirname, 'build-service-worker.cjs'), 'build-public']);
  run(process.env.PYTHON || 'python', [path.join(__dirname, 'package-public.py')]);
}
