import datetime
import os
import time
import pytest
import allure
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.common.by import By
from dotenv import load_dotenv
import re
from selenium.common.exceptions import StaleElementReferenceException
from selenium.webdriver.support.ui import Select

from pathlib import Path

load_dotenv()
SCREENSHOT_DIR = Path(__file__).resolve().parent / "screenshots"
BASE_URL = os.getenv("TALENTRY_BASE_URL", "http://localhost:5173").rstrip("/")
WAIT_SECONDS = int(os.getenv("SELENIUM_WAIT_SECONDS", "15"))
HEADLESS = os.getenv("SELENIUM_HEADLESS", "true").lower() == "true"


def required_env(name):
    value = os.getenv(name)
    if not value:
        pytest.skip(f"Set {name} to a disposable test record before running this case")
    return value

@pytest.fixture
def driver():
  options = Options()
  if HEADLESS:
    options.add_argument("--headless=new")
  options.add_argument("--start-maximized")
  options.add_argument("--disable-dev-shm-usage")
  options.add_argument("--disable-features=PasswordLeakDetection")
  options.add_experimental_option(
      "prefs",
      {
          "credentials_enable_service": False,
          "profile.password_manager_enabled": False,
          "profile.password_manager_leak_detection": False,
      },
  )

  chrome_bin = os.getenv("CHROME_BINARY")
  if chrome_bin:
    options.binary_location = chrome_bin

  browser = webdriver.Chrome(options=options)
  browser.set_page_load_timeout(40)
  yield browser
  browser.quit()



class TalentryUI:
    def __init__(self, browser):
        self.browser = browser
        self.wait = WebDriverWait(browser, WAIT_SECONDS)

    def open(self, path):
        self.browser.get(f"{BASE_URL}{path}")
        return self

    def text(self, value):
        return self.wait.until(EC.visibility_of_element_located(
            (By.XPATH, f"//*[contains(normalize-space(.), {xpath_literal(value)})]")
        ))

    def login(self, role):
        with allure.step(f"Sign in as {role}"):
            email = required_env(f"{role.upper()}_EMAIL")
            password = required_env(f"{role.upper()}_PASSWORD")
            self.open("/login")

            self.wait.until(lambda d: d.get_cookie("XSRF-TOKEN") is not None)

            self.wait.until(EC.visibility_of_element_located((By.NAME, "email"))).send_keys(email)
            self.browser.find_element(By.NAME, "password").send_keys(password)
            self.browser.find_element(By.XPATH, "//button[normalize-space()='Sign In']").click()
            prefix = {"student": "/student", "company": "/company", "superadmin": "/admin"}[role]
            self.wait.until(lambda d: d.current_url.startswith(f"{BASE_URL}{prefix}"))
            return self

    def route(self, path, expected_text=None):
        with allure.step(f"Open {path}"):
            self.open(path)
            if expected_text:
                self.text(expected_text)
            return self

    def first_id_from_route(self, list_path, url_pattern):
        self.open(list_path)
        self.wait.until(EC.presence_of_all_elements_located((By.CSS_SELECTOR, "a[href]")))
        for link in self.browser.find_elements(By.CSS_SELECTOR, "a[href]"):
            href = link.get_attribute("href") or ""
            match = re.search(url_pattern, href)
            if match:
                return match.group(1)
        return None

    def get_job_id(self, env_name):
        val = os.getenv(env_name)
        if val:
            return val
        job_id = self.first_id_from_route("/student/jobs", r"/student/jobs/(\d+)")
        if not job_id:
            pytest.skip(f"No job found automatically for {env_name}")
        return job_id

    def get_company_app_id(self, env_name):
        val = os.getenv(env_name)
        if val:
            return val
        self.open("/company/applications")
        try:
            btn = WebDriverWait(
                self.browser,
                WAIT_SECONDS,
                ignored_exceptions=(StaleElementReferenceException,),
            ).until(
                EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'Review')]"))
            )
            btn.click()
            self.wait.until(lambda d: re.search(r"/company/applications/(\d+)", d.current_url))
            match = re.search(r"/company/applications/(\d+)", self.browser.current_url)
            if match:
                return match.group(1)
        except Exception:
            pass
        pytest.skip(f"No application found automatically for {env_name}")
    
    def get_task_id(self, env_name):
        val = os.getenv(env_name)
        if val:
            return val
        task_id = self.first_id_from_route("/student/tasks", r"/student/tasks/(\d+)")
        if not task_id:
            pytest.skip(f"No task found automatically for {env_name}")
        return task_id

    def click_apply_on_open_job(self):
        self.route("/student/jobs")
        open_card = self.wait.until(
            EC.element_to_be_clickable((
                By.XPATH,
                "//button[contains(@class, 'job-card')][.//span[contains(@class, 'job-card-status') and contains(@class, 'open')]]",
            ))
        )
        open_card.click()
        self.wait.until(lambda d: re.search(r"/student/jobs/\d+", d.current_url))

        btn = WebDriverWait(
            self.browser,
            WAIT_SECONDS,
            ignored_exceptions=(StaleElementReferenceException,),
        ).until(
            EC.element_to_be_clickable(
                (By.XPATH, "//button[normalize-space()='Apply' or normalize-space()='Apply Now' or normalize-space()='Apply for this job']")
            )
        )
        btn.click()


def xpath_literal(value):
    if "'" not in value:
        return f"'{value}'"
    if '"' not in value:
        return f'"{value}"'
    parts = value.split("'")
    return "concat(" + ", \"'\", ".join(f"'{part}'" for part in parts) + ")"


def ui(driver):
    return TalentryUI(driver)


@allure.epic("Talentry System Testing")
@allure.feature("Authentication and access control")
def test_case_01_student_can_sign_in(driver):
    """TC-01: An active student can sign in and reach the student workspace."""
    app=ui(driver).login("student")
    app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "div.card")))
    assert "/student" in driver.current_url

