const path = require('path');
const { execFileSync } = require('child_process');

// Removes everything the tests created (users "e2e-…", types "E2E …", their files).
module.exports = async () => {
  try {
    execFileSync(process.execPath, ['scripts/cleanup-e2e.js'], {
      cwd: path.join(__dirname, '../../backend'),
      stdio: 'inherit',
    });
  } catch (err) {
    console.warn('E2E cleanup did not finish. Run "npm run e2e:cleanup" in the backend folder.', err.message);
  }
};