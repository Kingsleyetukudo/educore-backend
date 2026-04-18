import assert from "node:assert/strict";

process.env.NODE_ENV = "production";
process.env.PASSWORD_RESET_RETURN_TOKEN = "true";

const expectReject = async (
  label: string,
  fn: () => Promise<unknown>,
  statusCode?: number,
) => {
  try {
    await fn();
  } catch (error) {
    if (statusCode && typeof error === "object" && error && "statusCode" in error) {
      assert.equal((error as { statusCode: number }).statusCode, statusCode, label);
    }

    return;
  }

  throw new Error(`${label}: expected rejection`);
};

const main = async () => {
  const stamp = Date.now();
  const { authService } = await import("../src/modules/auth/auth.service");
  const { usersService } = await import("../src/modules/users/users.service");
  const { schoolsService } = await import("../src/modules/schools/schools.service");
  const { auditService } = await import("../src/modules/audit/audit.service");
  const { classesService } = await import("../src/modules/classes/classes.service");
  const { attendanceService } = await import("../src/modules/attendance/attendance.service");
  const { resultsService } = await import("../src/modules/results/results.service");
  const { paymentsService } = await import("../src/modules/payments/payments.service");
  const { studentsService } = await import("../src/modules/students/students.service");
  const { dashboardService } = await import("../src/modules/dashboard/dashboard.service");
  const { subscriptionsService } = await import("../src/modules/subscriptions/subscriptions.service");
  const { uploadsService } = await import("../src/modules/uploads/uploads.service");
  const { prisma, disconnectDB } = await import("../src/config/db");

  try {
    const superadminLogin = await authService.login({
      email: "superadmin@educore.local",
      password: "SuperAdmin123!",
    });
    const schoolAdminLogin = await authService.login({
      email: "admin@educore.local",
      password: "SchoolAdmin123!",
    });

    const superadmin = await prisma.user.findUniqueOrThrow({
      where: {
        email: "superadmin@educore.local",
      },
    });
    const schoolAdmin = await prisma.user.findUniqueOrThrow({
      where: {
        email: "admin@educore.local",
      },
    });

    const superadminActor = {
      userId: superadmin.id,
      email: superadmin.email,
      platformRole: superadmin.platformRole,
      schoolId: superadminLogin.activeContext.schoolId,
      schoolRole: superadminLogin.activeContext.schoolRole,
    };
    const schoolAdminActor = {
      userId: schoolAdmin.id,
      email: schoolAdmin.email,
      platformRole: schoolAdmin.platformRole,
      schoolId: schoolAdminLogin.activeContext.schoolId,
      schoolRole: schoolAdminLogin.activeContext.schoolRole,
    };

    assert.ok(schoolAdminActor.schoolId, "school admin should have an active school context");

    const otherSchool = await schoolsService.createSchool(superadminActor, {
      name: `Isolation School ${stamp}`,
      slug: `isolation-school-${stamp}`,
      email: `isolation-school-${stamp}@educore.local`,
      schoolAdmin: {
        firstName: "Isolation",
        lastName: "Admin",
        email: `isolation-admin-${stamp}@educore.local`,
        password: "SchoolAdmin123!",
      },
    });

    await expectReject(
      "school admin cannot list students from another school",
      () => studentsService.listStudents(schoolAdminActor, otherSchool.id),
      403,
    );

    await expectReject(
      "school admin cannot create parent through generic user creation",
      () =>
        usersService.createUser(schoolAdminActor, {
          role: "PARENT",
          email: `blocked-parent-${stamp}@educore.local`,
          password: "Parent123!",
          firstName: "Blocked",
          lastName: "Parent",
        }),
      403,
    );

    const teacherMembership = await usersService.createUser(schoolAdminActor, {
      role: "TEACHER",
      email: `test-teacher-${stamp}@educore.local`,
      password: "Teacher123!",
      firstName: "Test",
      lastName: "Teacher",
      employeeId: `TEST-EMP-${stamp}`,
    });
    const studentMembership = await usersService.createUser(schoolAdminActor, {
      role: "STUDENT",
      email: `test-student-${stamp}@educore.local`,
      password: "Student123!",
      firstName: "Test",
      lastName: "Student",
      admissionNumber: `TEST-ADM-${stamp}`,
    });

    const classRecord = await classesService.createClass(schoolAdminActor, {
      name: `Test Class ${stamp}`,
    });

    await classesService.assignTeacher(schoolAdminActor, classRecord.id, {
      teacherId: teacherMembership.teacherProfile?.id ?? null,
    });
    await classesService.addStudents(schoolAdminActor, classRecord.id, {
      studentIds: [studentMembership.studentProfile!.id],
    });

    const teacherLogin = await authService.login({
      email: `test-teacher-${stamp}@educore.local`,
      password: "Teacher123!",
    });
    const teacherUser = await prisma.user.findUniqueOrThrow({
      where: {
        email: `test-teacher-${stamp}@educore.local`,
      },
    });
    const teacherActor = {
      userId: teacherUser.id,
      email: teacherUser.email,
      platformRole: teacherUser.platformRole,
      schoolId: teacherLogin.activeContext.schoolId,
      schoolRole: teacherLogin.activeContext.schoolRole,
    };

    await expectReject("teacher cannot list school users", () => usersService.listUsers(teacherActor), 403);
    await expectReject(
      "teacher cannot create classes",
      () => classesService.createClass(teacherActor, { name: `Blocked Class ${stamp}` }),
      403,
    );
    await expectReject(
      "teacher cannot create payments",
      () =>
        paymentsService.createPayment(teacherActor, {
          studentId: studentMembership.studentProfile!.id,
          amount: 100,
        }),
      403,
    );
    await expectReject(
      "teacher cannot view platform dashboard",
      () => dashboardService.getPlatformOverview(teacherActor),
      403,
    );

    const attendance = await attendanceService.markAttendance(teacherActor, {
      classId: classRecord.id,
      date: new Date().toISOString(),
      records: [
        {
          studentId: studentMembership.studentProfile!.id,
          status: "PRESENT",
        },
      ],
    });

    assert.equal(attendance.length, 1, "teacher should mark attendance for assigned class");

    const results = await resultsService.recordResults(teacherActor, {
      classId: classRecord.id,
      subject: "Mathematics",
      academicSession: "2025/2026",
      term: "FIRST",
      assessmentType: "EXAM",
      records: [
        {
          studentId: studentMembership.studentProfile!.id,
          score: 80,
        },
      ],
    });

    assert.equal(results.length, 1, "teacher should record results for assigned class");

    await authService.changePassword(teacherActor.userId, {
      currentPassword: "Teacher123!",
      newPassword: "Teacher123!Changed",
    });
    const changedPasswordLogin = await authService.login({
      email: `test-teacher-${stamp}@educore.local`,
      password: "Teacher123!Changed",
    });
    assert.equal(
      changedPasswordLogin.user.email,
      `test-teacher-${stamp}@educore.local`,
      "changed password should allow login",
    );

    const passwordReset = await authService.forgotPassword({
      email: `test-student-${stamp}@educore.local`,
    });
    assert.ok(passwordReset.resetToken, "password reset token should be returned in tests");
    await authService.resetPassword({
      token: passwordReset.resetToken,
      newPassword: "Student123!Reset",
    });
    const resetPasswordLogin = await authService.login({
      email: `test-student-${stamp}@educore.local`,
      password: "Student123!Reset",
    });
    assert.equal(
      resetPasswordLogin.user.email,
      `test-student-${stamp}@educore.local`,
      "reset password should allow login",
    );

    const platformDashboard = await dashboardService.getPlatformOverview(superadminActor);
    const schoolDashboard = await dashboardService.getSchoolOverview(schoolAdminActor, {});
    const suspendedMembership = await usersService.updateMembershipStatus(
      schoolAdminActor,
      teacherMembership.membershipId,
      {
        status: "SUSPENDED",
      },
    );
    const reactivatedUser = await usersService.updateUserActive(
      superadminActor,
      studentMembership.user.id,
      {
        isActive: true,
      },
    );
    const suspendedSchool = await schoolsService.updateSchoolStatus(
      superadminActor,
      otherSchool.id,
      {
        status: "SUSPENDED",
      },
    );
    const subscription = await subscriptionsService.createSubscription(superadminActor, {
      schoolId: schoolAdminActor.schoolId!,
      plan: "STANDARD",
      status: "ACTIVE",
      amount: 50000,
      currency: "NGN",
      startsAt: new Date().toISOString(),
      endsAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    });
    const subscriptionPayment = await subscriptionsService.createSubscriptionPayment(
      superadminActor,
      subscription.id,
      {
        amount: 50000,
        currency: "NGN",
        status: "SUCCESS",
        reference: `TEST-SUB-${stamp}`,
        paidAt: new Date().toISOString(),
      },
    );
    const uploadedFile = await uploadsService.uploadFile(
      schoolAdminActor,
      {
        fieldname: "file",
        originalname: `test-upload-${stamp}.txt`,
        encoding: "7bit",
        mimetype: "text/plain",
        size: 24,
        destination: "uploads",
        filename: `test-upload-${stamp}.txt`,
        path: `uploads/test-upload-${stamp}.txt`,
        buffer: Buffer.from(""),
        stream: undefined as never,
      },
      {
        purpose: "DOCUMENT",
      },
    );
    const uploadedFiles = await uploadsService.listFiles(schoolAdminActor, {
      limit: 10,
    });
    const auditLogs = await auditService.listAuditLogs(schoolAdminActor, {
      limit: 10,
    });

    assert.equal(platformDashboard.scope, "PLATFORM", "superadmin should see platform dashboard");
    assert.equal(schoolDashboard.scope, "SCHOOL", "school admin should see school dashboard");
    assert.ok(
      schoolDashboard.people.students >= 1,
      "school dashboard should include student counts",
    );
    assert.equal(suspendedMembership.status, "SUSPENDED", "membership status should update");
    assert.equal(reactivatedUser.isActive, true, "superadmin should update user active status");
    assert.equal(suspendedSchool.status, "SUSPENDED", "superadmin should update school status");
    assert.equal(subscription.plan, "STANDARD", "superadmin should create subscriptions");
    assert.equal(subscriptionPayment.status, "SUCCESS", "superadmin should record subscription payments");
    assert.equal(uploadedFile.purpose, "DOCUMENT", "school admin should upload files");
    assert.ok(uploadedFiles.data.length > 0, "uploaded files should be listed");
    assert.ok(auditLogs.data.length > 0, "audit log list should include recent actions");

    console.log("Backend service tests passed.");
    console.log(
      JSON.stringify(
        {
          otherSchool: otherSchool.slug,
          teacher: teacherMembership.user.email,
          student: studentMembership.user.email,
          classId: classRecord.id,
          attendanceStatus: attendance[0]?.status,
          resultScore: results[0]?.score,
          dashboardScope: schoolDashboard.scope,
          membershipStatus: suspendedMembership.status,
          passwordReset: "ok",
          subscription: subscription.plan,
          uploadedFile: uploadedFile.originalName,
          auditLogs: auditLogs.meta.total,
        },
        null,
        2,
      ),
    );
  } finally {
    await disconnectDB();
  }
};

main().catch((error) => {
  console.error("Backend service tests failed.");
  console.error(error);
  process.exit(1);
});
