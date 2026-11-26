// Dev-server proxy: forwards /api/* to the backend.
// Target = BACKEND_URL, else http://localhost:BACKEND_PORT (env or ../.env), else :8000.
const fs = require('fs');
const path = require('path');

function fromDotEnv(key) {
  try {
    const text = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
    const m = text.match(new RegExp(`^\\s*${key}\\s*=\\s*([^#\\r\\n]*)`, 'm'));
    return m ? m[1].trim() : undefined;
  } catch {
    return undefined;
  }
}

const get = (key) => process.env[key] || fromDotEnv(key);
const target = get('BACKEND_URL') || `http://localhost:${get('BACKEND_PORT') || 8000}`;

module.exports = {
  '/api': { target, secure: false, changeOrigin: true },
};
