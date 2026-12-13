import * as fs from 'node:fs';
import * as path from 'node:path';

export const mainFeature = 'tests/features/orangeHRM.feature';
export const caseDirectory = 'tests/features/cases';
export const featurePatterns = [mainFeature, caseDirectory + '/TC*.feature'];

export function readCases() {
    const files = fs.existsSync(caseDirectory)
        ? fs.readdirSync(caseDirectory).filter(name => /^TC.*\.feature$/.test(name)).sort()
            .map(name => path.join(caseDirectory, name))
        : [];
    return [mainFeature, ...files].flatMap(file => {
        const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
        let tags: string[] = [];
        const cases: { id: string; title: string; file: string }[] = [];
        for (const raw of lines) {
            const line = raw.trim();
            if (!line || line.startsWith('#')) continue;
            if (line.startsWith('@')) {
                tags.push(...line.split(/\s+/));
                continue;
            }
            const scenario = /^(?:Scenario(?: Outline| Template)?|Example):\s*(.*)$/.exec(line);
            if (scenario) {
                for (const id of tags.filter(tag => /^@TC\d+$/.test(tag))) {
                    cases.push({ id, title: scenario[1], file });
                }
            }
            tags = [];
        }
        return cases;
    });
}
