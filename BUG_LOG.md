# Bug Log

This document tracks bugs found during development, their causes, and their fixes.

---

## Bug #1: Health check URL returned "Cannot GET /health"

**Date:** December 9, 2026  
**Reported by:** Ali Hassan  
**Severity:** Low  
**Status:** FIXED (no code change needed)

### Description
Opening `http://localhost:5000/health` in the browser showed "Cannot GET /health" even though the server was running and connected to MongoDB.

### Root Cause
The health route is registered at `/api/health` in `server/src/app.js`, as defined in the API specification (`docs/API.md`). The request used the wrong path, so Express had no matching route and returned its default 404 response.

### How Found
Compared the browser URL with the route definition in `src/app.js` and with the Week 1 task list, which specifies `GET /api/health`.

### Fix
Requested the correct URL, `http://localhost:5000/api/health`, which returns:
```json
{ "status": "ok", "timestamp": "..." }
```
No source code change was required.

### Lessons Learned
- Check the API specification for the exact route path before testing an endpoint.
- Keep every API route under the `/api` prefix so paths are predictable.

---

## Bug #2: Jest coverage thresholds were not enforced

**Date:** December 9, 2026  
**Reported by:** Ali Hassan  
**Severity:** Medium  
**Status:** FIXED

### Description
The Jest coverage thresholds (70% for branches, functions, lines and statements) were not being enforced. Running `npm test -- --coverage` did not fail when coverage was below 70%.

### Root Cause
Typo in `server/jest.config.js`: the option was written as `coverageThresholds` (plural) instead of `coverageThreshold` (singular). Jest ignored the unknown option.

### How Found
Jest printed a configuration warning when the tests were run:
```
Unknown option "coverageThresholds" with value {...} was found.
Did you mean "coverageThreshold"?
```

### Fix
Renamed the option in `server/jest.config.js`:
```javascript
// Before (wrong)
coverageThresholds: {
  global: { branches: 70, functions: 70, lines: 70, statements: 70 }
}

// After (correct)
coverageThreshold: {
  global: { branches: 70, functions: 70, lines: 70, statements: 70 }
}
```

### Fixing Commit
[739e62e](https://github.com/alihassann01/News-Intelligence-Platform/commit/739e62e) - Fix Jest config typo: coverageThresholds -> coverageThreshold

### Lessons Learned
- Read Jest warnings about unknown configuration options.
- Run Jest with `--coverage` once after setup to confirm the thresholds are active.

---

## Bug #3: node_modules was committed to the repository

**Date:** December 9, 2026  
**Reported by:** Ali Hassan  
**Severity:** High  
**Status:** FIXED

### Description
The `server/node_modules/` directory was committed to Git, which bloated the repository and goes against standard practice.

### Root Cause
Dependencies were installed and committed in `26525dc` before the `.gitignore` file was added in `86db3ab`. Git had already started tracking `node_modules`, so the later ignore rule had no effect on those files.

### How Found
`git status` showed modified files inside `node_modules`, and `git ls-files server/node_modules` listed the tracked files.

### Fix
Stopped tracking the folder while keeping the files on disk:
```powershell
git rm -r --cached server/node_modules/
git commit -m "Remove node_modules from Git tracking and document bug"
```
The history was not rewritten. The mistake remains visible in earlier commits and the fix is a new commit.

### Fixing Commit
[811c573](https://github.com/alihassann01/News-Intelligence-Platform/commit/811c573) - Remove node_modules from Git tracking and document bug

### Lessons Learned
- Create `.gitignore` before installing dependencies, ideally in the first commit.
- Check `git status` before every commit.

---

## Summary

**Total bugs logged:** 3  
**Fixed:** 3  
**Open:** 0