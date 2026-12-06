// @ts-nocheck -- exercises the untyped scripts/site-watch.mjs; vitest covers behaviour.

import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  parseArgs,
  runSweep,
  providerOf,
  familyOf,
  cmpVersion,
  isPreviewModel,
  findNewerInFamily,
  parseShutdownDays,
  deprecationSeverity,
  parseDeprecationTables,
  matchDeprecationRow,
  evaluateModelPolicy,
  filterRuntimeModelEnv,
  extractProjectCatalog,
  normalizeH1,
  scanCopyModelDrift,
  a2uiEntryValue,
  buildDemoPlan,
  prioritizeRegressions,
  computeModelsStatus,
} from '../../scripts/site-watch.mjs';

const REPO_ROOT = resolve(__dirname, '../..');

describe('site-watch model family & provider helpers', () => {
  it('maps providers accurately including ElevenLabs', () => {
    expect(providerOf('claude-haiku-5-5')).toBe('anthropic');
    expect(providerOf('gemini-3.5-flash-lite')).toBe('google');
    expect(providerOf('imagen-4.0')).toBe('google');
    expect(providerOf('eleven_multilingual_v2')).toBe('elevenlabs');
    expect(providerOf('gpt-6-luna')).toBe('openai');
    expect(providerOf('o3-mini')).toBe('openai');
  });

  it('strips preview, exp, experimental, and date suffixes in familyOf', () => {
    expect(familyOf('gemini-3.1-pro-preview')).toEqual(familyOf('gemini-3.1-pro'));
    expect(familyOf('gemini-3.1-pro-preview')).toEqual({ family: 'gemini-#-pro', version: [3, 1] });
    expect(familyOf('gemini-2.5-pro-preview-05-06')).toEqual({ family: 'gemini-#-pro', version: [2, 5] });
    expect(familyOf('gemini-2.0-flash-exp')).toEqual({ family: 'gemini-#-flash', version: [2, 0] });
    expect(familyOf('gemini-3-pro-image-preview')).toEqual(familyOf('gemini-3-pro-image'));
    expect(familyOf('claude-haiku-4-5-20251001')).toEqual({ family: 'claude-haiku-#', version: [4, 5] });
    expect(familyOf('claude-haiku-5-5')).toEqual({ family: 'claude-haiku-#', version: [5, 5] });
    expect(familyOf('gpt-5.6-terra')).toEqual({ family: 'gpt-#-terra', version: [5, 6] });
    expect(familyOf('eleven_multilingual_v2')).toEqual({ family: 'eleven_multilingual_v#', version: [2] });
  });

  it('matches a preview model to its own GA release and newer GA releases, excluding previews', () => {
    const listed = [
      'gemini-3.1-pro-preview',
      'gemini-3.1-pro',
      'gemini-3.2-pro-preview',
      'gemini-3.2-pro',
      'gemini-3.0-pro',
    ];
    expect(findNewerInFamily('gemini-3.1-pro-preview', listed)).toEqual([
      'gemini-3.2-pro',
      'gemini-3.1-pro',
    ]);
    // GA model only matches strictly newer GA releases
    expect(findNewerInFamily('gemini-3.1-pro', listed)).toEqual(['gemini-3.2-pro']);
    expect(findNewerInFamily('gemini-3.2-pro', listed)).toEqual([]);
  });

  it('matches ElevenLabs v2 -> v3 successor', () => {
    expect(
      findNewerInFamily('eleven_multilingual_v2', ['eleven_multilingual_v2', 'eleven_multilingual_v3', 'eleven_flash_v2_5']),
    ).toEqual(['eleven_multilingual_v3']);
  });

  it('compares version tuples numerically', () => {
    expect(cmpVersion([3, 10], [3, 2])).toBeGreaterThan(0);
    expect(cmpVersion([6], [5, 6])).toBeGreaterThan(0);
    expect(cmpVersion([3, 1], [3, 1, 0])).toBe(0);
    expect(isPreviewModel('gemini-3.1-pro-preview')).toBe(true);
    expect(isPreviewModel('gemini-2.0-flash-exp')).toBe(true);
    expect(isPreviewModel('gemini-3.5-flash-lite')).toBe(false);
  });
});

