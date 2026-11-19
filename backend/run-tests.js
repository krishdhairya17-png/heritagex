/**
 * run-tests.js
 * Starts the server, waits for it to be ready, runs the test suite, then shuts down.
 * Used by: npm test
 */

require('dotenv').config();

const { spawn, execSync } = require('child_process');
const http = require('http');

// Keep the integration suite separate from a developer's running API server.
const PORT = process.env.TEST_PORT || 3100;
const SERVER_STARTUP_TIMEOUT = 10000; // 10 seconds max wait
const POLL_INTERVAL = 200;

function waitForServer(timeout) {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    function poll() {
      http.get(`http://127.0.0.1:${PORT}/`, (res) => {
        resolve(); // server is up
      }).on('error', () => {
        if (Date.now() - start > timeout) {
          reject(new Error(`Server did not start within ${timeout / 1000}s`));
        } else {
          setTimeout(poll, POLL_INTERVAL);
        }
      });
    }

    poll();
  });
}

async function main() {
  // Start server as a child process
  const server = spawn('node', ['server.js'], {
    stdio: 'inherit',
    detached: false,
    env: { ...process.env, NODE_ENV: 'test', PORT }
  });

  server.on('error', (err) => {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  });

  let exitCode = 0;

  try {
    // Wait until server is actually responding
    await waitForServer(SERVER_STARTUP_TIMEOUT);

    // Run the test suite
    execSync('node test-api.js', {
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'test', PORT }
    });
  } catch (err) {
    if (err.status !== undefined) {
      // execSync throws if the child exits non-zero
      exitCode = err.status;
    } else {
      console.error('❌', err.message);
      exitCode = 1;
    }
  } finally {
    server.kill();
  }

  process.exit(exitCode);
}

main();