@allure.epic("Talentry System Testing")
@allure.feature("Authentication and access control")
def test_case_02_student_cannot_open_company_workspace(driver):
    """TC-02: Role-protected company routes do not expose company UI to a student."""
    app = ui(driver).login("student")
    app.open("/company/applications")
    WebDriverWait(driver, WAIT_SECONDS).until(lambda d: "/login" in d.current_url or "/student" in d.current_url)
    assert "/company/applications" not in driver.current_url

@allure.epic("Talentry System Testing")
@allure.feature("Job vacancy and application")
def test_case_03_student_can_browse_job_board(driver):
    """TC-03: Student job board renders vacancy content and supports search filtering."""
    app = ui(driver).login("student").route("/student/jobs")

    pagination_el = app.wait.until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, ".pagination span.text-muted"))
    )
    pagination_text = pagination_el.text
    match_total = re.search(r"of\s+(\d+)\s+records", pagination_text, re.IGNORECASE)
    assert match_total, f"Cannot parse total records from: {pagination_text}"
    initial_total = int(match_total.group(1))
    assert initial_total > 0, "Expected at least 1 job record"

    first_card_title_el = app.wait.until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, ".job-board-grid button.job-card h3"))
    )
    first_job_title = first_card_title_el.text.strip()
    assert first_job_title, "First job card title is empty"

    search_input = app.wait.until(EC.visibility_of_element_located((By.ID, "search")))
    search_input.clear()
    search_input.send_keys(first_job_title)
    search_input.submit()

    app.wait.until(
        lambda d: len(d.find_elements(By.CSS_SELECTOR, ".job-board-grid button.job-card")) == 1
    )
    filtered_cards = driver.find_elements(By.CSS_SELECTOR, ".job-board-grid button.job-card")
    assert len(filtered_cards) == 1, f"Expected 1 card after searching '{first_job_title}', got {len(filtered_cards)}"
    assert first_job_title.lower() in filtered_cards[0].text.lower()

@allure.epic("Talentry System Testing")
@allure.feature("Job vacancy and application")
def test_case_04_student_can_open_job_application_form(driver):
    """TC-04: Student can submit a job application and see it in My Applications."""
    app = ui(driver).login("student")
    app.route("/student/jobs")

    open_card = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//button[contains(@class, 'job-card')][.//span[contains(@class, 'job-card-status') and contains(@class, 'open')]]",
        ))
    )
    job_title = open_card.find_element(By.TAG_NAME, "h3").text.strip()
    assert job_title, "Open job card title is empty"
    open_card.click()
    app.wait.until(lambda d: re.search(r"/student/jobs/\d+", d.current_url))

    apply_btn = WebDriverWait(
        driver,
        WAIT_SECONDS,
        ignored_exceptions=(StaleElementReferenceException,),
    ).until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[normalize-space()='Apply' or normalize-space()='Apply Now' or normalize-space()='Apply for this job']")
        )
    )
    apply_btn.click()
    app.text("Apply for this job")
    app.text("Cover note (optional)")

    cover_note = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "textarea")))
    cover_note.clear()
    cover_note.send_keys("Automated E2E test application cover note.")

    submit_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[normalize-space()='Submit Application']"))
    )
    submit_btn.click()

    app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//div[contains(@class, 'modal-header')]//h2[normalize-space()='Application Submitted']"))
    )
    app.route("/student/applications")

    found = False
    all_titles = []
    while True:
        app.wait.until(EC.presence_of_all_elements_located((By.CSS_SELECTOR, "table.table tbody tr")))
        rows = driver.find_elements(By.CSS_SELECTOR, "table.table tbody tr")
        page_titles = []
        for row in rows:
            btns = row.find_elements(By.CSS_SELECTOR, "td:first-child button")
            if btns:
                page_titles.append(btns[0].text.strip())
            else:
                page_titles.append(row.find_element(By.CSS_SELECTOR, "td:first-child").text.strip())

        all_titles.extend(page_titles)
        if any(job_title.lower() == t.lower() or job_title.lower() in t.lower() for t in page_titles):
            found = True
            break

        next_btns = driver.find_elements(
            By.XPATH,
            "//div[contains(@class, 'pagination')]//button[contains(normalize-space(.), 'Next') and not(@disabled)]",
        )
        if not next_btns:
            break
        first_row_before = rows[0]
        next_btns[0].click()
        app.wait.until(EC.staleness_of(first_row_before))

    assert found, f"Expected '{job_title}' in My Applications table, found: {all_titles}"

@allure.epic("Talentry System Testing")
@allure.feature("Job vacancy and application")
def test_case_05_duplicate_application_is_not_submittable(driver):
    """TC-05: A student who already applied cannot create another application."""
    app = ui(driver).login("student")
    job_id = os.getenv("E2E_APPLIED_JOB_ID")
    if job_id:
        app.route(f"/student/jobs/{job_id}")
    else:
        app.route("/student/jobs")
        applied_card = app.wait.until(
            EC.element_to_be_clickable((
                By.XPATH,
                "//button[contains(@class, 'job-card')][.//span[contains(normalize-space(.), 'Applied')]]",
            ))
        )
        applied_card.click()
        app.wait.until(lambda d: re.search(r"/student/jobs/\d+", d.current_url))

    current_url = driver.current_url
    already_btn = app.wait.until(
        EC.presence_of_element_located((By.XPATH, "//button[normalize-space()='Already Applied']"))
    )
    assert not already_btn.is_enabled(), "Already Applied button should be disabled"
    assert app.text("Applied")
    assert not driver.find_elements(By.XPATH, "//button[normalize-space()='Apply' or normalize-space()='Apply Now' or normalize-space()='Apply for this job']")
    assert driver.current_url == current_url

