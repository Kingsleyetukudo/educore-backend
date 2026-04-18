import "dotenv/config";

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

type JsonObject = { [key: string]: JsonValue };

type ApiResponse<T extends JsonValue> = {
  success: boolean;
  message: string;
  data: T;
};

const baseUrl = process.env.SMOKE_BASE_URL ?? `http://localhost:${process.env.PORT ?? 5000}`;

const schoolAdminEmail = process.env.SEED_SCHOOL_EMAIL ?? "admin@educore.local";
const schoolAdminPassword = process.env.SEED_SCHOOL_ADMIN_PASSWORD ?? "SchoolAdmin123!";
const superadminEmail = process.env.SEED_SUPERADMIN_EMAIL ?? "superadmin@educore.local";
const superadminPassword = process.env.SEED_SUPERADMIN_PASSWORD ?? "SuperAdmin123!";

const assert = (condition: unknown, message: string): asserts condition => {
  if (!condition) {
    throw new Error(message);
  }
};

const authHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

const requestJson = async <T extends JsonValue>(
  path: string,
  init?: RequestInit,
): Promise<ApiResponse<T>> => {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await response.json()) as ApiResponse<T> & {
    errors?: Record<string, string[]>;
  };

  if (!response.ok) {
    const errorDetails = payload.errors ? ` ${JSON.stringify(payload.errors)}` : "";
    throw new Error(
      `${init?.method ?? "GET"} ${path} failed with ${response.status}: ${payload.message}.${errorDetails}`,
    );
  }

  return payload;
};

const postJson = async <T extends JsonValue>(
  path: string,
  token: string,
  body: JsonObject,
) =>
  requestJson<T>(path, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });

const patchJson = async <T extends JsonValue>(
  path: string,
  token: string,
  body?: JsonObject,
) =>
  requestJson<T>(path, {
    method: "PATCH",
    headers: authHeaders(token),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

const getJson = async <T extends JsonValue>(path: string, token: string) =>
  requestJson<T>(path, {
    headers: authHeaders(token),
  });

const postMultipart = async <T extends JsonValue>(
  path: string,
  token: string,
  formData: FormData,
): Promise<ApiResponse<T>> => {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: authHeaders(token),
    body: formData,
  });

  const payload = (await response.json()) as ApiResponse<T> & {
    errors?: Record<string, string[]>;
  };

  if (!response.ok) {
    const errorDetails = payload.errors ? ` ${JSON.stringify(payload.errors)}` : "";
    throw new Error(`POST ${path} failed with ${response.status}: ${payload.message}.${errorDetails}`);
  }

  return payload;
};

