import { createBdd } from 'playwright-bdd';
import { test } from '../fixtures/orangehrm';

const { AfterStep } = createBdd(test);

AfterStep(async ({ page, evidence, $step }) => {
    await evidence.capture(page, $step.title);
});
