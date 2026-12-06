const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
run(process.execPath, [require.resolve('react-scripts/scripts/build.js')], {
  env: { ...process.env, BUILD_PATH: 'build-public', GENERATE_SOURCEMAP: 'false', REACT_APP_PUBLIC_READING_ONLY: 'true' },
});
fs.writeFileSync(path.join(root, 'build-public/release-info.json'), JSON.stringify({ mode: 'reading-only', accounts: false, backend: false }));
run(process.execPath, [path.join(__dirname, 'build-service-worker.cjs'), 'build-public']);
run(process.env.PYTHON || 'python', [path.join(__dirname, 'package-public.py')]);
