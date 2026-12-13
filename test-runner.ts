import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as XLSX from 'xlsx';
import { mainFeature, readCases } from './tests/runner-config/cases';

// Edit this list to choose the default cases. Each ID runs one OrangeHRM scenario.
const TEST_CASES = [
    '@TC0001', // Sign in
    '@TC0002', // Invalid credentials
    '@TC0003', // Required login fields
    '@TC0004', // Cancel a password reset
    '@TC0005', // Filter navigation
    '@TC0006', // Search for an unknown employee
    '@TC0007', // Leave list filters
    '@TC0008', // Reset directory search
    '@TC0009', // View personal details
    '@TC0010', // Sign out
    '@TC0011', // Job Titles API list
    '@TC0012', // Job Titles API lookup by ID
];
const WORKERS = 3;

function excelSelection(): string[] {
    const workbook = XLSX.readFile('tests/runner-config/run-selector.xlsx');
    const sheet = workbook.Sheets.RunSelector;
    if (!sheet) throw new Error('The selector workbook needs a RunSelector sheet.');
    return XLSX.utils.sheet_to_json<{ tag: string; run: string }>(sheet)
        .filter(row => /^(yes|y|true)$/i.test(String(row.run).trim()))
        .map(row => row.tag);
}

function run() {
    process.chdir(__dirname);
    const args = process.argv.slice(2);
    const browser = args[0] && !args[0].startsWith('-') ? args.shift()! : 'chromium';
    const cliCases: string[] = [];
    const playwrightArgs: string[] = [];
    let useExcel = false;
    for (let index = 0; index < args.length; index++) {
        const arg = args[index];
        if (arg === '--excel') {
            useExcel = true;
        } else if (arg === '--case' || arg.startsWith('--case=')) {
            const value = arg === '--case' ? args[++index] : arg.slice('--case='.length);
            if (!value || value.startsWith('-')) throw new Error('Pass a case ID after --case, for example @TC0001.');
            cliCases.push(...value.split(','));
        } else {
            playwrightArgs.push(arg);
        }
    }
    if (useExcel && cliCases.length) throw new Error('Choose either --case or --excel.');
    const declared = readCases();
    const defaultCases = [...TEST_CASES, ...declared.filter(c => c.file !== mainFeature).map(c => c.id)];
    const selection = useExcel ? excelSelection() : cliCases.length ? cliCases : defaultCases;
    const cases = [...new Set(selection.map(id => String(id).trim()))];
    if (!cases.length) throw new Error('Select at least one OrangeHRM case.');
    for (const id of cases) {
        if (declared.filter(c => c.id === id).length !== 1) {
            throw new Error('Expected exactly one OrangeHRM scenario tagged ' + id);
        }
    }

    const reportRoot = path.resolve('REPORT_DIR');
    fs.mkdirSync(reportRoot, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const runDir = fs.mkdtempSync(path.join(reportRoot, 'OrangeHRM-' + stamp + '-'));
    const writeStatus = (status: string) => {
        const file = path.join(runDir, 'run.json');
        fs.writeFileSync(file + '.tmp', JSON.stringify({ status, cases, browser, pid: process.pid }));
        fs.renameSync(file + '.tmp', file);
    };
    writeStatus('running');
    // A local MCP client can disconnect after receiving the run ID.
    const background = typeof process.send === 'function';
    if (background) process.send({ runId: path.basename(runDir) }, () => {
        if (process.connected) process.disconnect();
    });
    if (process.env.GITHUB_OUTPUT) {
        fs.appendFileSync(process.env.GITHUB_OUTPUT, `report_dir=${runDir}\n`);
    }
    const env = { ...process.env, BDD_RUN_DIR: runDir, BDD_TAGS: cases.join(' or ') };
    console.log('OrangeHRM cases: ' + cases.join(', '));
    console.log('Run folder: ' + runDir);
    const bddPackage = require.resolve('playwright-bdd/package.json');
    const commands = [
        [path.resolve(path.dirname(bddPackage), require(bddPackage).bin.bddgen)],
        [require.resolve('@playwright/test/cli'), 'test', '--project', browser, '--workers', String(WORKERS), ...playwrightArgs],
    ];
    const log = background ? fs.openSync(path.join(runDir, 'execution.log'), 'a') : undefined;
    try {
        for (const command of commands) {
            const result = spawnSync(process.execPath, command, {
                env, stdio: background ? ['ignore', log, log] : 'inherit',
            });
            if (result.error) throw result.error;
            if (result.status !== 0) {
                process.exitCode = result.status ?? 1;
                writeStatus('failed');
                return;
            }
        }
        writeStatus(playwrightArgs.includes('--list') ? 'listed' : 'passed');
    } catch (error) {
        writeStatus('failed');
        throw error;
    } finally {
        if (log !== undefined) fs.closeSync(log);
    }
}

try {
    run();
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
}
