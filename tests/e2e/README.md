# Talentry browser E2E tests (pytest + Selenium + Allure)

These tests are Selenium browser-level checks for the Chapter 6 test cases. They need a disposable local/test environment and pre-seeded test records. They must not be run against production or shared data because some application actions can change state.

## Setup

```powershell
cd tests/e2e
python -m venv .venv
.venv\Scripts\Activate.ps1
.venv\Scripts\activate.bat
pip install -r requirements.txt
```

Install Google Chrome and a compatible ChromeDriver. Selenium Manager may resolve the driver automatically when network access is available.

Set the frontend base URL and disposable account credentials:

```powershell
$env:TALENTRY_BASE_URL = 'http://localhost:5173'
$env:STUDENT_EMAIL = 'student@skillforce.test'
$env:STUDENT_PASSWORD = 'password'
$env:COMPANY_EMAIL = 'company@skillforce.test'
$env:COMPANY_PASSWORD = 'password'
$env:SELENIUM_HEADLESS = 'true'
```

Set record IDs only for cases whose prerequisites are present, for example `E2E_OPEN_JOB_ID`, `E2E_COMPANY_APPLICATION_ID`, `E2E_TM_APPLICATION_ID`, and `E2E_TASK_ID`. Cases with missing IDs are reported as skipped, not passed. Use a dedicated database and accounts; never put real credentials in this file or commit them.

## Run

```powershell
pytest -v --alluredir allure-results --clean-alluredir
allure open report
```

The suite contains TC-01 to TC-20. Tests that rely on existing jobs, applications, assessments or tasks require corresponding environment variables and correctly prepared records. Some checks verify that a workflow is available rather than mutating records, so destructive state transitions (such as hiring) should be verified in a separately resettable test dataset before adding an actual click/submit assertion.
