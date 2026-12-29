# Zamwork refresh
## Restore immediate public worker contact
- [x] Remove profile and contact-lookup sign-in restrictions while preserving private profiles and all existing data; six access tests pass and production build succeeds.
- [ ] Test signed-out contact visibility, profile refresh, showcases and safety warning, then republish and verify.
## Published homepage recovery
- [x] Diagnose published homepage 404: logs show invisible word-joiner paths; the correct root returns 200.
- [x] Verify targeted homepage redirect, direct navigation and refresh without changing existing routes or data; focused tests pass and production build succeeds.
- [x] Rebuild, republish and verify the published homepage and repaired copied link; live homepage and sign-in refresh pass, genuine missing pages remain 404, and mobile worker-profile refresh passes.

- [x] Apply Facebook-inspired identity and welcoming home page.
- [x] Preserve search and registration entry points.
- [x] Verify desktop and mobile appearance and navigation.
- [x] Repair npm dependency resolution and regenerate npm lockfile; use Node.js 22 because current core dependencies require it.
- [x] Align GitHub Actions installation and verify clean npm install, npm ci, compilation and registration-page rendering.
- [x] Remove custom Pages API initialization and administrator-token requirements; use standard Pages actions with manual site enablement.
- [x] Validate corrected workflow YAML syntax, permissions, build-before-upload order, manual enablement, and artifact tests (2 tests passed); application features and dependencies unchanged.
- [x] Update standard Pages actions to upload-pages-artifact@v4; stage only static client output at dist and preserve 404.html; five artifact tests, full YAML parsing, and actionlint passed; application features and dependencies unchanged.
- [ ] Confirm manual Pages enablement with GitHub Actions as the source (user is configuring repository settings; remote settings access unavailable here).
- [ ] Confirm a fresh Pages production build and deployment in GitHub Actions (requires a remote workflow run).
- [x] Prepare Google Search Console for the GitHub Pages address (canonical, sitemap, robots).
- [ ] Verify ownership in Search Console and submit sitemap (needs the owner's Google account).
- [x] Simplify home, sign-up, worker dashboard, worker search and profiles (Call/WhatsApp).

## Public discovery and work showcase
- [x] Open worker/job discovery and profile viewing without sign-in; keep account actions protected.
- [x] Add photo/video/text work examples with worker-controlled public visibility.
- [x] Keep private profile/account information out of public discovery; public workers' provided phone numbers are available through the contact lookup.
- [x] Verify mobile visitor search and distinct profiles.
- [x] Verify worker onboarding, upload, public read-back, privacy controls and returning-user account recovery.
- [x] Run focused search/privacy tests and existing Pages tests; check preview compilation.
- [x] Verify mobile job posting, public viewing, sign-in-to-apply, application read-back and employer response.
- [x] Remove temporary test jobs, profiles, work examples and uploaded files without touching real users' data.