@allure.epic("Talentry System Testing")
@allure.feature("Job vacancy and application")
def test_case_06_company_can_view_candidate_pool(driver):
    """TC-06: Company candidate pool displays only applicants for its own vacancies."""
    app = ui(driver).login("company").route("/company/applications")
    app.text("Candidate Talent Pool")

    rows = app.wait.until(
        EC.presence_of_all_elements_located((By.CSS_SELECTOR, "table.table tbody tr"))
    )
    assert len(rows) > 0, "Expected at least one applicant row"

    candidate_names = [
        el.text.strip()
        for el in driver.find_elements(By.CSS_SELECTOR, "table.table tbody tr td:first-child strong")
        if el.text.strip()
    ]
    assert len(candidate_names) > 0, "Expected candidate names to be displayed"

    select_el = app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//label[contains(., 'Job vacancy')]/following-sibling::select | //select[option[contains(., 'All Job Vacancies')]]"))
    )
    company_vacancies = {
        opt.text.strip().lower()
        for opt in select_el.find_elements(By.TAG_NAME, "option")
        if opt.text.strip() and "all job vacancies" not in opt.text.strip().lower()
    }
    assert company_vacancies, "Expected company job vacancies in filter dropdown"

    displayed_groups = [
        el.text.strip().lower()
        for el in driver.find_elements(
            By.XPATH,
            "//div[contains(@class, 'card')]//button[not(ancestor::table)]",
        )
        if el.text.strip()
        and "review" not in el.text.strip().lower()
        and "grouped by" not in el.text.strip().lower()
    ]
    assert displayed_groups, "Expected at least one vacancy group header"
    for group_text in displayed_groups:
        assert any(v in group_text for v in company_vacancies), (
            f"Unexpected vacancy group '{group_text}' not found in company vacancies: {company_vacancies}"
        )


@allure.epic("Talentry System Testing")
@allure.feature("Authentication and access control")
def test_case_07_company_data_isolation(driver):
    """TC-07: Company A cannot view or modify Company B's application by URL."""
    other_app_id = os.getenv("E2E_OTHER_COMPANY_APPLICATION_ID")
    if not other_app_id:
        pytest.skip("Set E2E_OTHER_COMPANY_APPLICATION_ID in .env to run TC-07")

    app = ui(driver).login("company")
    app.route(f"/company/applications/{other_app_id}")

    app.wait.until(
        lambda d: d.current_url.rstrip("/").endswith("/company/applications")
        or any(
            word in d.find_element(By.TAG_NAME, "body").text.lower()
            for word in ("not found", "forbidden", "unauthorized", "access denied", "unable to load", "error")
        )
    )

    body_text = driver.find_element(By.TAG_NAME, "body").text.lower()
    is_redirected = driver.current_url.rstrip("/").endswith("/company/applications")
    is_blocked = any(
        word in body_text
        for word in ("not found", "forbidden", "unauthorized", "access denied", "unable to load", "error")
    )

    assert is_redirected or is_blocked, (
        f"Company A should not access Company B's application {other_app_id}, url={driver.current_url}"
    )

@allure.epic("Talentry System Testing")
@allure.feature("Skill assessment and hiring")
def test_case_08_company_can_create_assessment_module(driver):
    """TC-08: Company can create a Video Criteria assessment module and see it in the module list."""
    app = ui(driver).login("company").route("/company/assessment-modules")
    app.text("My Assessment Modules")

    create_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[normalize-space()='+ Create Assessment Module']"))
    )
    create_btn.click()
    app.text("Create Assessment Module")

    video_criteria_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[contains(@class, 'auth-segment-btn') and normalize-space()='Video Criteria']"))
    )
    video_criteria_btn.click()

    module_name = f"E2E Module {int(time.time())}"
    name_input = app.wait.until(EC.visibility_of_element_located((By.ID, "name")))
    name_input.clear()
    name_input.send_keys(module_name)

    instruction_input = app.wait.until(EC.visibility_of_element_located((By.ID, "instruction")))
    instruction_input.clear()
    instruction_input.send_keys("Demonstrate the required practical skill clearly in front of SkillCam.")

    submit_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'form-actions')]//button[@type='submit' and normalize-space()='Create Module']"))
    )
    submit_btn.click()

    app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//div[contains(@class, 'modal-header')]//h2[contains(normalize-space(.), 'Assessment Module Created!')]"))
    )

    view_modules_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[normalize-space()='View Modules']"))
    )
    view_modules_btn.click()

    app.wait.until(lambda d: "/company/assessment-modules" in d.current_url)
    WebDriverWait(
        driver,
        WAIT_SECONDS,
        ignored_exceptions=(StaleElementReferenceException,),
    ).until(
        lambda d: module_name in d.find_element(By.CSS_SELECTOR, "table.table tbody").text
    )
    first_row = app.wait.until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, "table.table tbody tr:first-child"))
    )
    assert module_name in first_row.text, f"Expected '{module_name}' in first row, got: {first_row.text}"

@allure.epic("Talentry System Testing")
@allure.feature("Skill assessment and hiring")
def test_case_09_video_ai_assessment_results(driver):
    """TC-09: Video AI assessment displays result status, score, AI takeaway, and timestamped observations."""
    app = ui(driver).login("company").route("/company/applications")
    app.text("Candidate Talent Pool")

    good_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//div[contains(@class, 'card')][.//button[contains(., 'Senior AI Analytics')]]//table[contains(@class, 'table')]//tbody//tr[contains(., 'student@skillforce.test')]",
        ))
    )
    good_row.click()
    app.wait.until(lambda d: re.search(r"/company/applications/\d+", d.current_url))

    app.text("Visual Skill Assessments")
    app.text("Score:")
    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "PASSED" in body_text or "FAILED" in body_text

    proof_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'View Visual Proof')]"))
    )
    proof_btn.click()

    modal = app.wait.until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, "div.modal.modal-lg[role='dialog']"))
    )
    modal_text = modal.text
    assert "Visual Proof: Good" in modal_text
    assert "Final Score:" in modal_text
    assert "AI Takeaway:" in modal_text
    assert "AI Timestamped Action Observations:" in modal_text
    video = modal.find_element(By.TAG_NAME, "video")
    app.wait.until(lambda d: d.execute_script("return arguments[0].readyState >= 2;", video))

