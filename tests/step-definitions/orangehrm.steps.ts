import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test } from '../fixtures/orangehrm';
import { DashboardPage } from '../pages/dashboard.page';
import { OrangeHRMLoginPage } from '../pages/login.page';

const { Given, When, Then } = createBdd(test);

Given('I open the OrangeHRM login page', async ({ page }) => {
    await new OrangeHRMLoginPage(page).open();
});

When('I sign in with the configured account', async ({ page }) => {
    await new OrangeHRMLoginPage(page).signInAsConfiguredUser();
});

Then('I should see the authenticated dashboard', async ({ page }) => {
    await expect(page).toHaveURL(/\/dashboard\/index$/);
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
    await expect(page.locator('.oxd-userdropdown-tab')).toBeVisible();
});

Given('I am signed in to OrangeHRM', async ({ page }) => {
    const login = new OrangeHRMLoginPage(page);
    await login.open();
    await login.signInAsConfiguredUser();
});

When('I submit invalid credentials', async ({ page }) => {
    await new OrangeHRMLoginPage(page).signIn('invalid-orangehrm-user', 'invalid-demo-password');
    await expect(page.getByRole('alert')).toBeVisible();
});

Then('the login form should report invalid credentials', async ({ page }) => {
    await expect(page.getByRole('alert')).toContainText('Invalid credentials');
    await new OrangeHRMLoginPage(page).expectLoaded();
});

When('I submit the empty login form', async ({ page }) => {
    await new OrangeHRMLoginPage(page).submit();
});

Then('the username and password should each be marked required', async ({ page }) => {
    for (const name of ['Username', 'Password']) {
        const field = page.locator('.oxd-input-group').filter({ has: page.getByPlaceholder(name) });
        await expect(field.getByText('Required', { exact: true })).toBeVisible();
    }
});

When('I open the password reset form', async ({ page }) => {
    await page.getByText('Forgot your password?', { exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Reset Password' })).toBeVisible();
});

When('I cancel the password reset', async ({ page }) => {
    await page.getByRole('button', { name: 'Cancel' }).click();
    await new OrangeHRMLoginPage(page).expectLoaded();
});

Then('I should be back on the login page', async ({ page }) => {
    await new OrangeHRMLoginPage(page).expectLoaded();
    await expect(page.getByRole('button', { name: 'Login', exact: true })).toBeEnabled();
});

When('I filter the navigation menu by {string}', async ({ page }, term: string) => {
    await new DashboardPage(page).menu.getByPlaceholder('Search').fill(term);
});

Then('the menu should contain only {string}', async ({ page }, name: string) => {
    await expect(new DashboardPage(page).menu.getByRole('list').getByRole('link')).toHaveText([name]);
});

When('I clear the navigation filter', async ({ page }) => {
    await new DashboardPage(page).menu.getByPlaceholder('Search').clear();
});

Then('the menu should show Leave and PIM again', async ({ page }) => {
    const menu = new DashboardPage(page).menu;
    for (const name of ['Leave', 'PIM']) {
        await expect(menu.getByRole('link', { name, exact: true })).toBeVisible();
    }
});

When('I open {string} from the navigation menu', async ({ page }, name: string) => {
    await new DashboardPage(page).openModule(name);
});

When('I search the employee list for an unused ID', async ({ page }) => {
    const field = page.locator('.oxd-input-group').filter({ has: page.getByText('Employee Id', { exact: true }) });
    await field.getByRole('textbox').fill('PW' + randomUUID().slice(0, 8));
    // The initial employee list can overwrite a faster search response.
    await expect(page.locator('.oxd-table-loader')).toBeHidden();
    await page.getByRole('button', { name: 'Search' }).click();
});

Then('the employee list should report no matching records', async ({ page }) => {
    await expect(page.getByText('No Records Found', { exact: true }).first()).toBeVisible();
    await expect(page.locator('.oxd-table-body .oxd-table-row')).toHaveCount(0);
});

Then('the leave list should offer date and status filters', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Leave List', exact: true })).toBeVisible();
    for (const label of ['From Date', 'To Date', 'Show Leave with Status']) {
        const field = page.locator('.oxd-input-group').filter({ has: page.locator('label').filter({ hasText: label }) });
        await expect(field.locator('input, .oxd-select-text').first()).toBeVisible();
    }
});

When('I select an employee from the directory suggestions', async ({ page }) => {
    const employee = await page.locator('.orangehrm-directory-card-header').first().innerText();
    const firstName = employee.trim().split(/\s+/)[0];
    const input = page.getByPlaceholder('Type for hints...');
    await input.fill(firstName);
    const option = page.getByRole('option').filter({ hasText: firstName }).first();
    const selectedName = (await option.innerText()).trim();
    await option.click();
    await expect(input).toHaveValue(selectedName);
});

When('I reset the directory filters', async ({ page }) => {
    await page.getByRole('button', { name: 'Reset' }).click();
});

Then('the directory employee filter should be empty', async ({ page }) => {
    await expect(page.getByPlaceholder('Type for hints...')).toHaveValue('');
    await expect(page.locator('.orangehrm-directory-card-header').first()).toBeVisible();
});

Then('my personal details should show first and last name fields', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible();
    await expect(page.getByPlaceholder('First Name')).toHaveValue(/\S+/);
    await expect(page.getByPlaceholder('Last Name')).toHaveValue(/\S+/);
    await expect(page.locator('.oxd-form-loader')).toHaveCount(0);
});

When('I sign out using the account menu', async ({ page }) => {
    await new DashboardPage(page).logout();
    await new OrangeHRMLoginPage(page).expectLoaded();
});
