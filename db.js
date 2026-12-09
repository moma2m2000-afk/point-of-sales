// GitHub-as-database: each JSON file in /data of a repo is a "table".
const API = 'https://api.github.com';
const { GITHUB_TOKEN, GITHUB_REPO, GITHUB_BRANCH = 'main', APP_PIN } = process.env;
const H = { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'pos-trial' };

exports.auth = (req) => !!APP_PIN && req.headers['x-pin'] === APP_PIN;

async function read(file, fallback) {
  const r = await fetch(`${API}/repos/${GITHUB_REPO}/contents/data/${file}?ref=${GITHUB_BRANCH}`, { headers: H });
  if (r.status === 404) return { data: fallback, sha: undefined };
  if (!r.ok) throw new Error('GitHub read failed: ' + r.status);
  const j = await r.json();
  return { data: JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')), sha: j.sha };
}

async function write(file, data, sha, message) {
  const r = await fetch(`${API}/repos/${GITHUB_REPO}/contents/data/${file}`, {
    method: 'PUT', headers: H,
    body: JSON.stringify({ message, branch: GITHUB_BRANCH, sha, content: Buffer.from(JSON.stringify(data, null, 2)).toString('base64') }),
  });
  if (!r.ok) { const e = new Error('GitHub write failed: ' + r.status); e.status = r.status; throw e; }
}

// Read -> change -> write. Retries if someone else wrote in between (409/422).
async function update(file, fallback, fn, message) {
  for (let i = 0; i < 3; i++) {
    const { data, sha } = await read(file, fallback);
    const out = fn(data) || {};
    try { await write(file, out.data || data, sha, message); return out.result; }
    catch (e) { if (e.status !== 409 && e.status !== 422) throw e; }
  }
  throw new Error('Could not save, please try again');
}
exports.read = read;
exports.update = update;
