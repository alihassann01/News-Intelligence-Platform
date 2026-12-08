# Bug Log

## Bug #1: Jest Coverage Threshold Not Enforced

**Date:** January 15, 2025  
**Reported by:** Ali Hassan  
**Severity:** Medium  

### Description
The Jest test coverage thresholds (70% for branches, functions, lines, and statements) were not being enforced during test runs. Running `npm test -- --coverage` did not fail even when coverage was below the configured 70% threshold.

### Root Cause
Typo in `server/jest.config.js` - the configuration option was named `coverageThresholds` (plural) instead of the correct `coverageThreshold` (singular). Jest silently ignored the unknown option, causing the thresholds to never be enforced.

### How Found
Discovered by running the project and observing Jest's warning message:
```
Unknown option "coverageThresholds" with value {...} was found.
Did you mean "coverageThreshold"?
```

### Impact
- Coverage enforcement was disabled from project initialization until fix
- Tests passed even with low coverage, potentially allowing untested code
- No production impact (development-only issue)

### Fix
Changed `coverageThresholds` to `coverageThreshold` in `server/jest.config.js`.

**Before:**
```javascript
coverageThresholds: {  // ❌ Typo - plural
  global: { ... }
}
```

**After:**
```javascript
coverageThreshold: {   // ✅ Correct - singular
  global: { ... }
}
```

### Testing
After fix, running `npm test -- --coverage` now correctly enforces the 70% threshold and will fail if coverage is below that level (expected behavior until more tests are written).

### Fixing Commit
Link to commit: (to be added after commit)

### Lessons Learned
- Always run Jest with `--coverage` during initial setup to verify threshold enforcement
- Watch for Jest warnings about unknown configuration options
- Add a coverage check to CI/CD pipeline once set up

---

## Template for Future Bugs

**Date:**  
**Reported by:**  
**Severity:**  

### Description

### Root Cause

### How Found

### Impact

### Fix

### Testing

### Fixing Commit

### Lessons Learned


---

## Bug #2: node_modules Committed to Repository

**Date:** January 15, 2025  
**Reported by:** Ali Hassan  
**Severity:** High  

### Description
The entire `server/node_modules/` directory (1518 files) was committed to the Git repository, bloating the repository size and violating best practices. node_modules should never be committed as it contains generated dependencies that can be recreated from package.json.

### Root Cause
The `.gitignore` file was created and committed AFTER the production dependencies were installed and committed. Git had already tracked the node_modules directory before the ignore rule was in place.

**Timeline:**
1. Commit 2: Installed production dependencies → node_modules created and committed
2. Commit 3: Added .gitignore with node_modules/ rule → too late, already tracked

### How Found
Observed by running `git status` and noticing modified files in node_modules. Confirmed with `git ls-files server/node_modules/ | Measure-Object -Line` which showed 1518 tracked files.

### Impact
- Repository size bloated unnecessarily (node_modules can be 100+ MB)
- Slower clone/pull operations for all team members
- Merge conflicts likely when dependencies are updated
- Against Git best practices for Node.js projects
- No runtime impact (project still works correctly)

### Fix
1. Remove node_modules from Git tracking (keep local files):
   ```bash
   git rm -r --cached server/node_modules/
   ```
2. Verify .gitignore contains `node_modules/` rule (already present)
3. Commit the removal
4. Push to remove from remote repository

### Testing
After fix:
- `git status` should not show node_modules files
- `git ls-files server/node_modules/` should return empty
- Local node_modules directory remains intact for development
- Future `npm install` changes won't be tracked

### Fixing Commit
Link to commit: (to be added after commit)

### Lessons Learned
- **Always create .gitignore BEFORE installing dependencies**
- Include .gitignore in the initial project setup commit
- Review `git status` before each commit to catch unwanted files
- Use `git ls-files` to verify what's being tracked
- For Node.js projects, the .gitignore should be one of the very first files created

### Prevention
Added to project checklist:
1. Create .gitignore first (before npm install)
2. Verify .gitignore patterns with `git check-ignore -v <file>`
3. Run `git status` before every commit to review staged changes

