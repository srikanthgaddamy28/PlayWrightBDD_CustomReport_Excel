import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test } from '../fixtures/orangehrm';

const { Then } = createBdd(test);

Then('the Job Titles API should return the first page with a limit of {int}', async ({ jobTitlesApi }, limit: number) => {
    const { data, meta } = await jobTitlesApi.list(limit);
    expect(Array.isArray(data)).toBe(true);
    expect(Number.isInteger(meta.total)).toBe(true);
    expect(meta.total).toBeGreaterThanOrEqual(0);
    expect(data).toHaveLength(Math.min(limit, meta.total));
    for (const job of data) {
        expect(Number.isInteger(job.id)).toBe(true);
        expect(job.id).toBeGreaterThan(0);
        expect(job.title).toMatch(/\S/);
    }
    expect(new Set(data.map(job => job.id)).size).toBe(data.length);
});

Then('looking up a listed job title by ID should return its ID and title', async ({ jobTitlesApi }) => {
    const listing = await jobTitlesApi.list(1);
    expect(listing.data, 'The lookup needs one existing job title').toHaveLength(1);
    const [listed] = listing.data;
    expect(Number.isInteger(listed.id)).toBe(true);
    expect(listed.id).toBeGreaterThan(0);
    expect(listed.title).toMatch(/\S/);
    const detail = await jobTitlesApi.getById(listed.id);
    expect(detail.data).toMatchObject({ id: listed.id, title: listed.title });
});