@allure.epic("Talentry System Testing")
@allure.feature("Skill assessment and hiring")
def test_case_10_required_assessment_gate(driver):
    """TC-10: Hiring pipeline actions are blocked until the candidate submits the final assessment."""
    app = ui(driver).login("company").route("/company/applications")
    app.text("Candidate Talent Pool")

    good_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//div[contains(@class, 'card')][.//button[contains(., 'Senior AI Analytics')]]//table[contains(@class, 'table')]//tbody//tr[contains(., 'student@skillforce.test')]",
        ))
    )
    good_row.click()
    app.wait.until(lambda d: re.search(r"/company/applications/\d+", d.current_url))

    pipeline_heading = app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//h3[normalize-space()='Hiring Pipeline Progress Flow']"))
    )
    driver.execute_script("arguments[0].scrollIntoView({block: 'start'});", pipeline_heading)

    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "Awaiting Final Submission" in body_text
    assert "Pipeline actions are disabled until the final assessment is submitted." in body_text
    assert "Waiting for the candidate to submit their final assessment." in body_text
    assert "Available after final assessment submission" in body_text

    blocked_actions = driver.find_elements(
        By.XPATH,
        "//button[contains(normalize-space(.), 'Shortlist') or contains(normalize-space(.), 'Interview') or contains(normalize-space(.), 'Hire Candidate') or normalize-space(.)='Hire']",
    )
    assert not any(btn.is_enabled() for btn in blocked_actions), "Hiring pipeline actions should be disabled"
    
@allure.epic("Talentry System Testing")
@allure.feature("Skill assessment and hiring")
def test_case_11_assessment_scoring_calculation(driver):
    """TC-11: Assessment scoring calculation details and pass/fail status follow configured thresholds."""
    app = ui(driver).login("company").route("/company/applications")
    app.text("Candidate Talent Pool")

    good_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//div[contains(@class, 'card')][.//button[contains(., 'Senior AI Analytics')]]//table[contains(@class, 'table')]//tbody//tr[contains(., 'student@skillforce.test')]",
        ))
    )
    good_row.click()
    app.wait.until(lambda d: re.search(r"/company/applications/\d+", d.current_url))

    app.text("Candidate Overall SkillCam Match")
    calc_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'Calculation Details')]"))
    )
    calc_btn.click()

    modal = app.wait.until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, "div.modal[role='dialog']"))
    )
    modal_text = modal.text
    assert "100%" in modal_text or "Score" in modal_text
    assert "PASSED" in driver.find_element(By.TAG_NAME, "body").text

@allure.epic("Talentry System Testing")
@allure.feature("Skill assessment and hiring")
def test_case_12_company_reviews_candidate(driver):
    """TC-12: Company opens applicant details and reviews candidate profile, assessment outcome, and evidence."""
    app = ui(driver).login("company").route("/company/applications")
    app.text("Candidate Talent Pool")

    good_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//div[contains(@class, 'card')][.//button[contains(., 'Senior AI Analytics')]]//table[contains(@class, 'table')]//tbody//tr[contains(., 'student@skillforce.test')]",
        ))
    )
    good_row.click()
    app.wait.until(lambda d: re.search(r"/company/applications/\d+", d.current_url))

    app.text("Applicant Details")
    body_text = driver.find_element(By.TAG_NAME, "body").text
    assert "Demo Student 1" in body_text
    assert "student@skillforce.test" in body_text
    assert "CANDIDATE RESUME" in body_text
    assert "CANDIDATE OVERALL SKILLCAM MATCH" in body_text
    assert "Visual Skill Assessments" in body_text
    assert "PASSED" in body_text or "FAILED" in body_text
    assert "Score:" in body_text

    proof_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'View Visual Proof')]"))
    )
    proof_btn.click()

    modal = app.wait.until(
        EC.visibility_of_element_located((By.CSS_SELECTOR, "div.modal.modal-lg[role='dialog']"))
    )
    assert "Video Demonstration Snapshots:" in modal.text
    frames = modal.find_elements(By.CSS_SELECTOR, "img[alt^='Video Frame']")
    assert len(frames) >= 1

    app.wait.until(
        lambda d: all(
            d.execute_script("return arguments[0].complete && arguments[0].naturalWidth > 0;", img)
            for img in frames
        )
    )
    modal_body = modal.find_element(By.CSS_SELECTOR, "div.modal-body")
    driver.execute_script("arguments[0].scrollTop = arguments[0].scrollHeight;", modal_body)

@allure.epic("Talentry System Testing")
@allure.feature("Skill assessment and hiring")
def test_case_13_company_updates_application_status_and_student_notified(driver):
    """TC-13: Company can update a reviewable candidate's application stage."""
    app = ui(driver).login("company").route("/company/applications")
    app.text("Candidate Talent Pool")

    student2_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//div[contains(@class, 'card')][.//button[contains(., 'Senior AI Analytics')]]//table[contains(@class, 'table')]//tbody//tr[contains(., 'student2@skillforce.test')]",
        ))
    )
    student2_row.click()
    app.wait.until(lambda d: re.search(r"/company/applications/\d+", d.current_url))

    pipeline_heading = app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//h3[normalize-space()='Hiring Pipeline Progress Flow']"))
    )
    driver.execute_script("arguments[0].scrollIntoView({block: 'start'});", pipeline_heading)

    if driver.find_elements(By.XPATH, "//button[contains(normalize-space(.), 'Schedule Interview')]"):
        app.wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'Put on Hold (KIV)')]"))
        ).click()
        app.wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'Confirm & Move to hold_kiv')]"))
        ).click()
        app.wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[normalize-space(.)='Return to Review']"))
        ).click()
        app.wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'Confirm & Move to pending')]"))
        ).click()

    shortlist_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'Move to Shortlisted')]"))
    )
    shortlist_btn.click()

    app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//div[contains(@class, 'modal')]//h2[contains(normalize-space(.), 'Confirm Pipeline Action: Move to SHORTLISTED')]"))
    )
    confirm_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[contains(normalize-space(.), 'Confirm & Move to shortlisted')]"))
    )
    confirm_btn.click()

    app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//button[contains(normalize-space(.), 'Schedule Interview (Next Step)')]"))
    )
    
    app.wait.until(
        EC.invisibility_of_element_located((By.CSS_SELECTOR, "div.modal-overlay"))
    )

    logout_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//aside[contains(@class, 'sidebar')]//*[self::button or self::a][contains(normalize-space(.), 'Logout')]"))
    )
    logout_btn.click()
    
    confirm_logout_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[contains(@class, 'btn-danger') and normalize-space(.)='Log Out']"))
    )
    confirm_logout_btn.click()

    app.wait.until(lambda d: "/login" in d.current_url)

    email_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email'], input[name='email']")))
    email_input.clear()
    email_input.send_keys("student2@skillforce.test")

    password_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='password'], input[name='password']")))
    password_input.clear()
    password_input.send_keys("password")

    app.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button[type='submit']"))).click()
    app.wait.until(lambda d: "/login" not in d.current_url)

    bell_btn = app.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button.bell")))
    bell_btn.click()

    notification_item = app.wait.until(
        EC.visibility_of_element_located((
            By.XPATH,
            "//div[contains(@class, 'notification-item')][.//div[contains(@class, 'notification-title') and normalize-space(.)='Shortlisted']]",
        ))
    )
    assert "You have been shortlisted for Senior AI Analytics at Demo Electrical Sdn Bhd." in notification_item.text

