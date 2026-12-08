import { expect, Page } from '@playwright/test';

export class OrangeHRMLoginPage {
    constructor(private readonly page: Page) {}

    async open() {
        await this.page.goto('/web/index.php/auth/login', { waitUntil: 'domcontentloaded' });
        await this.expectLoaded();
    }

    async expectLoaded() {
        await expect(this.page).toHaveURL(/\/auth\/login(?:[?#].*)?$/);
        await expect(this.page.getByRole('heading', { name: 'Login', exact: true })).toBeVisible();
    }

    async signIn(username: string, password: string) {
        await this.page.getByPlaceholder('Username').fill(username);
        await this.page.getByPlaceholder('Password').fill(password);
        await this.submit();
    }

    async submit() {
        await this.page.getByRole('button', { name: 'Login', exact: true }).click();
    }

    async signInAsConfiguredUser() {
        await this.signIn(process.env.ORANGEHRM_USERNAME ?? 'Admin', process.env.ORANGEHRM_PASSWORD ?? 'admin123');
        await expect(this.page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
    }
}
