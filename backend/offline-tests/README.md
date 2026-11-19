Handler-level tests used to check this release without a database server or npm registry. They call the route handlers directly
against the in-memory SQLite test database (NODE_ENV=test) with tiny stubs for express/bcryptjs/jsonwebtoken/mysql2/dotenv.
Run from the backend folder (paths inside the scripts point at /home/claude/w/HeritageX/backend/ - edit the R constant first):
  NODE_PATH=offline-tests/stubs/node_modules node offline-tests/ops-test.js
They are NOT a replacement for `npm test` and `node test-workflow.js` with the real dependencies.
