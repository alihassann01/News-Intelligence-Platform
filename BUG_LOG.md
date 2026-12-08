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

