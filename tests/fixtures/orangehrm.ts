import { test as base } from 'playwright-bdd';
import { ScreenshotTaker } from '../common-utils/screenshot-taker';

export const test = base.extend<{ evidence: ScreenshotTaker }>({
    evidence: async ({ page }, use, info) => {
        const evidence = new ScreenshotTaker(info);
        try {
            await use(evidence);
        } finally {
            await evidence.finish(page);
        }
    },
});
