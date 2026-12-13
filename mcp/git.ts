import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

function git(...args: string[]) {
    return execFileSync('git', ['--literal-pathspecs', ...args], {
        encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        timeout: 60_000,
    }).trim();
}

export function pushBranch(branch: string, files: string[], message?: string) {
    // Validate a literal branch name, including before passing it to switch.
    if (branch.startsWith('-') || git('check-ref-format', '--branch', branch) !== branch) {
        throw new Error('Invalid literal branch name.');
    }
    const current = git('branch', '--show-current');
    if (!current) throw new Error('Check out a local branch before publishing.');
    const localRef = 'refs/heads/' + branch;
    const exists = git('for-each-ref', '--format=%(refname)', localRef).split('\n').includes(localRef);
    if (files.length && !message?.trim()) throw new Error('A commit message is required for selected files.');
    if (files.length && exists && current !== branch) {
        throw new Error('Check out ' + branch + ' to commit working-tree files to that existing branch.');
    }
    for (const file of files) {
        if (path.isAbsolute(file) || file.includes('\\') || file.split('/').some(s =>
            !s || ['.', '..', '.git', 'node_modules', 'REPORT_DIR', '.features-gen'].includes(s))) {
            throw new Error('Provide an individual repository source file: ' + file);
        }
        if (fs.existsSync(file)) {
            if (!fs.lstatSync(file).isFile() || !fs.realpathSync(file).startsWith(fs.realpathSync('.') + path.sep)) {
                throw new Error('Expected a project file: ' + file);
            }
        } else {
            git('ls-files', '--error-unmatch', '--', file); // Allow an explicitly selected deletion.
        }
    }
    if (!exists) {
        if (files.length) git('switch', '-c', branch);
        else git('branch', branch, 'HEAD');
    }
    if (files.length) {
        // --only leaves unrelated staged work out of the commit. A retry can push the existing commit.
        git('add', '--', ...files);
        if (git('diff', '--cached', '--name-only', 'HEAD', '--', ...files)) {
            git('commit', '--only', '-m', message, '--', ...files);
        }
    }
    const commit = git('rev-parse', localRef);
    git('push', 'origin', commit + ':' + localRef);
    return { remote: 'origin', branch, commit };
}
