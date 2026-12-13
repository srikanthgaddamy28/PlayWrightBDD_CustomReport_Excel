import * as path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';
import { featurePatterns } from './tests/runner-config/cases';

const runDir = process.env.BDD_RUN_DIR;
const reportDir = runDir ?? path.resolve('REPORT_DIR', 'direct');
const draftFeature = process.env.BDD_DRAFT_FEATURE;
const testDir = defineBddConfig({
    features: draftFeature ?? featurePatterns,
    featuresRoot: draftFeature ? path.dirname(draftFeature) : 'tests/features',
    outputDir: runDir ? path.join(runDir, 'bdd/specs') : '.features-gen',
    steps: ['tests/fixtures/orangehrm.ts', 'tests/step-definitions/**/*.ts'],
    tags: process.env.BDD_TAGS,
});

export default defineConfig({
    testDir,
    outputDir: path.join(reportDir, 'test-results'),
    fullyParallel: true,
    workers: 3,
    timeout: 90_000,
    expect: { timeout: 20_000 },
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    reporter: [
        ['list'],
        ['json', { outputFile: path.join(reportDir, 'results.json') }],
        ['html', { outputFolder: path.join(reportDir, 'html'), open: 'never' }],
    ],
    use: {
        baseURL: process.env.ORANGEHRM_BASE_URL ?? 'https://opensource-demo.orangehrmlive.com',
        trace: 'on-first-retry',
        ignoreHTTPSErrors: true,
        screenshot: 'only-on-failure',
        video: 'on',
        headless: true,
        actionTimeout: 20_000,
        navigationTimeout: 30_000,
    },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
        { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    ],
});
