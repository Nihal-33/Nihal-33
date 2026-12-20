import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const outPath = path.join(__dirname, 'data', 'github.json');

const USER_QUERY = `
  query($login: String!, $repoCursor: String) {
    user(login: $login) {
      login
      name
      followers {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        totalIssueContributions
        totalPullRequestContributions
        totalPullRequestReviewContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
      issues {
        totalCount
      }
      pullRequests {
        totalCount
      }
      repositories(
        first: 100
        after: $repoCursor
        ownerAffiliations: OWNER
        isFork: false
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

async function graphql(token, query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'github-profile-cards'
    },
    body: JSON.stringify({ query, variables })
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${text}`);
  }

  const json = await res.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('No GITHUB_TOKEN set. Skipping GitHub GraphQL fetch (renderer will use existing data or sample data).');
    process.exit(0);
  }

  const configRaw = await fs.readFile(configPath, 'utf8');
  const config = JSON.parse(configRaw);
  const login = config.username || process.env.GITHUB_REPOSITORY_OWNER;

  if (!login) {
    console.log('No username configured in profile/config.json. Skipping fetch.');
    process.exit(0);
  }

  let repoCursor = null;
  let hasNextPage = true;
  let userSnapshot = null;
  const allRepos = [];

  while (hasNextPage) {
    const data = await graphql(token, USER_QUERY, { login, repoCursor });
    const user = data?.user;
    if (!user) {
      throw new Error(`GitHub user "${login}" not found.`);
    }
    if (!userSnapshot) {
      userSnapshot = user;
    }
    const repos = user.repositories;
    allRepos.push(...(repos.nodes || []));
    hasNextPage = Boolean(repos.pageInfo?.hasNextPage);
    repoCursor = repos.pageInfo?.endCursor || null;
  }

  const stars = allRepos.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);

  const langMap = new Map();
  for (const repo of allRepos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name || !edge.size) continue;
      const prev = langMap.get(name) || { name, color: edge.node?.color || '#888888', size: 0 };
      prev.size += edge.size;
      if (!prev.color && edge.node?.color) prev.color = edge.node.color;
      langMap.set(name, prev);
    }
  }

  const languages = Array.from(langMap.values()).sort((a, b) => b.size - a.size);
  const contrib = userSnapshot.contributionsCollection;

  const payload = {
    fetchedAt: new Date().toISOString(),
    username: userSnapshot.login,
    name: userSnapshot.name,
    followers: userSnapshot.followers?.totalCount ?? 0,
    stats: {
      commits: (contrib?.totalCommitContributions ?? 0) + (contrib?.restrictedContributionsCount ?? 0),
      pullRequests: Math.max(userSnapshot.pullRequests?.totalCount ?? 0, contrib?.totalPullRequestContributions ?? 0),
      issues: Math.max(userSnapshot.issues?.totalCount ?? 0, contrib?.totalIssueContributions ?? 0),
      stars,
      repos: userSnapshot.repositories?.totalCount ?? allRepos.length
    },
    contributionCalendar: contrib?.contributionCalendar || { totalContributions: 0, weeks: [] },
    languages
  };

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for @${login} to ${path.relative(rootDir, outPath)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
