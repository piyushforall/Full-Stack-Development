const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 3456;
const DEFAULT_REPO = path.resolve(__dirname, '..');
const INDEX_FILE = path.join(__dirname, 'index.html');
const SHOULD_OPEN = process.argv.includes('--open');

function runGit(args, cwd, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      args,
      {
        cwd,
        env: { ...process.env, ...extraEnv },
        windowsHide: true,
        maxBuffer: 5 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        if (error) {
          error.stdout = stdout ? stdout.toString() : '';
          error.stderr = stderr ? stderr.toString() : '';
          reject(error);
          return;
        }
        resolve({
          stdout: stdout ? stdout.toString() : '',
          stderr: stderr ? stderr.toString() : '',
        });
      }
    );
  });
}

async function tryGit(args, cwd, extraEnv = {}) {
  try {
    const res = await runGit(args, cwd, extraEnv);
    return { ok: true, ...res };
  } catch (err) {
    return {
      ok: false,
      stdout: err.stdout || '',
      stderr: err.stderr || err.message || 'Unknown git error',
      code: err.code,
    };
  }
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const allowed = new Set([
    `http://127.0.0.1:${PORT}`,
    `http://localhost:${PORT}`,
  ]);
  return allowed.has(origin);
}

function readJsonBody(req, limitBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;

    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('Request body too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON body.'));
      }
    });

    req.on('error', reject);
  });
}

async function resolveRepoRoot(requestedPath) {
  const candidate = path.resolve((requestedPath || DEFAULT_REPO).trim());
  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isDirectory()) {
    throw new Error(`Directory does not exist: ${candidate}`);
  }
  const top = await tryGit(['rev-parse', '--show-toplevel'], candidate);
  if (!top.ok) {
    throw new Error(`Not a Git repository: ${candidate}`);
  }
  return path.resolve(top.stdout.trim());
}

function isValidDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function normalizeTime(timeStr) {
  const raw = (timeStr || '14:30:00').trim();
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(raw)) return null;
  const full = raw.length === 5 ? `${raw}:00` : raw;
  const [hh, mm, ss] = full.split(':').map(Number);
  if (hh > 23 || mm > 59 || ss > 59) return null;
  return full;
}

function isValidOffset(offsetStr) {
  if (!/^[+-]\d{2}:\d{2}$/.test(offsetStr)) return false;
  const hh = Number(offsetStr.slice(1, 3));
  const mm = Number(offsetStr.slice(4, 6));
  return hh <= 14 && mm <= 59;
}

function isValidBranch(branchStr) {
  if (!branchStr || branchStr.startsWith('-') || branchStr.includes('..')) return false;
  if (branchStr.endsWith('/') || branchStr.endsWith('.lock')) return false;
  return /^[A-Za-z0-9._/-]+$/.test(branchStr);
}

async function getRepoStatus(repoPathInput) {
  const repoRoot = await resolveRepoRoot(repoPathInput);

  const symBranch = await tryGit(['symbolic-ref', '--short', 'HEAD'], repoRoot);
  const curBranch = symBranch.ok
    ? symBranch.stdout.trim()
    : (await tryGit(['branch', '--show-current'], repoRoot)).stdout.trim();

  const branchesRes = await tryGit(
    ['for-each-ref', '--format=%(refname:short)', 'refs/heads/'],
    repoRoot
  );
  const branches = branchesRes.ok
    ? branchesRes.stdout
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  if (curBranch && !branches.includes(curBranch)) {
    branches.unshift(curBranch);
  }

  const statusRes = await tryGit(['status', '--short'], repoRoot);
  const statusLines = statusRes.ok
    ? statusRes.stdout
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
    : [];

  const logRes = await tryGit(['log', '-1', '--format=fuller'], repoRoot);
  const userNameRes = await tryGit(['config', 'user.name'], repoRoot);
  const userEmailRes = await tryGit(['config', 'user.email'], repoRoot);
  const remoteRes = await tryGit(['remote', 'get-url', 'origin'], repoRoot);

  return {
    repoRoot,
    currentBranch: curBranch || '',
    branches,
    statusLines,
    lastCommit: logRes.ok ? logRes.stdout.trim() : '',
    userName: userNameRes.ok ? userNameRes.stdout.trim() : '',
    userEmail: userEmailRes.ok ? userEmailRes.stdout.trim() : '',
    remoteUrl: remoteRes.ok ? remoteRes.stdout.trim() : '',
    hasEnvChange: statusLines.some((line) => /(^|[\\/ ])\.env($|[.\s])/i.test(line)),
  };
}

