# Educore Backend API

Base URL: `http://localhost:5000`

All protected routes require:

```http
Authorization: Bearer <accessToken>
```

Seeded local accounts:

```text
SUPERADMIN: superadmin@educore.local / SuperAdmin123!
SCHOOL ADMIN: admin@educore.local / SchoolAdmin123!
```

## Health

```http
GET /
GET /health
```

## Auth

```http
POST /api/auth/login
POST /api/auth/refresh
POST /api/auth/logout
GET /api/auth/me
POST /api/auth/switch-context
POST /api/auth/change-password
POST /api/auth/forgot-password
POST /api/auth/reset-password
```

Login body:

```json
{
  "email": "admin@educore.local",
  "password": "SchoolAdmin123!"
}
```

Change password body:

```json
{
  "currentPassword": "OldPassword123!",
  "newPassword": "NewPassword123!"
}
```

Forgot/reset password bodies:

```json
{
  "email": "user@school.com"
}
```

```json
{
  "token": "reset_token_from_email",
  "newPassword": "NewPassword123!"
}
```

Auth endpoints are rate-limited through `AUTH_RATE_LIMIT_WINDOW_MS` and `AUTH_RATE_LIMIT_MAX`.

## Security Config

```text
CORS_ORIGINS="http://localhost:3000,http://localhost:5173"
REQUEST_BODY_LIMIT="1mb"
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=20
PASSWORD_RESET_EXPIRES_MINUTES=30
PASSWORD_RESET_RETURN_TOKEN=false
FRONTEND_URL="http://localhost:3000"
REDIS_URL="redis://localhost:6379"
REDIS_REQUIRED=false
SMTP_HOST="smtp.example.com"
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER="smtp-user"
SMTP_PASS="smtp-password"
EMAIL_FROM="Educore <no-reply@educore.local>"
UPLOAD_DIR="uploads"
UPLOAD_MAX_FILE_SIZE_BYTES=5242880
```

`PASSWORD_RESET_RETURN_TOKEN` should stay `false` outside local/testing workflows. In normal usage, reset tokens are sent through the email service.
When `REDIS_URL` is configured, auth rate limits are shared through Redis and password changes/resets invalidate older access tokens by bumping a Redis session version.

## Schools

```http
GET /api/schools
GET /api/schools/me
GET /api/schools/:schoolId
POST /api/schools
PATCH /api/schools/:schoolId/status
```

`POST /api/schools` and `PATCH /api/schools/:schoolId/status` are for `SUPERADMIN`.

School status body:

```json
{
  "status": "SUSPENDED"
}
```

## Dashboards

```http
GET /api/dashboard/platform
GET /api/dashboard/school
GET /api/dashboard/school?schoolId=<school_cuid>
```

`GET /api/dashboard/platform` is for `SUPERADMIN` and returns SaaS-wide school, user, academic, and operations metrics. `GET /api/dashboard/school` returns the active school overview for school users; `SUPERADMIN` can pass `schoolId` to inspect one school.

## Audit Logs

```http
GET /api/audit?page=1&limit=25
GET /api/audit?schoolId=<school_cuid>&entity=SchoolMembership&action=membership.status_updated
```

Superadmin can view platform-wide audit logs. School admins can view audit logs only for their active school.

## Subscriptions

```http
GET /api/subscriptions?page=1&limit=25
GET /api/subscriptions?schoolId=<school_cuid>&status=ACTIVE
POST /api/subscriptions
PATCH /api/subscriptions/:subscriptionId
POST /api/subscriptions/:subscriptionId/payments
```

Subscription management is for `SUPERADMIN`. School admins can view subscriptions for their active school.

Create subscription body:

```json
{
  "schoolId": "school_cuid",
  "plan": "STANDARD",
  "status": "ACTIVE",
  "amount": 50000,
  "currency": "NGN",
  "startsAt": "2026-04-18T12:00:00.000Z",
  "endsAt": "2026-05-18T12:00:00.000Z"
}
```

Record subscription payment body:

```json
{
  "amount": 50000,
  "currency": "NGN",
  "status": "SUCCESS",
  "reference": "SUB-001",
  "paidAt": "2026-04-18T12:00:00.000Z"
}
```

## Users

```http
GET /api/users?page=1&limit=25&role=STUDENT&status=ACTIVE&search=ada
POST /api/users
PATCH /api/users/memberships/:membershipId/status
PATCH /api/users/:userId/active
```

School admins can create `TEACHER`, `STAFF`, and `STUDENT` in their own school. Superadmin can create school-scoped users when `schoolId` is supplied.

School admins can suspend/remove non-admin memberships in their own school. Superadmin can activate or deactivate global user accounts.

Membership status body:

```json
{
  "status": "SUSPENDED"
}
```

User active body:

```json
{
  "isActive": false
}
```

## Students, Teachers, Classes

```http
GET /api/students
GET /api/students/:studentId
PATCH /api/students/:studentId/class

GET /api/teachers
GET /api/teachers/:teacherId

GET /api/classes
GET /api/classes/:classId
POST /api/classes
PATCH /api/classes/:classId/teacher
POST /api/classes/:classId/students
DELETE /api/classes/:classId/students
```

## Attendance

```http
GET /api/attendance
GET /api/attendance/summary
POST /api/attendance/mark
```

Mark attendance body:

```json
{
  "classId": "class_cuid",
  "date": "2026-04-16T08:00:00.000Z",
  "records": [
    {
      "studentId": "student_profile_cuid",
      "status": "PRESENT"
    }
  ]
}
```

## Results

```http
GET /api/results
GET /api/results/summary
POST /api/results/record
```

Record results body:

```json
{
  "classId": "class_cuid",
  "subject": "Mathematics",
  "academicSession": "2025/2026",
  "term": "FIRST",
  "assessmentType": "EXAM",
  "records": [
    {
      "studentId": "student_profile_cuid",
      "score": 91
    }
  ]
}
```

## Operations

```http
GET /api/payments
POST /api/payments
PATCH /api/payments/:paymentId/status

GET /api/parents
POST /api/parents

GET /api/notices
POST /api/notices
GET /api/notice
POST /api/notice

GET /api/calendar
POST /api/calendar

GET /api/library
POST /api/library
PATCH /api/library/:bookId

GET /api/messages
POST /api/messages
PATCH /api/messages/:messageId/read

GET /api/uploads
GET /api/uploads/:fileId
POST /api/uploads
```

`/api/notices` is the preferred route. `/api/notice` remains available as a backwards-compatible alias.

`POST /api/uploads` accepts multipart form-data with a `file` field plus optional `schoolId` and `purpose`. School admins upload into their active school; superadmin can supply `schoolId`.

## Verification

Start the API:

```powershell
npm run dev
```

In another terminal:

```powershell
npm run smoke:http
```

The smoke test logs in as the seeded school admin and superadmin, then exercises auth, password change, forgot-password request, dashboards, audit logs, user/school status controls, subscriptions, uploads, users, classes, attendance, results, parents, payments, notices, calendar, library, and messages.
