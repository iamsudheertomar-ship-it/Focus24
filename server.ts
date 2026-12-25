import {execFile} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ANDROID_ROOT = path.resolve(__dirname, 'android-project');
const DIST_ROOT = path.resolve(__dirname, 'dist');
const PORT = Number(process.env.PORT || 3000);

function collectFiles(dir: string, base: string, out: Array<{path: string; size: number}> = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, base, out);
    } else if (entry.isFile()) {
      const stat = fs.statSync(full);
      out.push({path: path.relative(base, full).replace(/\\/g, '/'), size: stat.size});
    }
  }
  return out;
}

function resolveSafeAndroidPath(relPath: string): string | null {
  if (!relPath || relPath.includes('\0') || relPath.includes('..')) return null;
  const resolved = path.resolve(ANDROID_ROOT, relPath);
  const rootPrefix = ANDROID_ROOT + path.sep;
  if (!resolved.startsWith(rootPrefix)) return null;
  return resolved;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/android-files', (_req, res) => {
    const files = collectFiles(ANDROID_ROOT, ANDROID_ROOT).sort((a, b) => a.path.localeCompare(b.path));
    res.json({files});
  });

  app.get('/api/android-file', (req, res) => {
    const requested = typeof req.query.path === 'string' ? req.query.path : '';
    const safePath = resolveSafeAndroidPath(requested);
    if (!safePath || !fs.existsSync(safePath) || !fs.statSync(safePath).isFile()) {
      res.status(404).json({error: 'File not found'});
      return;
    }
    const content = fs.readFileSync(safePath, 'utf8');
    res.json({path: requested, content});
  });

  app.get('/api/export-android-zip', (_req, res) => {
    if (!fs.existsSync(ANDROID_ROOT)) {
      res.status(404).json({error: 'Android project directory missing'});
      return;
    }
    const tmpZip = path.join(os.tmpdir(), `focus-guardian-android-${Date.now()}.zip`);
    const pyScript = [
      'import os, sys, zipfile',
      'src, dst = sys.argv[1], sys.argv[2]',
      'with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zf:',
      '    for root, _, files in os.walk(src):',
      '        for name in files:',
      '            full = os.path.join(root, name)',
      '            rel = os.path.relpath(full, src)',
      '            zf.write(full, os.path.join("FocusGuardian", rel))',
    ].join('\n');

    execFile('python3', ['-c', pyScript, ANDROID_ROOT, tmpZip], (err) => {
      if (err || !fs.existsSync(tmpZip)) {
        res.status(500).json({error: 'Could not generate archive'});
        return;
      }
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="FocusGuardian-Android-Project.zip"');
      const stream = fs.createReadStream(tmpZip);
      stream.on('close', () => {
        fs.unlink(tmpZip, () => {});
      });
      stream.on('error', () => {
        fs.unlink(tmpZip, () => {});
        if (!res.headersSent) res.status(500).end();
      });
      stream.pipe(res);
    });
  });

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(DIST_ROOT));
    app.use('/src/assets', express.static(path.join(DIST_ROOT, 'src/assets')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_ROOT, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true, hmr: false},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Focus Guardian listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
