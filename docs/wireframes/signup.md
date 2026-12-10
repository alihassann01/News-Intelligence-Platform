# Signup Page Wireframe

```
+------------------------------------------------------------------+
|  [News Intelligence Platform]  Home | Stories | Fact Check | Login |
+------------------------------------------------------------------+
|                                                                  |
|                                                                  |
|                                                                  |
|              +----------------------------------+                |
|              |                                  |                |
|              |         SIGN UP                  |                |
|              |         ═══════                  |                |
|              |                                  |                |
|              |  Name:                           |                |
|              |  [____________________________]  |                |
|              |                                  |                |
|              |  Email:                          |                |
|              |  [____________________________]  |                |
|              |                                  |                |
|              |  Password:                       |                |
|              |  [____________________________]  |                |
|              |                                  |                |
|              |  Confirm Password:               |                |
|              |  [____________________________]  |                |
|              |                                  |                |
|              |  [      Sign Up      ]           |                |
|              |                                  |                |
|              |  ─────────────────────────────   |                |
|              |                                  |                |
|              |  Already have an account?        |                |
|              |  [Login]                         |                |
|              |                                  |                |
|              +----------------------------------+                |
|                                                                  |
|                                                                  |
|                                                                  |
+------------------------------------------------------------------+
```

## Components
- **Navigation**: Top navigation bar
- **Signup Form Card**: Centered card with border and shadow
  - Form title: "Sign Up"
  - Name input field (type="text", required)
  - Email input field (type="email", required)
  - Password input field (type="password", required)
  - Confirm Password input field (type="password", required)
  - Submit button: "Sign Up"
  - Link to Login: "Already have an account? Login"

## Layout
- Centered vertically and horizontally
- Form card: max-w-md with padding, border, rounded corners
- Input fields: Full width with consistent spacing
- Button: Full width, primary color (blue-600)
- Link: Center-aligned, text link styling

## Validation
- Client-side: HTML5 validation (required fields, email format)
- Password match validation (planned)
- UI-only in Week 1 (console.log on submit)
- Backend integration planned for Week 2

## Notes
- Consistent styling with Login page
- Future: Password strength indicator
- Future: Terms of service checkbox
