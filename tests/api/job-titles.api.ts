import { expect, type APIRequestContext, type TestInfo } from '@playwright/test';

type JobTitle = { id: number; title: string };
const jobTitlesPath = '/web/index.php/api/v2/admin/job-titles';

export class JobTitlesApi {
    constructor(private readonly request: APIRequestContext, private readonly info: TestInfo) {}

    list(limit: number) {
        return this.getJson<{ data: JobTitle[]; meta: { total: number } }>(jobTitlesPath, { limit });
    }

    getById(id: number) {
        return this.getJson<{ data: JobTitle }>(jobTitlesPath + '/' + id);
    }

    private async getJson<T>(path: string, params?: Record<string, number>): Promise<T> {
        const response = await this.request.get(path, {
            params, headers: { Accept: 'application/json' }, maxRedirects: 0,
        });
        const url = new URL(response.url());
        const status = response.status();
        const label = 'GET ' + url.pathname + url.search + ' (HTTP ' + status + ')';
        const contentType = response.headers()['content-type'] ?? '';
        await this.info.attach(label, {
            body: await response.body(),
            contentType: contentType.split(';')[0] || 'text/plain',
        });
        expect(status, label).toBe(200);
        expect(contentType, label).toMatch(/^application\/json\b/i);
        return response.json();
    }
}