@allure.epic("Talentry System Testing")
@allure.feature("Skill assessment and hiring")
def test_case_14_hire_candidate_and_worker_profile_exists(driver):
    """TC-14: Hired application displays Hired stage and corresponding worker profile exists in Workers."""
    app = ui(driver).login("company").route("/company/applications")
    app.text("Candidate Talent Pool")

    hired_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//div[contains(@class, 'card')][.//button[contains(., 'Data Center Rack & Cabling Technician')]]//table[contains(@class, 'table')]//tbody//tr[contains(., 'student@skillforce.test')]",
        ))
    )
    assert "Hired" in hired_row.text
    hired_row.click()
    app.wait.until(lambda d: re.search(r"/company/applications/\d+", d.current_url))

    pipeline_heading = app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//h3[normalize-space()='Hiring Pipeline Progress Flow']"))
    )
    driver.execute_script("arguments[0].scrollIntoView({block: 'start'});", pipeline_heading)

    hired_stage = app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//div[contains(., '4. Hired') and contains(., 'Current Stage')]"))
    )
    assert "4. Hired" in hired_stage.text
    assert "Current Stage" in hired_stage.text

    workers_link = app.wait.until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, "a.sidebar-link[href='/company/workers']"))
    )
    workers_link.click()
    app.wait.until(lambda d: "/company/workers" in d.current_url)

    worker_row = app.wait.until(
        EC.visibility_of_element_located((
            By.XPATH,
            "//table[contains(@class, 'table')]//tbody//tr[contains(., 'Demo Student 1')]",
        ))
    )
    assert "Demo Student 1" in worker_row.text
    assert "Active" in worker_row.text

@allure.epic("Talentry System Testing")
@allure.feature("Workforce tasks and expenses")
def test_case_15_student_task_progress_and_company_review(driver):
    """TC-15: Company creates a task for worker, worker adds a progress log, and company verifies it in Task Reviews."""
    task_title = f"E2E Rack Check {int(time.time())}"
    log_caption = f"Completed initial inspection {int(time.time())}"

    app = ui(driver).login("company").route("/company/orders")
    order_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//table[contains(@class, 'table')]//tbody//tr[contains(., 'Cyberjaya Tier-3 Server Rack Commissioning')]",
        ))
    )
    order_row.click()
    app.wait.until(lambda d: "/company/orders/5" in d.current_url)

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), '+ Create Assignment')]"))
    ).click()
    app.wait.until(EC.visibility_of_element_located((By.ID, "worker_id")))

    Select(driver.find_element(By.ID, "worker_id")).select_by_value("1")
    driver.find_element(By.ID, "title").send_keys(task_title)
    driver.find_element(By.ID, "details").send_keys("Automated E2E assignment details")
    dispatch_date_input = driver.find_element(By.ID, "dispatch_date")
    driver.execute_script(
        "const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;"
        "setter.call(arguments[0], arguments[1]);"
        "arguments[0].dispatchEvent(new Event('input', { bubbles: true }));"
        "arguments[0].dispatchEvent(new Event('change', { bubbles: true }));",
        dispatch_date_input,
        "2027-01-29",
    )
    driver.find_element(By.ID, "dispatch_notes").send_keys("Proceed with initial check")

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[@type='submit' and normalize-space(.)='Create Assignment']"))
    ).click()
    app.wait.until(lambda d: "/company/orders/5" in d.current_url and "create" not in d.current_url)
    app.wait.until(
        EC.visibility_of_element_located((By.XPATH, f"//*[contains(., '{task_title}')]"))
    )

    logout_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//aside[contains(@class, 'sidebar')]//*[self::button or self::a][contains(normalize-space(.), 'Logout')]"))
    )
    logout_btn.click()
    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[contains(@class, 'btn-danger') and normalize-space(.)='Log Out']"))
    ).click()
    app.wait.until(lambda d: "/login" in d.current_url)

    email_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email'], input[name='email']")))
    email_input.clear()
    email_input.send_keys("student@skillforce.test")
    password_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='password'], input[name='password']")))
    password_input.clear()
    password_input.send_keys("password")
    app.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button[type='submit']"))).click()
    app.wait.until(lambda d: "/login" not in d.current_url)

    app.wait.until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, "a.sidebar-link[href='/student/tasks']"))
    ).click()
    app.wait.until(lambda d: "/student/tasks" in d.current_url)

    task_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            f"//table[contains(@class, 'table')]//tbody//tr[contains(., '{task_title}')]",
        ))
    )
    task_row.click()
    app.wait.until(lambda d: re.search(r"/student/tasks/\d+", d.current_url))

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[normalize-space(.)='Add Progress Logs']"))
    ).click()

    progress_input = app.wait.until(EC.visibility_of_element_located((By.ID, "progress")))
    progress_input.clear()
    progress_input.send_keys("50")
    driver.find_element(By.ID, "caption").send_keys(log_caption)
    driver.find_element(By.ID, "privateNote").send_keys("E2E private note")

    add_log_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[@type='submit' and normalize-space(.)='Add Log']"))
    )
    add_log_btn.click()
    app.wait.until(
        EC.visibility_of_element_located((By.XPATH, f"//*[contains(., '{log_caption}')]"))
    )

    overlay = driver.find_elements(By.XPATH, "//div[contains(@style, 'position: fixed') and contains(@style, 'z-index: 1000')]")
    if overlay:
        cancel_btn = driver.find_elements(By.XPATH, "//div[contains(@style, 'z-index: 1000')]//button[normalize-space(.)='Cancel']")
        if cancel_btn:
            cancel_btn[0].click()
        app.wait.until(
            EC.invisibility_of_element_located((By.XPATH, "//div[contains(@style, 'position: fixed') and contains(@style, 'z-index: 1000')]"))
        )

    logout_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//aside[contains(@class, 'sidebar')]//*[self::button or self::a][contains(normalize-space(.), 'Logout')]"))
    )
    logout_btn.click()

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[contains(@class, 'btn-danger') and normalize-space(.)='Log Out']"))
    ).click()
    app.wait.until(lambda d: "/login" in d.current_url)

    email_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email'], input[name='email']")))
    email_input.clear()
    email_input.send_keys("company@skillforce.test")
    password_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='password'], input[name='password']")))
    password_input.clear()
    password_input.send_keys("password")
    app.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button[type='submit']"))).click()
    app.wait.until(lambda d: "/login" not in d.current_url)

    app.wait.until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, "a.sidebar-link[href='/company/reviews']"))
    ).click()
    app.wait.until(lambda d: "/company/reviews" in d.current_url)

    review_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            f"//table[contains(@class, 'table')]//tbody//tr[contains(., '{task_title}')]",
        ))
    )
    assert "In progress" in review_row.text
    assert "50%" in review_row.text
    review_row.click()

    app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//h2[normalize-space()='Progress Logs']"))
    )
    assert log_caption in driver.page_source
    assert "50%" in driver.page_source

