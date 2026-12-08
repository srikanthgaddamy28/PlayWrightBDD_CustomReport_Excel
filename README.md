# OrangeHRM BDD tests

The ten scenarios in [orangeHRM.feature](tests/features/orangeHRM.feature) each have a unique case ID from `@TC0001` through `@TC0010`. Each scenario starts in its own browser context and can run independently. The suite covers sign-in, login validation, password-reset cancellation, navigation, employee search, leave filters, directory search, personal details, and sign-out.

## Run cases

Install the project dependencies and the default browser once.

```sh
npm ci
npx playwright install chromium
```

Edit `TEST_CASES` and `WORKERS` in [test-runner.ts](test-runner.ts) to change the default selection and concurrency. The supplied settings run all ten cases in headless Chromium with three workers.

```sh
npm test
npm test -- --case @TC0008
npm test -- --case @TC0001,@TC0010 --workers 2
npm test -- --list
```

Use `npm test -- --excel` to select cases from [the Excel selector](tests/runner-config/run-selector.xlsx). Set the `run` cell to `yes` for each desired row. An empty selection or an unknown case ID exits with an error.

The optional browser name comes first. For example, after installing Firefox with `npx playwright install firefox`, use `npm test -- firefox --case @TC0001 --headed`.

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
