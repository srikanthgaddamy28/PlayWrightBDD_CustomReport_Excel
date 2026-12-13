import * as fs from 'node:fs';
import * as path from 'node:path';
import type { JSONReport, JSONReportSuite } from '@playwright/test/reporter';

export const reportRoot = path.resolve(__dirname, '../REPORT_DIR');
export const runIdPattern = /^(?:OrangeHRM-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[a-zA-Z0-9]+|direct)$/;

function readJson<T>(file: string): T | undefined {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function collectCases(suites: JSONReportSuite[]) {
    const cases: {
        id?: string; name: string; browser: string; outcome: string; attempts: number;
        error?: string; attachments: { name: string; path?: string }[];
    }[] = [];
    for (const suite of suites) {
        for (const spec of suite.specs) {
            const tag = spec.tags.find(tag => /^@?TC\d+$/.test(tag));
            for (const test of spec.tests) {
                const last = test.results[test.results.length - 1];
                cases.push({
                    id: tag ? '@' + tag.replace(/^@/, '') : undefined, name: spec.title,
                    browser: test.projectName, outcome: test.status, attempts: test.results.length,
                    error: last?.error?.message?.slice(0, 2000),
                    attachments: (last?.attachments ?? []).map(({ name, path }) => ({ name, path })),
                });
            }
        }
        cases.push(...collectCases(suite.suites ?? []));
    }
    return cases;
}

export function checkReport(runId: string) {
    if (!runIdPattern.test(runId)) throw new Error('Invalid OrangeHRM run ID.');
    const dir = path.join(reportRoot, runId);
    if (!fs.existsSync(dir) || !fs.lstatSync(dir).isDirectory()) throw new Error('Run not found: ' + runId);
    const state = readJson<{ status: string; cases: string[]; pid: number }>(path.join(dir, 'run.json'));
    const html = path.join(dir, 'html', 'index.html');
    const log = path.join(dir, 'execution.log');
    const base = { runId, directory: dir, selected: state?.cases,
        html: fs.existsSync(html) ? html : undefined, log: fs.existsSync(log) ? log : undefined };
    if (state?.status === 'running') {
        let status = 'running';
        try { process.kill(state.pid, 0); } catch (err) {
            if ((err as NodeJS.ErrnoException).code === 'ESRCH') status = 'interrupted';
        }
        return { ...base, status };
    }
    const report = readJson<JSONReport>(path.join(dir, 'results.json'));
    if (!report) {
        // Older runs predate the JSON reporter. Their original HTML and Word reports still work.
        const legacy = readJson<{ status: string; failedTests: string[] }>(path.join(dir, 'test-results/.last-run.json'));
        return { ...base, status: state?.status ?? legacy?.status ?? 'unknown', failedTests: legacy?.failedTests };
    }
    const { expected, unexpected, flaky, skipped } = report.stats;
    let status = 'passed';
    if (unexpected || report.errors.length || state?.status === 'failed') status = 'failed';
    else if (state?.status === 'listed') status = 'listed';
    else if (!expected && !flaky) status = skipped ? 'skipped' : 'empty';
    return { ...base, status, counts: { expected, unexpected, flaky, skipped }, cases: collectCases(report.suites),
        errors: report.errors.map(e => e.message?.slice(0, 2000)) };
}
