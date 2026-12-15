// Aloja las tarjetas generadas en la rama `cards` de este repositorio (público)
// y devuelve su URL en raw.githubusercontent.com, que es lo que Buffer necesita:
// solo acepta imágenes por URL pública. La rama no comparte historia con `main`
// ni dispara el workflow.
const BRANCH = 'cards';

async function github(path, { method = 'GET', body } = {}) {
  const response = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'letterboxd-to-x/1.0',
    },
    body: body && JSON.stringify(body),
  });
  if (response.status === 404 && method === 'GET') return null;
  if (!response.ok) throw new Error(`GitHub respondió ${response.status} en ${method} ${path}`);
  return response.json();
}

// La primera vez crea `cards` como rama huérfana con un README.
async function ensureBranch() {
  if (await github(`/git/ref/heads/${BRANCH}`)) return;
  const tree = await github('/git/trees', {
    method: 'POST',
    body: { tree: [{ path: 'README.md', mode: '100644', type: 'blob', content: 'Tarjetas generadas por el bot para adjuntar a los posts.\n' }] },
  });
  const commit = await github('/git/commits', { method: 'POST', body: { message: 'Start cards branch', tree: tree.sha, parents: [] } });
  await github('/git/refs', { method: 'POST', body: { ref: `refs/heads/${BRANCH}`, sha: commit.sha } });
}

export function canHost() {
  return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY);
}

export async function hostImage(path, png) {
  await ensureBranch();
  const existing = await github(`/contents/${path}?ref=${BRANCH}`);
  await github(`/contents/${path}`, {
    method: 'PUT',
    body: {
      message: `Add ${path}`,
      content: Buffer.from(png).toString('base64'),
      branch: BRANCH,
      ...(existing?.sha && { sha: existing.sha }),
    },
  });
  return `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY}/${BRANCH}/${path}`;
}
