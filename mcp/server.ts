import { execFile, fork } from 'node:child_process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { promisify } from 'node:util';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { caseDirectory, readCases } from '../tests/runner-config/cases';
import { checkReport, reportRoot, runIdPattern } from './reports';
import { pushBranch } from './git';

const root = path.resolve(__dirname, '..');
process.chdir(root);
const exec = promisify(execFile);
const bddPackage = require.resolve('playwright-bdd/package.json');
const generator = path.resolve(path.dirname(bddPackage), require(bddPackage).bin.bddgen);
const server = new McpServer({ name: 'orangehrm', version: '1.0.0' });
const caseId = z.string().regex(/^@TC\d{4}$/);
const runId = z.string().regex(runIdPattern);
const line = z.string().trim().min(1).max(500).regex(/^[^\x00-\x1f\x7f\u0085\u2028\u2029]+$/);
const respond = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] });

server.registerTool('inspect_suite', {
    description: 'List case IDs and the registered step expressions available for creating OrangeHRM scenarios.',
    inputSchema: {}, annotations: { readOnlyHint: true },
}, async () => {
    const { stdout } = await exec(process.execPath, [generator, 'export'], { cwd: root });
    const cases = readCases();
    const next = Math.max(0, ...cases.map(c => Number(c.id.slice(3)))) + 1;
    return respond({ cases, nextCaseId: next <= 9999 ? '@TC' + String(next).padStart(4, '0') : undefined,
        steps: stdout.split(/\r?\n/).filter(s => s.startsWith('* ')).map(s => s.slice(2)) });
});

server.registerTool('create_test', {
    description: 'Create one runnable OrangeHRM scenario using existing steps. Use inspect_suite to choose a case ID and steps.',
    inputSchema: { caseId, title: line, steps: z.array(line.regex(/^(Given|When|Then|And|But) \S/)).min(1).max(50) },
}, async ({ caseId, title, steps }) => {
    const file = path.join(caseDirectory, caseId.slice(1) + '.feature');
    const source = ['Feature: OrangeHRM', '', '  ' + caseId, '  Scenario: ' + title,
        ...steps.map(s => '    ' + s), ''].join('\n');
    const matches = readCases().filter(c => c.id === caseId);
    if (matches.length) {
        if (matches.length === 1 && matches[0].file === file && await fs.readFile(file, 'utf8') === source) {
            return respond({ caseId, file, created: false });
        }
        throw new Error('Case ID already exists: ' + caseId);
    }
    await fs.mkdir(reportRoot, { recursive: true });
    const draft = await fs.mkdtemp(path.join(reportRoot, '.draft-'));
    try {
        const candidate = path.join(draft, path.basename(file));
        await fs.writeFile(candidate, source, { flag: 'wx' });
        await exec(process.execPath, [generator], {
            cwd: root, env: { ...process.env, BDD_DRAFT_FEATURE: candidate, BDD_RUN_DIR: draft, BDD_TAGS: caseId },
        }).catch(error => {
            throw new Error('Scenario validation failed. ' + (error.stdout || error.stderr || error.message).slice(-3000));
        });
        await fs.mkdir(caseDirectory, { recursive: true });
        // Publish only the validated file. Another client racing for this ID cannot overwrite it.
        await fs.link(candidate, file);
        return respond({ caseId, file, created: true });
    } finally {
        await fs.rm(draft, { recursive: true, force: true });
    }
});

server.registerTool('run_tests', {
    description: 'Start the existing runner and return its run ID. Omit caseIds for the runner defaults. Poll check_report for completion.',
    inputSchema: { caseIds: z.array(caseId).min(1).optional(),
        browser: z.enum(['chromium', 'firefox', 'webkit']).default('chromium'),
        workers: z.number().int().positive().optional() },
}, async ({ caseIds, browser, workers }) => {
    const args: string[] = [browser];
    if (caseIds) args.push('--case', caseIds.join(','));
    if (workers) args.push('--workers', String(workers));
    const child = fork(path.join(root, 'test-runner.ts'), args, {
        cwd: root, execArgv: ['-r', require.resolve('ts-node/register')], detached: true,
        stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    });
    const id = await new Promise<string>((resolve, reject) => {
        let error = '';
        child.stderr.on('data', data => { error = (error + data.toString()).slice(-2000); });
        child.once('error', reject);
        child.once('exit', code => reject(new Error(error.trim() || 'Runner exited before startup: ' + code)));
        child.once('message', (message: { runId: string }) => {
            const id = runId.safeParse(message?.runId);
            if (id.success) resolve(id.data);
            else reject(new Error('The runner returned an invalid run ID.'));
        });
    });
    child.stderr.destroy();
    child.unref();
    return respond({ runId: id, status: 'started' });
});

server.registerTool('check_report', {
    description: 'Read a run’s status, case outcomes, failures and report paths. Omit runId to inspect the latest timestamped run.',
    inputSchema: { runId: runId.optional() }, annotations: { readOnlyHint: true },
}, async ({ runId }) => {
    if (!runId) {
        const dirs = await fs.readdir(reportRoot, { withFileTypes: true }).catch((err: NodeJS.ErrnoException) => {
            if (err.code === 'ENOENT') return [];
            throw err;
        });
        runId = dirs.filter(d => d.isDirectory() && d.name !== 'direct' && runIdPattern.test(d.name))
            .map(d => d.name).sort().pop();
    }
    if (!runId) throw new Error('No timestamped OrangeHRM runs found.');
    return respond(checkReport(runId));
});

server.registerTool('push_branch', {
    description: 'Push a named branch to origin. Optionally commit only the named files first. A new branch with files is checked out. Supply a runId to require a passing run.',
    inputSchema: { branch: line, files: z.array(line).default([]), message: line.optional(), runId: runId.optional() },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
}, async ({ branch, files, message, runId }) => {
    if (runId && checkReport(runId).status !== 'passed') throw new Error('Run has not passed: ' + runId);
    return respond(pushBranch(branch, files, message));
});

server.connect(new StdioServerTransport()).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