@allure.epic("Talentry System Testing")
@allure.feature("Workforce tasks and expenses")
def test_case_16_expense_receipt_submission_and_payment(driver):
    """TC-16: Student uploads an expense receipt for the TC-15 task; Company approves, pays with proof, and verifies Payment History."""
    assets_dir = Path(__file__).resolve().parent / "assets"
    student_receipt_path = str(assets_dir / "StudentReceipt1.jpeg")
    company_proof_path = str(assets_dir / "CompanyReceipt1.jpeg")
    receipt_desc = f"E2E Breadboard & LED Components {int(time.time())}"

    app = ui(driver).login("student").route("/student/tasks")
    app.wait.until(lambda d: "/student/tasks" in d.current_url)

    task_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//table[contains(@class, 'table')]//tbody//tr[contains(., 'E2E Rack Check') and (contains(., 'In progress') or contains(., 'Assigned'))]",
        ))
    )
    task_title = task_row.find_elements(By.TAG_NAME, "td")[2].text.strip()
    task_row.click()
    app.wait.until(lambda d: re.search(r"/student/tasks/\d+", d.current_url))

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[normalize-space(.)='Submit Receipt']"))
    ).click()
    app.wait.until(EC.visibility_of_element_located((By.ID, "amount")))

    amount_input = driver.find_element(By.ID, "amount")
    amount_input.clear()
    amount_input.send_keys("28.50")

    expense_date_input = driver.find_element(By.ID, "expense_date")
    driver.execute_script(
        "const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;"
        "setter.call(arguments[0], arguments[1]);"
        "arguments[0].dispatchEvent(new Event('input', { bubbles: true }));"
        "arguments[0].dispatchEvent(new Event('change', { bubbles: true }));",
        expense_date_input,
        "2027-01-01",
    )

    driver.find_element(By.ID, "description").send_keys(receipt_desc)
    driver.find_element(By.ID, "receipt_file").send_keys(student_receipt_path)

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[@type='submit' and normalize-space(.)='Submit Receipt']"))
    ).click()
    app.wait.until(lambda d: re.search(r"/student/tasks/\d+$", d.current_url))

    logout_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//aside[contains(@class, 'sidebar')]//*[self::button or self::a][contains(normalize-space(.), 'Logout')]"))
    )
    logout_btn.click()
    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[contains(@class, 'btn-danger') and normalize-space(.)='Log Out']"))
    ).click()
    app.wait.until(lambda d: "/login" in d.current_url)

    email_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email'], input[name='email']")))
    email_input.clear()
    email_input.send_keys("company@skillforce.test")
    password_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='password'], input[name='password']")))
    password_input.clear()
    password_input.send_keys("password")
    app.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button[type='submit']"))).click()
    app.wait.until(lambda d: "/login" not in d.current_url)

    app.wait.until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, "a.sidebar-link[href='/company/receipts']"))
    ).click()
    app.wait.until(lambda d: "/company/receipts" in d.current_url)

    receipt_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            f"//table[contains(@class, 'table')]//tbody//tr[contains(., '{receipt_desc}')]",
        ))
    )
    receipt_row.click()
    app.wait.until(EC.visibility_of_element_located((By.XPATH, "//h1[normalize-space(.)='Receipt Details']")))

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[normalize-space(.)='Approve Receipt']"))
    ).click()

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'Proceed to Pay')]"))
    ).click()
    app.wait.until(EC.visibility_of_element_located((By.XPATH, "//h1[normalize-space(.)='Batch Pay Receipts']")))

    batch_row_checkbox = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            f"//table[contains(@class, 'table')]//tbody//tr[contains(., '{receipt_desc}')]//input[@type='checkbox']",
        ))
    )
    if not batch_row_checkbox.is_selected():
        batch_row_checkbox.click()

    proof_input = app.wait.until(EC.presence_of_element_located((By.ID, "payment_proof_file")))
    proof_input.send_keys(company_proof_path)

    pay_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[normalize-space(.)='Pay Receipts' and not(@disabled)]"))
    )
    pay_btn.click()

    app.wait.until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, "a.sidebar-link[href='/company/receipts/payment-history']"))
    ).click()
    app.wait.until(lambda d: "/company/receipts/payment-history" in d.current_url)

    payment_row = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//table[contains(@class, 'table')]//tbody//tr[1]"))
    )
    payment_row.click()

    paid_item = app.wait.until(
        EC.visibility_of_element_located((
            By.XPATH,
            f"//p[contains(., '{task_title}')]/ancestor::div[contains(@style, 'justify-content: space-between')]",
        ))
    )
    assert "Paid" in paid_item.text