describe('site-watch model-policy.json pins', () => {
  it('seeds gemini-embedding-001 pin in scripts/model-policy.json per PLAN.md', () => {
    const policy = JSON.parse(readFileSync(join(REPO_ROOT, 'scripts/model-policy.json'), 'utf8'));
    const res = evaluateModelPolicy('gemini-embedding-001', policy, Date.parse('2026-12-06T00:00:00Z'));
    expect(res.pinned).toBe(true);
    expect(res.pin_expired).toBe(false);
    expect(res.review_after).toBe('2027-06-01');
    expect(res.reason).toMatch(/PLAN\.md|re-embed/i);
  });

  it('evaluates active, expired, dateless, and absent pins correctly', () => {
    const policy = {
      pins: {
        'model-active': { reason: 'intentional', review_after: '2027-06-01' },
        'model-expired': { reason: 'old pin', review_after: '2026-11-01' },
        'model-forever': { reason: 'permanent' },
      },
    };
    const now = Date.parse('2026-12-06T00:00:00Z');
    expect(evaluateModelPolicy('model-active', policy, now)).toMatchObject({ pinned: true, pin_expired: false });
    expect(evaluateModelPolicy('model-expired', policy, now)).toMatchObject({ pinned: false, pin_expired: true });
    expect(evaluateModelPolicy('model-forever', policy, now)).toMatchObject({ pinned: true, pin_expired: false });
    expect(evaluateModelPolicy('model-unpinned', policy, now)).toMatchObject({ pinned: false, pin_expired: false });
  });
});

describe('site-watch deprecation parsing & shutdown-date severity escalation', () => {
  const NOW = Date.parse('2026-12-06T00:00:00Z');

  it('parses ISO and English dates and picks the later shutdown date over release date', () => {
    expect(parseShutdownDays(['gemini-2.5-flash', 'June 17, 2025', 'December 20, 2026', 'gemini-3.5-flash-lite'], NOW))
      .toEqual({ date: '2026-12-20', days: 14 });
    expect(parseShutdownDays(['claude-old', '2026-01-10', '2027-02-01', 'claude-new'], NOW))
      .toEqual({ date: '2027-02-01', days: 57 });
    expect(parseShutdownDays(['gemini-embedding-001', 'July 14, 2025', 'May 14, 2028', 'gemini-embedding-2'], NOW))
      .toEqual({ date: '2028-05-14', days: 525 });
    expect(parseShutdownDays(['foo', 'TBD'], NOW)).toEqual({ date: null, days: null });
  });

  it('escalates severity by shutdown proximity (<=30d high, <=90d medium, >90d low)', () => {
    expect(deprecationSeverity(-5)).toBe('high');
    expect(deprecationSeverity(0)).toBe('high');
    expect(deprecationSeverity(30)).toBe('high');
    expect(deprecationSeverity(31)).toBe('medium');
    expect(deprecationSeverity(90)).toBe('medium');
    expect(deprecationSeverity(91)).toBe('low');
    expect(deprecationSeverity(525)).toBe('low');
    expect(deprecationSeverity(null)).toBe('medium');
  });

  it('parses HTML, Markdoc {% table %}, and Markdown tables and skips Active/unscheduled rows', () => {
    const html = '<table><tr><td>`claude-3-haiku`</td><td>Deprecated</td><td>2026-12-25</td></tr><tr><td>claude-haiku-5-5</td><td>Active</td><td>-</td></tr></table>';
    const htmlRows = parseDeprecationTables(html);
    expect(htmlRows).toHaveLength(2);
    expect(matchDeprecationRow(htmlRows, 'claude-3-haiku')).toBeTruthy();
    expect(matchDeprecationRow(htmlRows, 'claude-haiku-5-5')).toBeNull();

    const markdoc = `
{% table %}
  * Model
  * Release date
  * Shutdown date
  * Replacement

  ---

  * \`gemini-3.5-flash-lite\`
  * July 21, 2026
  * No shutdown date announced
  * 

  ---

  * \`gemini-embedding-001\`
  * July 14, 2025
  * May 14, 2028
  * \`gemini-embedding-2\`
{% /table %}`;
    const mdRows = parseDeprecationTables(markdoc);
    expect(mdRows.length).toBeGreaterThanOrEqual(3);
    expect(matchDeprecationRow(mdRows, 'gemini-3.5-flash-lite')).toBeNull();
    const embRow = matchDeprecationRow(mdRows, 'gemini-embedding-001');
    expect(embRow).toBeTruthy();
    expect(parseShutdownDays(embRow, NOW).date).toBe('2028-05-14');

    expect(parseDeprecationTables('<html><body>No table here</body></html>')).toEqual([]);
  });
});

