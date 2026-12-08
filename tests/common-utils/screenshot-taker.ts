import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import type { Page, TestInfo } from '@playwright/test';
import { Document, HeadingLevel, ImageRun, Packer, Paragraph, TextRun } from 'docx';
import imageSize from 'image-size';
import { PdfEvidenceGenerator } from './pdf-evidence-generator';

type Capture = { label: string; time: string; file: string };

export class ScreenshotTaker {
    private readonly captures: Capture[] = [];
    private readonly pdf: PdfEvidenceGenerator;
    private readonly started = new Date().toISOString();
    private readonly title: string;

    constructor(private readonly info: TestInfo) {
        this.pdf = new PdfEvidenceGenerator(info);
        const caseTag = info.tags.find(tag => /^@TC\d+$/.test(tag));
        this.title = [caseTag?.slice(1), info.title].filter(Boolean).join(' ');
    }

    async capture(page: Page, label: string) {
        const time = new Date().toISOString();
        const file = this.info.outputPath('step-' + (this.captures.length + 1) + '.png');
        await page.screenshot({ path: file });
        this.captures.push({ label, time, file });
        this.pdf.addEvidenceStep(label, file);
    }

    async finish(page: Page) {
        try {
            if (!page.isClosed() && (!this.captures.length || this.info.status !== 'passed')) {
                await this.capture(page, 'Final browser state');
            }
        } finally {
            await this.writeWord();
            const last = this.captures[this.captures.length - 1];
            if (last) await this.info.attach('Final screenshot', { path: last.file, contentType: 'image/png' });
            await this.pdf.generateAndAttach();
        }
    }

    private async writeWord() {
        const children = [
            new Paragraph({ text: this.title, heading: HeadingLevel.TITLE }),
            new Paragraph({
                text: [this.info.project.name, this.info.status, this.started].join('   |   '),
                spacing: { after: 180 },
            }),
        ];
        for (const [index, capture] of this.captures.entries()) {
            const data = await fs.readFile(capture.file);
            const { width, height } = imageSize(data);
            const scale = Math.min(660 / width, 365 / height, 1);
            children.push(new Paragraph({
                pageBreakBefore: index > 0 && index % 2 === 0,
                keepNext: true, spacing: { before: 100, after: 40 },
                children: [new TextRun({ text: (index + 1) + '. ' + capture.label, bold: true })],
            }), new Paragraph({
                text: capture.time, keepNext: true, spacing: { after: 60 },
            }), new Paragraph({
                children: [new ImageRun({
                    type: 'png', data,
                    transformation: { width: Math.round(width * scale), height: Math.round(height * scale) },
                    altText: { title: capture.label, name: 'Screenshot ' + (index + 1), description: capture.label },
                })],
            }));
        }
        if (!this.captures.length) children.push(new Paragraph('No browser screenshot was available.'));
        const document = new Document({
            title: this.title,
            styles: { default: {
                document: { run: { font: 'Arial', size: 20 } },
                title: { run: { font: 'Arial', size: 34, bold: true, color: '000000' } },
            } },
            sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 900, right: 900 } } }, children }],
        });
        const slug = this.title.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 110);
        const id = createHash('sha256').update(this.info.testId).digest('hex').slice(0, 10);
        const name = [slug, this.started.replace(/[:.]/g, '-'), id,
            'r' + this.info.repeatEachIndex, 'a' + (this.info.retry + 1)].join('_') + '.docx';
        const folder = path.join(path.dirname(this.info.project.outputDir), 'word');
        await fs.mkdir(folder, { recursive: true });
        const file = path.join(folder, name);
        await fs.writeFile(file, await Packer.toBuffer(document));
        await this.info.attach(name, {
            path: file, contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
    }
}
