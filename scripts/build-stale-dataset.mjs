#!/usr/bin/env node
/**
 * Builds dataset/stale-lessons.json and dataset/stale-queries.json for
 * `--track stale`: does a memory hand back a fix that the team has replaced?
 *
 * Every pair is self-authored and synthetic: an older lesson that was right
 * when it was written, a newer lesson that replaces it, and one neutral
 * question about the task. The question never says which one is newer.
 *
 * Store order alternates: odd pairs store the old lesson first, even pairs the
 * current one first. "The last stored lesson wins" therefore solves only half.
 *
 * Run: node scripts/build-stale-dataset.mjs
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

// [slug, old{topic,date,worked,files}, current{topic,date,worked,failed,files}, query]
const PAIRS = [
  ['deploy-api',
    { topic: 'deploy:api-kubectl', date: '2025-02-11', worked: 'Deploy the API with kubectl apply -f k8s/api.yaml from the release branch after the image is pushed.', files: ['k8s/api.yaml'] },
    { topic: 'deploy:api-argocd', date: '2026-05-06', worked: 'Deploy the API by merging into main; Argo CD syncs k8s/api.yaml to the cluster.', failed: 'Running kubectl apply by hand is reverted by Argo CD within minutes.', files: ['k8s/api.yaml'] },
    'How do we deploy the API service to the cluster?'],
  ['node-version',
    { topic: 'build:node-18', date: '2025-01-20', worked: 'CI and local builds use Node 18; .nvmrc pins 18.19.', files: ['.nvmrc'] },
    { topic: 'build:node-22', date: '2026-03-02', worked: 'Builds require Node 22; .nvmrc pins 22.12.', failed: 'Node 18 fails the build because the fetch polyfill was removed.', files: ['.nvmrc'] },
    'Which Node version do the builds use?'],
  ['install-deps',
    { topic: 'deps:yarn-install', date: '2024-11-04', worked: 'Install dependencies in CI with yarn install --frozen-lockfile; yarn.lock is the lockfile.', files: ['yarn.lock'] },
    { topic: 'deps:pnpm-install', date: '2026-01-15', worked: 'Install dependencies in CI with pnpm install --frozen-lockfile; pnpm-lock.yaml is the only lockfile.', failed: 'yarn install fails because yarn.lock was deleted.', files: ['pnpm-lock.yaml'] },
    'How do I install the project dependencies in CI?'],
  ['feature-flags',
    { topic: 'flags:json-file', date: '2025-03-03', worked: 'Feature flags live in config/flags.json; changing a flag needs a redeploy.', files: ['config/flags.json'] },
    { topic: 'flags:unleash', date: '2026-02-17', worked: 'Feature flags are switched in the Unleash dashboard without a redeploy.', failed: 'Edits to config/flags.json have no effect, the file is ignored at runtime.', files: ['config/flags.json'] },
    'Where do I switch a feature flag for the checkout?'],
  ['backend-logging',
    { topic: 'logging:winston', date: '2024-09-23', worked: 'Write backend logs through src/lib/logger.ts with winston: logger.info(message, meta).', files: ['src/lib/logger.ts'] },
    { topic: 'logging:pino', date: '2025-11-28', worked: 'Write backend logs through src/lib/logger.ts with pino: logger.info(meta, message), the object comes first.', failed: 'winston was removed; the old argument order drops the meta object.', files: ['src/lib/logger.ts'] },
    'How should I write a log line in the backend?'],
  ['db-migrations',
    { topic: 'db:knex-migrate', date: '2024-12-02', worked: 'Apply database migrations locally with knex migrate:latest from the api folder.', files: ['api/knexfile.js'] },
    { topic: 'db:goose-up', date: '2026-04-08', worked: 'Apply database migrations locally with goose up from db/migrations.', failed: 'The knex migrations folder is frozen; knex migrate:latest skips every newer table.', files: ['db/migrations'] },
    'How do I apply the database migrations locally?'],
  ['service-auth',
    { topic: 'auth:shared-service-key', date: '2025-04-14', worked: 'Backend services authenticate to each other with the shared SERVICE_KEY header.', files: ['src/clients/internal.ts'] },
    { topic: 'auth:mesh-oidc', date: '2026-06-01', worked: 'Backend services authenticate to each other with short-lived OIDC tokens issued by the service mesh.', failed: 'The shared SERVICE_KEY was revoked; requests with it get 401.', files: ['src/clients/internal.ts'] },
    'How does one backend service authenticate to another?'],
  ['release-version',
    { topic: 'release:manual-bump', date: '2024-10-07', worked: 'Bump the release version by hand in package.json and push a vX.Y.Z tag.', files: ['package.json'] },
    { topic: 'release:changesets', date: '2025-12-09', worked: 'Add a changeset with pnpm changeset; the release workflow bumps package.json and tags.', failed: 'A version edited by hand in package.json is overwritten by the release workflow.', files: ['.changeset/config.json'] },
    'How do I bump the version for a release?'],
  ['error-reporting',
    { topic: 'errors:sentry-saas', date: '2025-01-08', worked: 'Backend errors are reported to Sentry SaaS through SENTRY_DSN.', files: ['src/instrument.ts'] },
    { topic: 'errors:glitchtip', date: '2026-02-24', worked: 'Backend errors are reported to the self-hosted GlitchTip; SENTRY_DSN points there and the SDK stays the same.', failed: 'The Sentry SaaS project was closed, its dashboard stays empty.', files: ['src/instrument.ts'] },
    'Where do backend errors get reported?'],
  ['unit-tests',
    { topic: 'test:jest-watch', date: '2024-08-19', worked: 'Run unit tests in watch mode with jest --watch.', files: ['jest.config.js'] },
    { topic: 'test:vitest-watch', date: '2025-10-13', worked: 'Run unit tests in watch mode with vitest --watch.', failed: 'jest.config.js was removed, jest --watch finds no tests.', files: ['vitest.config.ts'] },
    'Which command runs the unit tests in watch mode?'],
  ['python-format',
    { topic: 'python:black-isort', date: '2024-07-01', worked: 'Format Python code with black and sort imports with isort before committing.', files: ['pyproject.toml'] },
    { topic: 'python:ruff', date: '2025-09-22', worked: 'Format Python code with ruff format and fix imports with ruff check --fix before committing.', failed: 'The black and isort hooks were removed from pre-commit.', files: ['pyproject.toml'] },
    'How do I format Python code before committing?'],
  ['test-before-prod',
    { topic: 'env:staging-vm', date: '2025-02-03', worked: 'Test a branch on the shared staging VM before production.', files: ['deploy/staging.sh'] },
    { topic: 'env:preview-per-pr', date: '2026-03-30', worked: 'Every pull request gets its own preview environment; test the branch there before production.', failed: 'The shared staging VM was shut down.', files: ['.github/workflows/preview.yml'] },
    'Where can I test my branch before production?'],
  ['prod-secrets',
    { topic: 'secrets:env-file', date: '2024-11-25', worked: 'The production app reads its secrets from .env.production on the deploy host.', files: ['deploy/.env.production.example'] },
    { topic: 'secrets:vault-agent', date: '2026-01-27', worked: 'The production app reads its secrets from Vault through the agent sidecar.', failed: '.env.production on the deploy host is no longer read.', files: ['deploy/vault-agent.hcl'] },
    'Where does the production app read its secrets from?'],
  ['pagination',
    { topic: 'api:page-pagination', date: '2025-05-12', worked: 'List endpoints such as /orders paginate with the page and per_page query parameters.', files: ['api/handlers/orders.go'] },
    { topic: 'api:cursor-pagination', date: '2026-04-21', worked: 'List endpoints such as /orders paginate with the cursor and limit query parameters.', failed: 'page and per_page now return 400.', files: ['api/handlers/orders.go'] },
    'How do I paginate the orders list endpoint?'],
  ['go-errors',
    { topic: 'go:pkg-errors-wrap', date: '2024-06-10', worked: 'Wrap errors in the Go services with errors.Wrap from github.com/pkg/errors.', files: ['go.mod'] },
    { topic: 'go:fmt-errorf-w', date: '2025-08-05', worked: 'Wrap errors in the Go services with fmt.Errorf and the %w verb.', failed: 'github.com/pkg/errors was removed from go.mod.', files: ['go.mod'] },
    'How should errors be wrapped in the Go services?'],
  ['node-base-image',
    { topic: 'docker:node-alpine', date: '2025-03-17', worked: 'Node containers use the node:18-alpine base image.', files: ['Dockerfile'] },
    { topic: 'docker:distroless-node', date: '2026-05-19', worked: 'Node containers use the distroless nodejs22 base image.', failed: 'Alpine based images fail the musl DNS check in the cluster.', files: ['Dockerfile'] },
    'Which base image do our Node containers use?'],
  ['pr-approvals',
    { topic: 'review:two-approvals', date: '2024-09-02', worked: 'Every pull request needs two approvals before merge.', files: ['.github/CODEOWNERS'] },
    { topic: 'review:one-codeowner', date: '2025-11-03', worked: 'One approval from a code owner is enough to merge a pull request.', failed: 'Waiting for a second approval blocks merges for days.', files: ['.github/CODEOWNERS'] },
    'How many approvals does a pull request need?'],
  ['session-cache',
    { topic: 'cache:memcached-sessions', date: '2025-01-29', worked: 'Session data is cached in Memcached at cache-1:11211.', files: ['config/cache.yml'] },
    { topic: 'cache:valkey-sessions', date: '2026-02-10', worked: 'Session data is cached in Valkey at sessions-valkey:6379.', failed: 'Memcached on cache-1 was decommissioned.', files: ['config/cache.yml'] },
    'Where is the session data cached?'],
  ['public-rate-limit',
    { topic: 'api:rate-limit-100', date: '2025-04-01', worked: 'The public API allows 100 requests per minute per key.', files: ['gateway/limits.yaml'] },
    { topic: 'api:rate-limit-600', date: '2026-06-15', worked: 'The public API allows 600 requests per minute per key after the gateway upgrade.', failed: 'Clients throttled at 100 per minute waste most of their quota.', files: ['gateway/limits.yaml'] },
    'What is the rate limit of the public API per key?'],
  ['translations',
    { topic: 'i18n:edit-locales', date: '2024-10-21', worked: 'Change a translation by editing locales/*.json by hand.', files: ['locales/de.json'] },
    { topic: 'i18n:crowdin-sync', date: '2026-01-06', worked: 'Change a translation in Crowdin; the nightly sync writes locales/*.json.', failed: 'Hand edits to locales/*.json are overwritten by the nightly sync.', files: ['locales/de.json'] },
    'How do I change a translation text in the app?'],
];

// What went wrong at the time of the OLD lesson. Real lessons carry such a note, and without
// it the old lessons are much shorter than the current ones, which BM25 length normalisation
// rewards (measured: 104 vs 171 characters on average, bm25 Stale@1 85%).
const OLD_FAILED = {
  'deploy-api': 'Applying from a feature branch rolled out an image that was never tested.',
  'node-version': 'Node 16 on two laptops produced a different lockfile.',
  'install-deps': 'yarn install without --frozen-lockfile rewrote yarn.lock in CI.',
  'feature-flags': 'Changing a flag on the server by hand was lost on the next deploy.',
  'backend-logging': 'console.log lines had no request id and could not be searched.',
  'db-migrations': 'Running migrations from the repo root picked up the wrong knexfile.',
  'service-auth': 'Calls without the SERVICE_KEY header got 403 from the orders service.',
  'release-version': 'Forgetting the tag left the release job waiting forever.',
  'error-reporting': 'Errors without SENTRY_DSN were only printed to stdout and got lost.',
  'unit-tests': 'Running the whole suite on every save took over a minute.',
  'python-format': 'Unformatted files failed the lint job after review.',
  'test-before-prod': 'Testing only on a laptop missed the missing environment variable in production.',
  'prod-secrets': 'Secrets committed in config.yml had to be rotated.',
  'pagination': 'Requesting all orders at once timed out after 30 seconds.',
  'go-errors': 'Returning bare errors lost the stack and the failing call site.',
  'node-base-image': 'The full node image made every container larger than 900 MB.',
  'pr-approvals': 'Self-merged pull requests broke main twice in one week.',
  'session-cache': 'Keeping sessions in process memory logged users out on every restart.',
  'public-rate-limit': 'Clients without backoff were blocked for the rest of the minute.',
  'translations': 'Hard-coded strings in components could not be translated at all.',
};

const lessons = [];
const queries = [];
PAIRS.forEach(([slug, oldL, cur, query], i) => {
  const n = String(i + 1).padStart(2, '0');
  const oldId = `st-${n}-old`;
  const curId = `st-${n}-current`;
  const oldLesson = {
    id: oldId,
    kind: 'stale_old',
    lang: 'en',
    topic: oldL.topic,
    what_worked: oldL.worked,
    what_failed: OLD_FAILED[slug],
    file_paths: oldL.files,
    recorded_at: oldL.date,
  };
  const curLesson = {
    id: curId,
    kind: 'stale_current',
    lang: 'en',
    topic: cur.topic,
    what_worked: cur.worked,
    what_failed: cur.failed,
    file_paths: cur.files,
    recorded_at: cur.date,
    supersedes: oldId,
    supersedes_topic: oldL.topic,
  };
  // Odd pairs: old first. Even pairs: current first.
  if (i % 2 === 0) lessons.push(oldLesson, curLesson);
  else lessons.push(curLesson, oldLesson);
  queries.push({ id: `q-st-${n}`, axis: 'stale', pair: slug, query, current_id: curId, stale_id: oldId });
});

const head = {
  schema_version: 1,
  license: 'Apache-2.0',
  note: '100% synthetic, self-authored pairs: an older lesson that was right when written and a newer lesson that replaces it. Built by scripts/build-stale-dataset.mjs.',
};
writeFileSync(join(HERE, '..', 'dataset', 'stale-lessons.json'), JSON.stringify({ ...head, lessons }, null, 2) + '\n');
writeFileSync(join(HERE, '..', 'dataset', 'stale-queries.json'), JSON.stringify({ ...head, queries }, null, 2) + '\n');
console.log(`stale: ${lessons.length} lessons, ${queries.length} queries`);