@allure.epic("Talentry System Testing")
@allure.feature("Workforce tasks and expenses")
def test_case_17_student_submits_task_and_company_approves_review(driver):
    """TC-16: Student completes the task from TC-15 to 100% and submits work; Company approves with feedback and 4-star rating."""
    app = ui(driver).login("student").route("/student/tasks")
    app.wait.until(lambda d: "/student/tasks" in d.current_url)

    task_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            "//table[contains(@class, 'table')]//tbody//tr[contains(., 'E2E Rack Check') and contains(., 'In progress')]",
        ))
    )
    task_title = task_row.find_elements(By.TAG_NAME, "td")[2].text.strip()
    task_row.click()
    app.wait.until(lambda d: re.search(r"/student/tasks/\d+", d.current_url))

    if not driver.find_elements(By.XPATH, "//button[normalize-space(.)='Submit Work']"):
        app.wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[normalize-space(.)='Add Progress Logs']"))
        ).click()

        progress_input = app.wait.until(EC.visibility_of_element_located((By.ID, "progress")))
        app.wait.until(lambda d: int(d.find_element(By.ID, "progress").get_attribute("value") or 0) >= 50)
        driver.execute_script(
            "const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;"
            "setter.call(arguments[0], arguments[1]);"
            "arguments[0].dispatchEvent(new Event('input', { bubbles: true }));"
            "arguments[0].dispatchEvent(new Event('change', { bubbles: true }));",
            progress_input,
            "100",
        )
        driver.find_element(By.ID, "caption").send_keys("Completed all task requirements")

        app.wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[@type='submit' and normalize-space(.)='Add Log']"))
        ).click()
        app.wait.until(
            EC.visibility_of_element_located((By.XPATH, "//button[normalize-space(.)='Submit Work']"))
        )

        overlay = driver.find_elements(By.XPATH, "//div[contains(@style, 'position: fixed') and contains(@style, 'z-index: 1000')]")
        if overlay:
            cancel_btn = driver.find_elements(By.XPATH, "//div[contains(@style, 'z-index: 1000')]//button[normalize-space(.)='Cancel']")
            if cancel_btn:
                cancel_btn[0].click()
            app.wait.until(
                EC.invisibility_of_element_located((By.XPATH, "//div[contains(@style, 'position: fixed') and contains(@style, 'z-index: 1000')]"))
            )

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[normalize-space(.)='Submit Work']"))
    ).click()
    app.wait.until(EC.visibility_of_element_located((By.ID, "student_notes")))
    driver.find_element(By.ID, "student_notes").send_keys("Ready for review.")

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'form-actions')]//button[@type='submit' and normalize-space(.)='Submit Work']"))
    ).click()
    app.wait.until(
        EC.visibility_of_element_located((By.XPATH, "//div[contains(@class, 'alert-success') and contains(., 'Task submitted.')]"))
    )

    logout_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//aside[contains(@class, 'sidebar')]//*[self::button or self::a][contains(normalize-space(.), 'Logout')]"))
    )
    logout_btn.click()
    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[contains(@class, 'btn-danger') and normalize-space(.)='Log Out']"))
    ).click()
    app.wait.until(lambda d: "/login" in d.current_url)

    email_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email'], input[name='email']")))
    email_input.clear()
    email_input.send_keys("company@skillforce.test")
    password_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='password'], input[name='password']")))
    password_input.clear()
    password_input.send_keys("password")
    app.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button[type='submit']"))).click()
    app.wait.until(lambda d: "/login" not in d.current_url)

    app.wait.until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, "a.sidebar-link[href='/company/reviews']"))
    ).click()
    app.wait.until(lambda d: "/company/reviews" in d.current_url)

    review_row = app.wait.until(
        EC.element_to_be_clickable((
            By.XPATH,
            f"//table[contains(@class, 'table')]//tbody//tr[contains(., '{task_title}')]",
        ))
    )
    review_row.click()
    app.wait.until(lambda d: re.search(r"/company/", d.current_url))

    Select(app.wait.until(EC.visibility_of_element_located((By.ID, "decision")))).select_by_value("approved")
    driver.find_element(By.ID, "feedback").send_keys("Good")
    app.wait.until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, "button[aria-label='Rate 4 stars']"))
    ).click()
    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[@type='submit' and normalize-space(.)='Submit Review']"))
    ).click()

    review_history = app.wait.until(
        EC.visibility_of_element_located((
            By.XPATH,
            "//div[contains(@class, 'card')][.//h2[normalize-space(.)='Review History']]//table//tbody//tr[1]",
        ))
    )
    assert "Approved" in review_history.text
    assert "Good" in review_history.text
    assert "4" in review_history.text



