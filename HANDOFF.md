# reddit-classic development handoff

## Baseline
- Source repository: reddit-classic
- Default branch inspected: main
- Baseline commit: `a753a8fb3b8773104a67d4e1372560356ea3f3d6`
- No reliable version value recorded from the inspected root metadata; verify the applicable live build/release manifest before runtime work.
- Architecture: Static Reddit reader and userscript; GitHub Pages workflow.

## Development and release
Preserve reader and userscript behavior, user preferences, browser privacy and existing access boundaries. Avoid scraping authenticated/private data or injecting third-party scripts without approval.

## Verification
Inspect JavaScript syntax (node --check where compatible), run the changed behavior locally with synthetic data, and review userscript permissions. Do not run the Pages deploy workflow.

## Current handoff
This initial handoff records the inspected source baseline, not a claim that the application is built, tested, deployed or up to date in production. The proposed governance change adds documentation only; no source behavior, version, authentication, settings, workflow, deployment or release files are changed. Existing runtime issues and device results were not assessed. Before future application work, retrieve current source and verify the latest version, read all existing rules and run the required checks. Record actual test evidence and outstanding work here; obtain explicit owner approval before any merge or deployment.
