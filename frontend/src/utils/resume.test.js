import test from "node:test";
import assert from "node:assert/strict";
import { RESUME_MAX_BYTES, validateResumeFile } from "./resume.js";

test("no file is allowed because the resume is optional", () => {
  assert.equal(validateResumeFile(null), "");
});

test("pdf, doc and docx are accepted in any letter case", () => {
  for (const name of ["a.pdf", "b.DOC", "c.Docx"]) {
    assert.equal(validateResumeFile({ name, size: 1000 }), "", name);
  }
});

test("other extensions are rejected", () => {
  for (const name of ["a.exe", "b.png", "c.pdf.exe", "noextension"]) {
    assert.notEqual(validateResumeFile({ name, size: 1000 }), "", name);
  }
});

test("2 MB is accepted and anything above is rejected", () => {
  assert.equal(
    validateResumeFile({ name: "a.pdf", size: RESUME_MAX_BYTES }),
    "",
  );
  assert.notEqual(
    validateResumeFile({ name: "a.pdf", size: RESUME_MAX_BYTES + 1 }),
    "",
  );
});
