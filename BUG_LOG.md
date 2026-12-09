# Bug Log

This document tracks all bugs discovered during development, their root causes, and fixes. Minimum 5 bugs required for grading.

---

## Bug #1: Health Endpoint Wrong Path

**Date:** December 9, 2026  
**Reported by:** Ali Hassan  
**Severity:** Medium  
**Status:** FIXED

### Description
Health endpoint was initially created at path /health but the API specification requires /api/health. This caused inconsistency between documentation and implementation.

### Root Cause
During initial Express app setup (task 5), the route was registered as pp.get('/health', ...) instead of pp.get('/api/health', ...), missing the /api prefix that all endpoints should have.

### How Found
Discovered during manual testing when trying to access the endpoint according to API docs.

### Fix
Changed route path from /health to /api/health in src/app.js:
```javascript
// Before
app.get('/health', (req, res) => { ... });

// After  
app.get('/api/health', (req, res) => { ... });
```

### Fixing Commit
[fc76d20](https://github.com/alihassann01/News-Intelligence-Platform/commit/fc76d20) - Create Express app with health check endpoint

### Lessons Learned
- Always verify route paths match API specification before committing
- Use consistent API prefix for all endpoints

---

## Bug #2: Jest Config Coverage Threshold Typo

**Date:** December 9, 2026  
**Reported by:** Ali Hassan  
**Severity:** Medium  
**Status:** FIXED

### Description
Jest coverage thresholds (70% for branches, functions, lines, statements) were not being enforced. Running 
pm test -- --coverage did not fail when coverage was below 70%.

### Root Cause
Typo in server/jest.config.js - configuration option was named coverageThresholds (plural) instead of coverageThreshold (singular). Jest silently ignored the unknown option.

### How Found
Discovered by observing Jest warning message when running tests:
```
Unknown option "coverageThresholds" with value {...} was found.
Did you mean "coverageThreshold"?
```

### Impact
Coverage enforcement was disabled from initial configuration until fix, potentially allowing untested code to pass.

### Fix
Changed coverageThresholds to coverageThreshold in server/jest.config.js:
```javascript
// Before (WRONG)
coverageThresholds: {
  global: { branches: 70, functions: 70, lines: 70, statements: 70 }
}

// After (CORRECT)
coverageThreshold: {
  global: { branches: 70, functions: 70, lines: 70, statements: 70 }
}
```

### Fixing Commit
[739e62e](https://github.com/alihassann01/News-Intelligence-Platform/commit/739e62e) - Fix Jest config typo: coverageThresholds -> coverageThreshold

### Lessons Learned
- Always run Jest with --coverage during initial setup to verify threshold enforcement
- Watch for Jest warnings about unknown configuration options
- Add coverage check to CI/CD pipeline

---

## Bug #3: node_modules Committed to Repository

**Date:** December 9, 2026  
**Reported by:** Ali Hassan  
**Severity:** High  
**Status:** FIXED

### Description
The entire server/node_modules/ directory (1518 files) was committed to Git, bloating the repository and violating best practices.

### Root Cause
.gitignore file was created and committed AFTER production dependencies were installed. Git had already tracked node_modules before the ignore rule existed.

**Timeline:**
1. Commit 2 (26525dc): Installed dependencies → node_modules created and committed
2. Commit 3 (86db3ab): Added .gitignore → too late, already tracked

### How Found
Observed modified files in node_modules when running git status. Confirmed with git ls-files server/node_modules/ | Measure-Object -Line showing 1518 tracked files.

### Impact
- Repository size bloated (node_modules ~100+ MB)
- Slower clone/pull operations
- Potential merge conflicts on dependency updates
- Violates Node.js best practices

### Fix
Removed node_modules from tracking while keeping local files:
```bash
git rm -r --cached server/node_modules/
git commit -m "Remove node_modules from Git tracking and document bug"
```

### Fixing Commit
[811c573](https://github.com/alihassann01/News-Intelligence-Platform/commit/811c573) - Remove node_modules from Git tracking and document bug

### Lessons Learned
- **Always create .gitignore BEFORE installing dependencies**
- Include .gitignore in initial project setup commit
- Review git status before each commit to catch unwanted files
- Use git ls-files to verify what's being tracked

---

## Bug #4: MongoDB Atlas IP Whitelist Not Configured

**Date:** December 9, 2026  
**Reported by:** Ali Hassan  
**Severity:** High  
**Status:** FIXED

### Description
Server failed to connect to MongoDB Atlas with error: "MongoNetworkError: connection timed out". Application crashed on startup.

### Root Cause
MongoDB Atlas requires IP addresses to be whitelisted in Network Access settings. The development machine's IP address was not added to the whitelist, causing connection attempts to timeout.

### How Found
Discovered when first running 
pm start after configuring Atlas connection string. Error log showed:
```
MongoNetworkError: failed to connect to server [cluster0.xxxxx.mongodb.net] on first connect
```

### Impact
- Application unable to start
- Cannot access database
- Blocked all backend development until fixed

### Fix
1. Logged into MongoDB Atlas dashboard
2. Navigated to Network Access tab
3. Clicked "Add IP Address"
4. Added current IP address (or used "Allow Access from Anywhere" for development)
5. Waited 1-2 minutes for change to propagate
6. Server connected successfully

### Fixing Commit
No code changes required - configuration fix only. Documented in [3864604](https://github.com/alihassann01/News-Intelligence-Platform/commit/3864604) commit message.

### Lessons Learned
- Atlas IP whitelist is mandatory - document in setup instructions
- "Allow Access from Anywhere" (0.0.0.0/0) useful for development but insecure for production
- IP changes on network switch require whitelist updates
- Add troubleshooting section to README for connection errors

---

## Bug #5: MongoDB Atlas Credentials Incorrect in Connection String

**Date:** December 9, 2026  
**Reported by:** Ali Hassan  
**Severity:** High  
**Status:** FIXED

### Description
Server failed to connect to MongoDB Atlas with authentication error: "MongoServerError: bad auth : authentication failed". Application crashed on startup.

### Root Cause
When copying the Atlas connection string to .env file, the placeholder <password> was not replaced with the actual database user password. The connection string contained literal text "<password>" instead of the real credential.

### How Found
Error message when running 
pm start:
```
MongoServerError: bad auth : authentication failed
```
Reviewed .env file and found:
```
MONGODB_URI=mongodb+srv://username:<password>@cluster0...
```

### Impact
- Application unable to authenticate with database
- Cannot access or store data
- Blocked backend development

### Fix
1. Retrieved correct database user password from Atlas dashboard (Database Access tab)
2. Updated .env file with actual password:
```
MONGODB_URI=mongodb+srv://username:ACTUAL_PASSWORD_HERE@cluster0...
```
3. Server connected successfully

### Fixing Commit
No code changes - .env file fix (not committed due to .gitignore). Documented in setup process.

### Lessons Learned
- Always replace ALL placeholders in connection strings (<username>, <password>, <dbname>)
- Use strong passwords and store securely
- .env file must never be committed to Git
- Add clear instructions in README about replacing placeholders
- Consider using environment variable validation on startup

---

## Bug #6: PowerShell Execution Policy Blocked npm Commands

**Date:** December 9, 2026  
**Reported by:** Ali Hassan  
**Severity:** Medium  
**Status:** FIXED

### Description
Running 
pm install or 
pm start failed with error: "npm : File C:\\...\\npm.ps1 cannot be loaded because running scripts is disabled on this system."

### Root Cause
Windows PowerShell default execution policy (Restricted) prevents running scripts, including npm which uses PowerShell scripts.

### How Found
First attempt to run 
pm install after project initialization failed with execution policy error.

### Impact
- Unable to install dependencies
- Unable to run any npm scripts (start, dev, test)
- Blocked all Node.js development

### Fix
Changed PowerShell execution policy for current user:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

Then npm commands worked normally.

### Fixing Commit
No code changes - system configuration fix. No commit required.

### Lessons Learned
- Windows developers need to configure PowerShell execution policy for Node.js development
- RemoteSigned policy allows local scripts while requiring remote scripts to be signed (good security balance)
- Document this prerequisite in README for Windows users
- Alternative: use Git Bash or WSL to avoid PowerShell issues

---

## Summary

**Total Bugs:** 6  
**Fixed:** 6  
**Open:** 0

**Categories:**
- Configuration errors: 3 (IP whitelist, credentials, execution policy)
- Code errors: 2 (Jest typo, health endpoint path)
- Workflow errors: 1 (node_modules committed)

**Key Takeaway:** Most bugs were preventable with proper setup procedures and checklists. Added comprehensive setup instructions to README to prevent recurrence.
