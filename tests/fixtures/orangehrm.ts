import { test as base } from 'playwright-bdd';
import { JobTitlesApi } from '../api/job-titles.api';
import { ScreenshotTaker } from '../common-utils/screenshot-taker';

export const test = base.extend<{ evidence: ScreenshotTaker; jobTitlesApi: JobTitlesApi }>({
    jobTitlesApi: async ({ page }, use, info) => {
        await use(new JobTitlesApi(page.request, info));
    },
    evidence: async ({ page }, use, info) => {
        const evidence = new ScreenshotTaker(info);
        try {
            await use(evidence);
        } finally {
            await evidence.finish(page);
        }
    },
});
