// Unique email prefixes per test file to prevent cross-contamination
export const AUTH_PREFIX = 'e2e-auth-';
export const TEAM_PREFIX = 'e2e-team-';
export const PROG_PREFIX = 'e2e-prog-';
export const MEMBER_PREFIX = 'e2e-member-';
export const HOLIDAY_PREFIX = 'e2e-holiday-';
export const ATTENDANCE_PREFIX = 'e2e-attendance-';
export const DEPOSITS_PREFIX = 'e2e-deposits-';
export const SCHEDULE_PREFIX = 'e2e-schedule-';
export const ROUTE_PREFIX = 'e2e-route-';
export const MEMBER_DASH_PREFIX = 'e2e-mdash-';
export const NOTIFICATION_PREFIX = 'e2e-ntf-';
export const ADMIN_DASH_PREFIX = 'e2e-admin-';
export const STANDALONE_PREFIX = 'e2e-standalone-';
export const SETUP_PREFIX = 'e2e-setup-';

export const TEST_CRON_SECRET = 'e2e-test-cron-secret';

export const TEST_PASSWORD = 'Test1234!';

// Setup project user (shared via storageState)
export const ADMIN_EMAIL = `${SETUP_PREFIX}admin@test.com`;
export const ADMIN_NAME = 'E2E Admin';
export const ADMIN_TEAM_NAME = 'E2E Test Team';
export const ADMIN_PROGRAM_NAME = 'E2E Test Program';

// Super Admin user (shared via storageState)
export const SUPER_ADMIN_EMAIL = `${SETUP_PREFIX}superadmin@test.com`;
export const SUPER_ADMIN_NAME = 'E2E Super Admin';
