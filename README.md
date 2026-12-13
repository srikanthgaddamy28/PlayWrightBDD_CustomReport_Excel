# OrangeHRM BDD tests

The scenarios in [orangeHRM.feature](tests/features/orangeHRM.feature) each run in an isolated browser context. Cases `@TC0001` through `@TC0010` cover the OrangeHRM web interface. Cases `@TC0011` and `@TC0012` exercise the Job Titles API.

## Run cases

Install the project dependencies and the default browser once.

```sh
npm ci
npx playwright install chromium
```

`npm ci` generates the scenarios in `.features-gen/` for VS Code’s Playwright Test Explorer. After editing a feature or step definition, run `npm run prepare` to refresh Test Explorer. To check what it can discover, run `npx playwright test --project chromium --list`.

Edit `TEST_CASES` and `WORKERS` in [test-runner.ts](test-runner.ts) to change the default selection and concurrency. The supplied settings run all twelve cases in headless Chromium with three workers.

```sh
npm test
npm test -- --case @TC0008
npm test -- --case @TC0001,@TC0010 --workers 2
npm test -- --list
```

Use `npm test -- --excel` to select cases from [the Excel selector](tests/runner-config/run-selector.xlsx). Set the `run` cell to `yes` for each desired row. An empty selection or an unknown case ID exits with an error.

The optional browser name comes first. For example, after installing Firefox with `npx playwright install firefox`, use `npm test -- firefox --case @TC0001 --headed`.

## Local MCP server

Run `npm ci` and `npx playwright install chromium` from the project root. In VS Code, open `.vscode/mcp.json` and start **orangehrm**. Other MCP clients can launch `npm run --silent mcp` over stdio with the repository as the working directory. The server uses the same OrangeHRM environment variables and Git credentials as the runner and Git CLI.

| Tool | Example arguments | Result |
| --- | --- | --- |
| `inspect_suite` | `{}` | Lists case IDs, titles, available steps and the next ID. |
| `create_test` | `{"caseId":"@TC0013","title":"Return to login after signing out","steps":["Given I am signed in to OrangeHRM","When I sign out using the account menu","Then I should be back on the login page"]}` | Validates the scenario with the BDD generator and writes its feature file under `tests/features/cases/`. |
| `run_tests` | `{"caseIds":["@TC0011","@TC0013"],"browser":"chromium","workers":2}` | Starts a background run and returns its run ID. Set `workers` to 1 for serial execution or omit `caseIds` for the default suite. |
| `check_report` | `{"runId":"<returned run ID>"}` | Reports progress or final counts, case outcomes, errors, and evidence paths. Repeat while the status is `running`. |
| `push_branch` | `{"branch":"feature/login-check","files":["tests/features/cases/TC0013.feature"],"message":"Cover return to login","runId":"<returned run ID>"}` | Checks the supplied run passed, commits the named files, and pushes to `origin` using a normal Git push. |

Newly created scenarios join the default runner selection and can also run individually by ID. Add a row to the Excel selector to include a new case in an Excel-selected run. Run `npm run prepare` to refresh Test Explorer after creation.

For a new destination branch, `push_branch` creates it from the current HEAD and checks it out when committing files. To commit to an existing branch, check it out first. Omit `files` to push a local branch’s existing commits. The optional `runId` checks that run’s recorded result. A rejected push leaves the local commit available to retry.

## API tests

Run both API cases in parallel with `npm test -- --case @TC0011,@TC0012 --workers 2`. In GitHub Actions, use the same case IDs in parallel mode or enter either ID in single mode.

- `@TC0011` requests two job titles and checks the page size against the reported total, positive unique IDs, and nonblank titles.
- `@TC0012` takes an ID from the live list, requests that record, and checks its ID and title against the list entry.

The tests reuse the browser sign-in step. The [API client](tests/api/job-titles.api.ts) sends GET requests through Playwright’s `page.request`, which shares the signed-in session and configured base URL. The account needs read access to Job Titles and at least one active job title for the lookup. Each HTTP response is attached to the case in the HTML report with the request path and status. See [OrangeHRM’s Job Titles API reference](https://api-starter-orangehrm.readme.io/reference/list-all-job-titles).

## GitHub Actions

The [OrangeHRM tests workflow](.github/workflows/orangehrm.yml) runs the default cases on pushes to `main` and pull requests targeting `main`. It uses the public OrangeHRM demo, headless Chromium, and the parallel worker count in `test-runner.ts`. The demo runs without repository secrets.

Once the workflow and suite are on the default branch, open **Actions → OrangeHRM tests → Run workflow**.

- **parallel** runs the default selection when `case_ids` is blank. Enter tags such as `@TC0001,@TC0010` to run a subset.
- **single** requires one tag, such as `@TC0008`, and runs it with one worker.

Download the `OrangeHRM-<mode>-<run ID>-<attempt>` artifact from the workflow run summary. It contains that run’s HTML report, timestamped Word documents, screenshots, and videos, including available evidence from failed tests. To view the extracted report, run `npx playwright show-report <extracted-folder>/html`.

## Environment

The default target is the public OrangeHRM demo. To run against another OrangeHRM installation, set `ORANGEHRM_BASE_URL` to its origin and supply `ORANGEHRM_USERNAME` and `ORANGEHRM_PASSWORD` in the process environment. The account needs access to PIM, Leave, Directory and My Info. The directory search uses an employee provided by the target, so the directory must contain at least one employee.

## Reports

Each run prints its folder under `REPORT_DIR/OrangeHRM-<UTC timestamp>-<run ID>/`.

- `html/index.html` opens the Playwright report with results and attachments.
- `word/` contains a timestamped Word document for each case attempt. The filename includes the case ID and scenario name. Each screenshot has a step caption and capture time.
- `test-results/` contains each case’s video, PNG screenshots and PDF evidence.
- `bdd/specs/` contains the generated Playwright spec for the selected cases.

To serve a report, run `npx playwright show-report REPORT_DIR/<run-folder>/html`. To type-check the runner, fixtures, and steps, run `npx tsc --noEmit`.
