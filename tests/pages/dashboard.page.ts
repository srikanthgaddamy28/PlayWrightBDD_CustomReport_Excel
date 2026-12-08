import { expect, Page } from '@playwright/test';

export class DashboardPage {
    constructor(private readonly page: Page) {}

    get menu() {
        return this.page.getByRole('navigation', { name: 'Sidepanel' });
    }

    async openModule(name: string) {
        const headings: Record<string, string> = {
            PIM: 'Employee Information', Leave: 'Leave List', Directory: 'Directory', 'My Info': 'Personal Details',
        };
        if (!headings[name]) throw new Error('Unknown OrangeHRM module: ' + name);
        await this.menu.getByRole('link', { name, exact: true }).click();
        const content = this.page.locator('.oxd-layout-context');
        await expect(content.getByRole('heading', { name: headings[name], exact: true })).toBeVisible();
    }

    async logout() {
        await this.page.locator('.oxd-userdropdown-tab').click();
        await this.page.getByRole('menuitem', { name: 'Logout' }).click();
    }
}
