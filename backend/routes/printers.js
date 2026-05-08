const express = require('express');
const { execSync } = require('child_process');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

const router = express.Router();

const listPrinters = () => {
  if (process.platform === 'win32') {
    const raw = execSync(
      'powershell -NoProfile -NonInteractive -Command "Get-Printer | Select-Object -ExpandProperty Name"',
      { encoding: 'utf8', timeout: 8000 }
    );
    return raw.split('\n').map(p => p.trim()).filter(Boolean);
  }
  // Linux / macOS fallback
  const raw = execSync('lpstat -p 2>/dev/null || true', { encoding: 'utf8', timeout: 8000 });
  return raw
    .split('\n')
    .filter(l => l.startsWith('printer '))
    .map(l => l.split(' ')[1])
    .filter(Boolean);
};

// GET /api/printers — list installed system printers
router.get('/', authenticateToken, authorizeRole('admin', 'staff'), (req, res) => {
  try {
    const printers = listPrinters();
    res.json({ success: true, printers });
  } catch (error) {
    // Return empty list instead of 500 so the UI degrades gracefully
    res.json({ success: false, printers: [], error: 'Could not query system printers' });
  }
});

module.exports = router;
