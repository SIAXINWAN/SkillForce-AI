import datetime
import os
import re
import shutil
import allure
import pytest


def pytest_sessionfinish(session, exitstatus):
    if shutil.which("allure") and os.path.isdir("allure-results"):
        os.system("allure generate allure-results -o report --clean")


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    report = outcome.get_result()
    setattr(item, f"rep_{report.when}", report)

    if report.when == "call" and (report.passed or report.failed):
        driver = item.funcargs.get("driver")
        if not driver:
            return

        save_dir = os.path.join(os.path.dirname(__file__), "screenshots")
        os.makedirs(save_dir, exist_ok=True)

        raw_title = getattr(item.function, "__allure_display_name__", item.name)
        safe_title = re.sub(r'[\\/*?:"<>|]+', "_", raw_title)
        parts = safe_title.split("_")
        short_title = "_".join(parts[:3])
        status = "PASSED" if report.passed else "FAILED"
        time_stamp = datetime.datetime.now().strftime("%Y%m%d%H%M%S")
        file_name = f"{short_title}_{status}.png"
        file_path = os.path.join(save_dir, file_name)

        driver.save_screenshot(file_path)
        with open(file_path, "rb") as f:
            allure.attach(f.read(), name=file_name, attachment_type=allure.attachment_type.PNG)
        allure.attach(driver.current_url, name="browser-url", attachment_type=allure.attachment_type.TEXT)