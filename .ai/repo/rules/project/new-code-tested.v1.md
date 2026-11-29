---
id: project.new-code-tested
version: 1
kind: rule
title: Every line of code runs in some test
description: The scripts are covered by unit tests under V8 coverage and the site's own JavaScript by the real-browser audit; scripts/coverage.mjs refuses any executable line no test ran, by file and line, and lists every exemption with its reason in every run.
statement: Ship tests with every change so scripts/coverage.mjs passes; an exemption carries a written reason in its EXEMPT list.
status: active
class: blocking
depends_on: [project.ui-quality-gate@1]
tags: [testing, coverage]

x-majordomus:
  reviewed_because: the decision is the repository's own gate `coverage` in data/gates.toml (owner order of 2026-11-22)
---