@allure.epic("Talentry System Testing")
@allure.feature("Validation and responsive interface")
def test_case_18_invalid_resume_file_upload_rejected(driver):
    """TC-18: Company creates a job without assessment; Student uploads an unsupported resume file type and sees validation error."""
    invalid_file_path = str(Path(__file__).resolve().parent / "assets" / "StudentReceipt1.jpeg")
    job_title = f"E2E Upload Check {int(time.time())}"

    app = ui(driver).login("company").route("/company/jobs")
    app.wait.until(lambda d: "/company/jobs" in d.current_url)

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//button[normalize-space(.)='+ New Job']"))
    ).click()
    app.wait.until(EC.visibility_of_element_located((By.ID, "title")))

    driver.find_element(By.ID, "title").send_keys(job_title)
    driver.find_element(By.ID, "location").send_keys("Melaka")
    Select(driver.find_element(By.ID, "employment_type")).select_by_value("full_time")
    Select(driver.find_element(By.ID, "status")).select_by_value("open")

    closing_date_input = driver.find_element(By.ID, "closing_date")
    driver.execute_script(
        "const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;"
        "setter.call(arguments[0], arguments[1]);"
        "arguments[0].dispatchEvent(new Event('input', { bubbles: true }));"
        "arguments[0].dispatchEvent(new Event('change', { bubbles: true }));",
        closing_date_input,
        "2027-02-28",
    )

    driver.find_element(By.ID, "description").send_keys("E2E job for invalid resume upload validation.")

    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'form-actions')]//button[@type='submit' and normalize-space(.)='Save']"))
    ).click()
    app.wait.until(lambda d: "/company/jobs" in d.current_url and "new" not in d.current_url and "create" not in d.current_url)
    app.wait.until(
        EC.visibility_of_element_located((By.XPATH, f"//*[contains(., '{job_title}')]"))
    )

    logout_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//aside[contains(@class, 'sidebar')]//*[self::button or self::a][contains(normalize-space(.), 'Logout')]"))
    )
    logout_btn.click()
    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[contains(@class, 'btn-danger') and normalize-space(.)='Log Out']"))
    ).click()
    app.wait.until(lambda d: "/login" in d.current_url)

    email_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email'], input[name='email']")))
    email_input.clear()
    email_input.send_keys("student@skillforce.test")
    password_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='password'], input[name='password']")))
    password_input.clear()
    password_input.send_keys("password")
    app.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button[type='submit']"))).click()
    app.wait.until(lambda d: "/login" not in d.current_url)

    app.wait.until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, "a.sidebar-link[href='/student/jobs']"))
    ).click()
    app.wait.until(lambda d: "/student/jobs" in d.current_url)

    search_inputs = driver.find_elements(By.CSS_SELECTOR, "input[type='search'], input[name='search'], input[id='search']")
    if search_inputs:
        search_inputs[0].clear()
        search_inputs[0].send_keys(job_title)

    job_item = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, f"//*[contains(normalize-space(.), '{job_title}')]"))
    )
    job_item.click()
    app.wait.until(lambda d: re.search(r"/student/jobs/\d+", d.current_url))

    apply_trigger = WebDriverWait(
        driver,
        15,
        ignored_exceptions=(StaleElementReferenceException,),
    ).until(
        EC.element_to_be_clickable((By.XPATH, "//button[contains(normalize-space(.), 'Apply') and not(@disabled)]"))
    )
    apply_trigger.click()

    resume_input = app.wait.until(EC.presence_of_element_located((By.ID, "resume")))
    resume_input.send_keys(invalid_file_path)

    error_el = app.wait.until(
        EC.visibility_of_element_located((
            By.XPATH,
            "//div[contains(@class, 'field-error') and contains(., 'Only PDF, DOC or DOCX files are allowed.')]",
        ))
    )
    assert "Only PDF, DOC or DOCX files are allowed." in error_el.text

@allure.epic("Talentry System Testing")
@allure.feature("Authentication and access control")
def test_case_19_unauthenticated_access_redirects_to_login(driver):
    """TC-19: Unauthenticated user opening protected routes is redirected to sign in."""
    app = ui(driver).route("/login")
    driver.delete_all_cookies()
    driver.execute_script("window.localStorage.clear(); window.sessionStorage.clear();")

    for protected_route in ("/student/tasks", "/company/orders"):
        app.route(protected_route)
        app.wait.until(lambda d: "/login" in d.current_url)
        email_input = app.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email'], input[name='email']"))
        )
        assert email_input.is_displayed()

@allure.epic("Talentry System Testing")
@allure.feature("Validation and responsive interface")
def test_case_20_responsive_layout_without_horizontal_overflow(driver):
    """TC-20: Main student and company pages remain readable without unintended horizontal overflow in desktop and narrow viewports."""
    viewports = [(1440, 900), (390, 844)]

    app = ui(driver).login("student")
    for width, height in viewports:
        driver.set_window_size(width, height)
        for route in ("/student/tasks", "/student/jobs"):
            app.route(route)
            app.wait.until(lambda d: route in d.current_url)
            app.wait.until(EC.visibility_of_element_located((By.TAG_NAME, "main")))
            overflow = driver.execute_script(
                "return document.documentElement.scrollWidth - window.innerWidth;"
            )
            assert overflow <= 2, f"Horizontal overflow on {route} at {width}x{height}: {overflow}px"

    logout_btn = app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//aside[contains(@class, 'sidebar')]//*[self::button or self::a][contains(normalize-space(.), 'Logout')]"))
    )
    logout_btn.click()
    app.wait.until(
        EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'modal-actions')]//button[contains(@class, 'btn-danger') and normalize-space(.)='Log Out']"))
    ).click()
    app.wait.until(lambda d: "/login" in d.current_url)

    email_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email'], input[name='email']")))
    email_input.clear()
    email_input.send_keys("company@skillforce.test")
    password_input = app.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='password'], input[name='password']")))
    password_input.clear()
    password_input.send_keys("password")
    app.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button[type='submit']"))).click()
    app.wait.until(lambda d: "/login" not in d.current_url)

    for width, height in viewports:
        driver.set_window_size(width, height)
        for route in ("/company/jobs", "/company/receipts"):
            app.route(route)
            app.wait.until(lambda d: route in d.current_url)
            app.wait.until(EC.visibility_of_element_located((By.TAG_NAME, "main")))
            overflow = driver.execute_script(
                "return document.documentElement.scrollWidth - window.innerWidth;"
            )
            assert overflow <= 2, f"Horizontal overflow on {route} at {width}x{height}: {overflow}px"