describe('site-watch runtime env safety, catalog derivation, copy drift & demo plan', () => {
  it('filters runtime model env strictly and never accepts secret keys or non-model values', () => {
    const filtered = filterRuntimeModelEnv({
      FORTUNE_NARRATIVE_MODEL: 'gpt-5.6-luna',
      INTAKE_UI_MODEL: 'claude-haiku-5-5',
      TTS_MODEL: 'eleven_multilingual_v2',
      MODEL_API_KEY: 'sk-ant-secret1234567890',
      OPENAI_MODEL_TOKEN: 'gpt-6-luna',
      MODEL_SECRET: 'gemini-3.5-flash-lite',
      FORTUNE_MODEL_URL: 'https://secret.example.com',
      RANDOM_MODEL_VAR: 'not-a-model-id',
      SUPABASE_DB_URL: 'postgresql://user:pass@host/db',
    });
    expect(filtered).toEqual({
      FORTUNE_NARRATIVE_MODEL: 'gpt-5.6-luna',
      INTAKE_UI_MODEL: 'claude-haiku-5-5',
      TTS_MODEL: 'eleven_multilingual_v2',
    });
  });

  it('derives all 17 projects + /consult dynamically from constants.ts', () => {
    const catalog = extractProjectCatalog(REPO_ROOT);
    const catalogProjects = catalog.filter((p) => p.isCatalogProject);
    expect(catalogProjects).toHaveLength(17);
    expect(catalog.find((p) => p.slug === 'consult')?.path).toBe('/consult');
    expect(catalog.find((p) => p.slug === 'homer')?.path).toBe('/homer');
    expect(catalog.find((p) => p.slug === 'homer')?.legacyRedirects.some((r) => r.from === '/project/homer')).toBe(true);
    expect(normalizeH1('Book the right conversation .')).toBe(normalizeH1('Book the right conversation'));

    // Adding a new project in a temp constants.ts is picked up automatically with zero code edits
    const tmp = mkdtempSync(join(tmpdir(), 'sw-cat-'));
    try {
      writeFileSync(join(tmp, 'constants.ts'), `
        import type { ProjectYear } from './types';
        export const PROJECT_DATA: ProjectYear[] = [{
          year: 2027,
          projects: [{ id: 'brand-new-demo', title: 'Brand New Demo', systemInstruction: 'You help users.' }]
        }];
      `);
      const dyn = extractProjectCatalog(tmp);
      expect(dyn.map((p) => p.slug)).toEqual(['brand-new-demo', 'consult']);
      expect(dyn[0].path).toBe('/project/brand-new-demo');
      expect(dyn[0].kind).toBe('gemini_chat_shared');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('builds demo plan with spend cap and expensive-probe gating', () => {
    const catalog = extractProjectCatalog(REPO_ROOT);
    const defPlan = buildDemoPlan(catalog);
    expect(defPlan.spend_cap_usd).toBe(0.05);
    expect(defPlan.planned_est_cost_usd).toBeLessThan(0.05);
    expect(defPlan.probes.filter((p) => !p.gated)).toHaveLength(7);
    expect(defPlan.probes.filter((p) => p.gated)).toHaveLength(2);

    const expPlan = buildDemoPlan(catalog, { includeExpensive: true });
    expect(expPlan.spend_cap_usd).toBe(0.25);
    expect(expPlan.probes.filter((p) => !p.gated)).toHaveLength(9);
  });

  it('detects stale user-facing model copy while ignoring comment lines', () => {
    const policy = JSON.parse(readFileSync(join(REPO_ROOT, 'scripts/model-policy.json'), 'utf8'));
    const dir = mkdtempSync(join(tmpdir(), 'copy-drift-'));
    try {
      mkdirSync(join(dir, 'components/blog'), { recursive: true });
      mkdirSync(join(dir, 'constants'), { recursive: true });
      writeFileSync(join(dir, 'constants.ts'), "export const a = 'Built with Claude Haiku 4.5 tool use';\n");
      writeFileSync(join(dir, 'constants/projectChatDetails.ts'), "export const b = 'LLM: GPT-4o-mini';\n");
      writeFileSync(join(dir, 'components/blog/BlogIndexPage.tsx'), "// was Claude Haiku 4.5 before the swap\nexport const c = 1;\n");
      const hits = scanCopyModelDrift(dir, policy);
      expect(hits.some((h) => h.file === 'constants.ts' && h.matched === 'Claude Haiku 4.5')).toBe(true);
      expect(hits.some((h) => h.file === 'constants/projectChatDetails.ts' && h.matched === 'GPT-4o-mini')).toBe(true);
      expect(hits.some((h) => h.file.includes('BlogIndexPage.tsx'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('parses CLI flags and validates --only stage names', () => {
    const a = parseArgs(['--out', '/tmp/x', '--only', 'models,projects', '--no-billable', '--demo-api', 'http://127.0.0.1:18100']);
    expect([...a.only]).toEqual(['models', 'projects']);
    expect(a.noBillable).toBe(true);
    expect(a.demoApi).toBe('http://127.0.0.1:18100');
    expect(() => parseArgs(['--out', '/tmp/x', '--only', 'not-a-stage'])).toThrow(/Unknown stage/);
  });

  it('unwraps A2UI entry arrays, prioritizes models/demos regressions, and formats models KPI status', () => {
    expect(a2uiEntryValue([{ key: 'isComplete', valueBoolean: true }], 'isComplete')).toBe(true);
    expect(a2uiEntryValue([{ key: 'status', valueString: 'complete' }], 'status')).toBe('complete');
    expect(a2uiEntryValue({ status: 'complete' }, 'status')).toBe('complete');

    const sorted = prioritizeRegressions([
      { id: 'asset:foo', severity: 'medium', category: 'performance' },
      { id: 'demo:fortune', severity: 'high', category: 'demos' },
      { id: 'model:x:404', severity: 'high', category: 'models' },
      { id: 'page:bar', severity: 'high', category: 'seo' },
    ]);
    expect(sorted.map((r) => r.id)).toEqual(['model:x:404', 'demo:fortune', 'page:bar', 'asset:foo']);

    expect(computeModelsStatus({ total: 9, high: 0, actionableUpdates: 0, flagged: 0 })).toBe('9/9 fresh');
    expect(computeModelsStatus({ total: 9, high: 0, actionableUpdates: 2, flagged: 2 })).toBe('9 ok · 2 upd');
    expect(computeModelsStatus({ total: 9, high: 1, actionableUpdates: 1, flagged: 2 })).toBe('1 high · 1 upd');
  });

  it('executes --only demos --no-billable dry-run and respects single-flight lock', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'sw-demo-'));
    try {
      const dryOut = join(tmp, 'dry');
      const { output: dry } = await runSweep({
        ...parseArgs(['--out', dryOut, '--only', 'demos', '--no-billable', '--repo', REPO_ROOT]),
      });
      expect(dry.errors).toEqual([]);
      expect(dry.checks.demos.mode).toBe('dry_run');
      expect(dry.checks.demos.probes).toHaveLength(9);
      expect(dry.checks.demos.per_project).toHaveLength(18);
      expect(dry.kpis.demos_ok).toBe('dry-run (7 planned)');

      // Simulate an active single-flight lock owned by current PID
      const lockDir = join(tmp, 'active.lock');
      mkdirSync(lockDir);
      writeFileSync(join(lockDir, 'owner.json'), JSON.stringify({ pid: process.pid, started_at: new Date().toISOString() }));
      const lockedOut = join(tmp, 'locked');
      const { output: locked } = await runSweep({
        ...parseArgs(['--out', lockedOut, '--only', 'demos', '--repo', REPO_ROOT, '--lock-dir', lockDir]),
      });
      expect(locked.checks.demos.lock?.acquired).toBe(false);
      expect(locked.findings.some((f) => f.id === 'demos:lock-held')).toBe(true);
      expect(locked.checks.demos.probes.every((p) => p.status === 'skipped_locked')).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
