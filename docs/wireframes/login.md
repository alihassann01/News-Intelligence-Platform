# Login Page Wireframe

```
+------------------------------------------------------------------+
|  [News Intelligence Platform]  Home | Stories | Fact Check | Login |
+------------------------------------------------------------------+
|                                                                  |
|                                                                  |
|                                                                  |
|              +----------------------------------+                |
|              |                                  |                |
|              |         LOGIN                    |                |
|              |         ═════                    |                |
|              |                                  |                |
|              |  Email:                          |                |
|              |  [____________________________]  |                |
|              |                                  |                |
|              |  Password:                       |                |
|              |  [____________________________]  |                |
|              |                                  |                |
|              |  [ ] Remember me                 |                |
|              |                                  |                |
|              |  [      Login      ]             |                |
|              |                                  |                |
|              |  ─────────────────────────────   |                |
|              |                                  |                |
|              |  Don't have an account?          |                |
|              |  [Sign up]                       |                |
|              |                                  |                |
|              +----------------------------------+                |
|                                                                  |
|                                                                  |
|                                                                  |
+------------------------------------------------------------------+
```

## Components
- **Navigation**: Top navigation bar
- **Login Form Card**: Centered card with border and shadow
  - Form title: "Login"
  - Email input field (type="email", required)
  - Password input field (type="password", required)
  - Remember me checkbox (optional)
  - Submit button: "Login"
  - Link to Signup: "Don't have an account? Sign up"

## Layout
- Centered vertically and horizontally
- Form card: max-w-md with padding, border, rounded corners
- Input fields: Full width with consistent spacing
- Button: Full width, primary color (blue-600)
- Link: Center-aligned, text link styling

## Validation
- Client-side: HTML5 validation (required fields, email format)
- UI-only in Week 1 (console.log on submit)
- Backend integration planned for Week 2