const main = async () => {
  const stamp = Date.now();
  const healthResponse = await fetch(`${baseUrl}/health`);
  assert(healthResponse.ok, `Health check failed with status ${healthResponse.status}`);

  const schoolAdminLogin = await requestJson<{
    accessToken: string;
    refreshToken: string;
    activeContext: { schoolId: string | null; schoolRole: string | null };
    user: { email: string };
  }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: schoolAdminEmail,
      password: schoolAdminPassword,
    }),
  });

  const token = schoolAdminLogin.data.accessToken;
  const schoolId = schoolAdminLogin.data.activeContext.schoolId;

  assert(schoolId, "Seeded school admin login did not return an active school context");

  const superadminLogin = await requestJson<{
    accessToken: string;
    refreshToken: string;
    activeContext: { schoolId: string | null; schoolRole: string | null };
    user: { email: string };
  }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: superadminEmail,
      password: superadminPassword,
    }),
  });

  const superadminToken = superadminLogin.data.accessToken;

  const me = await getJson<{
    activeContext: { schoolId: string | null; schoolRole: string | null };
    user: { email: string };
  }>("/api/auth/me", token);

  const teacher = await postJson<JsonObject>("/api/users", token, {
    role: "TEACHER",
    email: `smoke-teacher-${stamp}@educore.local`,
    password: "Teacher123!",
    firstName: "Smoke",
    lastName: "Teacher",
    phone: "08000005000",
    employeeId: `SMK-EMP-${stamp}`,
  });

  const student = await postJson<JsonObject>("/api/users", token, {
    role: "STUDENT",
    email: `smoke-student-${stamp}@educore.local`,
    password: "Student123!",
    firstName: "Smoke",
    lastName: "Student",
    phone: "08000005001",
    admissionNumber: `SMK-ADM-${stamp}`,
  });

  const teacherData = teacher.data as JsonObject;
  const studentData = student.data as JsonObject;
  const teacherProfile = teacherData.teacherProfile as JsonObject;
  const studentProfile = studentData.studentProfile as JsonObject;
  const studentUser = studentData.user as JsonObject;
  const teacherMembershipId = String(teacherData.membershipId);
  const teacherId = String(teacherProfile.id);
  const studentId = String(studentProfile.id);
  const studentUserId = String(studentUser.id);

  const studentLogin = await requestJson<{
    accessToken: string;
    refreshToken: string;
    activeContext: { schoolId: string | null; schoolRole: string | null };
    user: { email: string };
  }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: `smoke-student-${stamp}@educore.local`,
      password: "Student123!",
    }),
  });

  await postJson<null>("/api/auth/change-password", studentLogin.data.accessToken, {
    currentPassword: "Student123!",
    newPassword: "Student123!Changed",
  });

  const changedStudentLogin = await requestJson<{
    accessToken: string;
    refreshToken: string;
    activeContext: { schoolId: string | null; schoolRole: string | null };
    user: { email: string };
  }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: `smoke-student-${stamp}@educore.local`,
      password: "Student123!Changed",
    }),
  });

  await requestJson<JsonObject>("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({
      email: `smoke-student-${stamp}@educore.local`,
    }),
  });

  const createdClass = await postJson<JsonObject>("/api/classes", token, {
    name: `Smoke Class ${stamp}`,
  });
  const classId = String((createdClass.data as JsonObject).id);

  await patchJson<JsonObject>(`/api/classes/${classId}/teacher`, token, {
    teacherId,
  });
  const classWithStudent = await postJson<JsonObject>(`/api/classes/${classId}/students`, token, {
    studentIds: [studentId],
  });

  const today = new Date().toISOString();

  const attendance = await postJson<JsonValue[]>("/api/attendance/mark", token, {
    classId,
    date: today,
    records: [{ studentId, status: "PRESENT" }],
  });
  const attendanceSummary = await getJson<JsonObject>(
    `/api/attendance/summary?classId=${classId}&dateFrom=${encodeURIComponent(today)}&dateTo=${encodeURIComponent(today)}`,
    token,
  );

  const results = await postJson<JsonValue[]>("/api/results/record", token, {
    classId,
    subject: "Mathematics",
    academicSession: "2025/2026",
    term: "FIRST",
    assessmentType: "EXAM",
    records: [{ studentId, score: 91 }],
  });
  const resultsSummary = await getJson<JsonObject>(
    `/api/results/summary?classId=${classId}&academicSession=2025%2F2026&term=FIRST&assessmentType=EXAM`,
    token,
  );

  const parent = await postJson<JsonObject>("/api/parents", token, {
    studentId,
    email: `smoke-parent-${stamp}@educore.local`,
    password: "Parent123!",
    firstName: "Smoke",
    lastName: "Parent",
    phone: "08000005002",
    relationship: "Guardian",
  });

  const payment = await postJson<JsonObject>("/api/payments", token, {
    studentId,
    amount: 12500,
    description: "Smoke fee",
  });
  const paymentId = String((payment.data as JsonObject).id);
  const paidPayment = await patchJson<JsonObject>(`/api/payments/${paymentId}/status`, token, {
    status: "SUCCESS",
  });

  const notice = await postJson<JsonObject>("/api/notices", token, {
    title: `Smoke Notice ${stamp}`,
    body: "Smoke notice body.",
    audience: "ALL",
  });
  const notices = await getJson<JsonValue[]>("/api/notices", token);

  const calendar = await postJson<JsonObject>("/api/calendar", token, {
    title: `Smoke Event ${stamp}`,
    description: "Smoke event body.",
    startAt: new Date(Date.now() + 86_400_000).toISOString(),
    endAt: new Date(Date.now() + 90_000_000).toISOString(),
  });
  const calendarEvents = await getJson<JsonValue[]>("/api/calendar", token);

  const book = await postJson<JsonObject>("/api/library", token, {
    title: `Smoke Book ${stamp}`,
    author: "Educore",
    category: "Smoke",
    copiesTotal: 2,
    copiesAvailable: 2,
  });
  const bookId = String((book.data as JsonObject).id);
  const updatedBook = await patchJson<JsonObject>(`/api/library/${bookId}`, token, {
    copiesAvailable: 1,
  });
  const books = await getJson<JsonValue[]>(`/api/library?search=${stamp}`, token);

  const message = await postJson<JsonObject>("/api/messages", token, {
    subject: `Smoke Message ${stamp}`,
    body: "Smoke message body.",
    recipientId: studentUserId,
  });
  const messageId = String((message.data as JsonObject).id);
  const readMessage = await patchJson<JsonObject>(`/api/messages/${messageId}/read`, token);
  const sentMessages = await getJson<JsonValue[]>("/api/messages?box=sent", token);

  const schoolDashboard = await getJson<JsonObject>("/api/dashboard/school", token);
  const platformDashboard = await getJson<JsonObject>("/api/dashboard/platform", superadminToken);

  assert((schoolDashboard.data as JsonObject).scope === "SCHOOL", "School dashboard scope mismatch");
  assert(
    (platformDashboard.data as JsonObject).scope === "PLATFORM",
    "Platform dashboard scope mismatch",
  );

  const suspendedMembership = await patchJson<JsonObject>(
    `/api/users/memberships/${teacherMembershipId}/status`,
    token,
    {
      status: "SUSPENDED",
    },
  );
  const activeStudentUser = await patchJson<JsonObject>(
    `/api/users/${studentUserId}/active`,
    superadminToken,
    {
      isActive: true,
    },
  );
  const activeSchool = await patchJson<JsonObject>(
    `/api/schools/${schoolId}/status`,
    superadminToken,
    {
      status: "ACTIVE",
    },
  );
  const subscription = await postJson<JsonObject>("/api/subscriptions", superadminToken, {
    schoolId,
    plan: "STANDARD",
    status: "ACTIVE",
    amount: 50000,
    currency: "NGN",
    startsAt: new Date().toISOString(),
    endsAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    notes: "Smoke subscription",
  });
  const subscriptionId = String((subscription.data as JsonObject).id);
  const subscriptionPayment = await postJson<JsonObject>(
    `/api/subscriptions/${subscriptionId}/payments`,
    superadminToken,
    {
      amount: 50000,
      currency: "NGN",
      status: "SUCCESS",
      reference: `SMK-SUB-${stamp}`,
      paidAt: new Date().toISOString(),
    },
  );
  const subscriptions = await getJson<JsonObject>(
    `/api/subscriptions?schoolId=${schoolId}&limit=5`,
    superadminToken,
  );

  const uploadForm = new FormData();
  uploadForm.append(
    "file",
    new Blob([`Educore smoke upload ${stamp}`], { type: "text/plain" }),
    `smoke-${stamp}.txt`,
  );
  uploadForm.append("purpose", "DOCUMENT");
  const uploadedFile = await postMultipart<JsonObject>("/api/uploads", token, uploadForm);
  const files = await getJson<JsonObject>("/api/uploads?limit=5", token);
  const auditLogs = await getJson<JsonObject>("/api/audit?limit=10", token);
  const auditData = auditLogs.data as JsonObject;
  const recentAuditLogs = auditData.data as JsonValue[];
  const filesData = files.data as JsonObject;
  const visibleFiles = filesData.data as JsonValue[];
  const subscriptionsData = subscriptions.data as JsonObject;
  const visibleSubscriptions = subscriptionsData.data as JsonValue[];

  const refreshed = await requestJson<{ accessToken: string; refreshToken: string }>(
    "/api/auth/refresh",
    {
      method: "POST",
      body: JSON.stringify({
        refreshToken: schoolAdminLogin.data.refreshToken,
      }),
    },
  );

  await requestJson<null>("/api/auth/logout", {
    method: "POST",
    body: JSON.stringify({
      refreshToken: refreshed.data.refreshToken,
    }),
  });

  console.log("HTTP smoke test passed.");
  console.log(
    JSON.stringify(
      {
        baseUrl,
        admin: me.data.user.email,
        schoolId,
        teacherId,
        studentId,
        classId,
        classStudentsCount: (classWithStudent.data as JsonObject).studentsCount,
        attendanceSaved: attendance.data.length,
        attendanceRate: attendanceSummary.data.attendanceRate,
        resultsSaved: results.data.length,
        averageScore: resultsSummary.data.averageScore,
        parentLinked: (parent.data as JsonObject).relationship,
        paymentStatus: (paidPayment.data as JsonObject).status,
        noticeId: (notice.data as JsonObject).id,
        noticesVisible: notices.data.length,
        calendarId: (calendar.data as JsonObject).id,
        calendarEventsVisible: calendarEvents.data.length,
        bookCopiesAvailable: (updatedBook.data as JsonObject).copiesAvailable,
        booksFound: books.data.length,
        messageStatus: (readMessage.data as JsonObject).status,
        sentMessages: sentMessages.data.length,
        dashboardSchoolScope: (schoolDashboard.data as JsonObject).scope,
        dashboardPlatformScope: (platformDashboard.data as JsonObject).scope,
        membershipStatus: (suspendedMembership.data as JsonObject).status,
        userIsActive: (activeStudentUser.data as JsonObject).isActive,
        schoolStatus: (activeSchool.data as JsonObject).status,
        subscriptionPlan: (subscription.data as JsonObject).plan,
        subscriptionPaymentStatus: (subscriptionPayment.data as JsonObject).status,
        subscriptionsVisible: visibleSubscriptions.length,
        uploadedFile: (uploadedFile.data as JsonObject).originalName,
        filesVisible: visibleFiles.length,
        auditLogsVisible: recentAuditLogs.length,
        changedPasswordUser: changedStudentLogin.data.user.email,
      },
      null,
      2,
    ),
  );
};

main().catch((error) => {
  console.error("HTTP smoke test failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