async function handleCommit(body) {
  const repoRoot = await resolveRepoRoot(body.repoPath);
  const date = String(body.date || '').trim();
  const time = normalizeTime(body.time);
  const offset = String(body.offset || '+05:30').trim();
  const branch = String(body.branch || '').trim();
  const message = String(body.message || '').trim();
  const stageAll = Boolean(body.stageAll);
  const push = Boolean(body.push);

  if (!isValidDate(date)) {
    return { status: 400, payload: { ok: false, error: 'Please enter a valid date (YYYY-MM-DD).' } };
  }
  if (!time) {
    return { status: 400, payload: { ok: false, error: 'Please enter a valid time (HH:MM or HH:MM:SS).' } };
  }
  if (!isValidOffset(offset)) {
    return { status: 400, payload: { ok: false, error: 'Timezone offset must look like +05:30 or -04:00.' } };
  }
  if (!isValidBranch(branch)) {
    return { status: 400, payload: { ok: false, error: 'Please enter a valid Git branch name.' } };
  }
  if (!message) {
    return { status: 400, payload: { ok: false, error: 'Commit message cannot be empty.' } };
  }
  if (message.length > 2000) {
    return { status: 400, payload: { ok: false, error: 'Commit message is too long (max 2000 chars).' } };
  }

  const symBranch = await tryGit(['symbolic-ref', '--short', 'HEAD'], repoRoot);
  const currentBranch = symBranch.ok ? symBranch.stdout.trim() : '';
  if (currentBranch && currentBranch !== branch) {
    return {
      status: 400,
      payload: {
        ok: false,
        error: `Repo is currently on branch "${currentBranch}", not "${branch}". Switch branches first or update the Branch field.`,
      },
    };
  }

  if (stageAll) {
    const addRes = await tryGit(['add', '.'], repoRoot);
    if (!addRes.ok) {
      return {
        status: 500,
        payload: {
          ok: false,
          error: 'git add . failed.',
          details: (addRes.stderr || addRes.stdout).trim(),
        },
      };
    }
  }

  const stagedCheck = await tryGit(['diff', '--cached', '--quiet'], repoRoot);
  if (stagedCheck.ok) {
    return {
      status: 400,
      payload: {
        ok: false,
        error: 'No staged changes to commit. Save changes and enable "Stage all changes" or stage files manually first.',
      },
    };
  }

  const timestamp = `${date}T${time}${offset}`;
  const commitRes = await tryGit(
    ['commit', '-m', message],
    repoRoot,
    {
      GIT_AUTHOR_DATE: timestamp,
      GIT_COMMITTER_DATE: timestamp,
    }
  );

  if (!commitRes.ok) {
    return {
      status: 500,
      payload: {
        ok: false,
        error: 'git commit failed.',
        details: (commitRes.stderr || commitRes.stdout).trim(),
      },
    };
  }

  const logRes = await tryGit(['log', '-1', '--format=fuller'], repoRoot);
  const commitOutput = [commitRes.stdout, commitRes.stderr].filter(Boolean).join('\n').trim();

  if (!push) {
    return {
      status: 200,
      payload: {
        ok: true,
        committed: true,
        pushed: false,
        timestamp,
        branch,
        commitOutput,
        lastCommit: logRes.ok ? logRes.stdout.trim() : '',
      },
    };
  }

  const pushRes = await tryGit(['push', '-u', 'origin', branch], repoRoot);
  const pushOutput = [pushRes.stdout, pushRes.stderr].filter(Boolean).join('\n').trim();

  if (!pushRes.ok) {
    return {
      status: 200,
      payload: {
        ok: false,
        committed: true,
        pushed: false,
        timestamp,
        branch,
        error: `Commit succeeded locally, but pushing to origin/${branch} failed.`,
        commitOutput,
        pushOutput,
        lastCommit: logRes.ok ? logRes.stdout.trim() : '',
      },
    };
  }

  return {
    status: 200,
    payload: {
      ok: true,
      committed: true,
      pushed: true,
      timestamp,
      branch,
      commitOutput,
      pushOutput,
      lastCommit: logRes.ok ? logRes.stdout.trim() : '',
    },
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);

  if (!isAllowedOrigin(req)) {
    sendJson(res, 403, { ok: false, error: 'Cross-origin request blocked.' });
    return;
  }

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    fs.readFile(INDEX_FILE, 'utf8', (err, html) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Failed to read index.html');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/status') {
    try {
      const repoParam = url.searchParams.get('repo') || DEFAULT_REPO;
      const status = await getRepoStatus(repoParam);
      sendJson(res, 200, { ok: true, ...status });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/commit') {
    if (!(req.headers['content-type'] || '').includes('application/json')) {
      sendJson(res, 415, { ok: false, error: 'Expected application/json.' });
      return;
    }
    try {
      const body = await readJsonBody(req);
      const result = await handleCommit(body);
      sendJson(res, result.status, result.payload);
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Not found.' });
});

function openBrowser(targetUrl) {
  if (process.platform === 'win32') {
    execFile('cmd.exe', ['/c', 'start', '', targetUrl], { windowsHide: true }, () => {});
  } else if (process.platform === 'darwin') {
    execFile('open', [targetUrl], () => {});
  } else {
    execFile('xdg-open', [targetUrl], () => {});
  }
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Close the other window or set PORT env var.`);
  } else {
    console.error('Server error:', err.message);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}`;
  console.log(`Back-Dated Commit Helper running at ${url}`);
  console.log(`Default repo: ${DEFAULT_REPO}`);
  console.log('Press Ctrl+C to stop.');
  if (SHOULD_OPEN) {
    openBrowser(url);
  }
});
