type MemberInviteParams = {
  memberName: string;
  teamName: string;
  email: string;
  tempPassword?: string;
  loginUrl: string;
};

export function memberInviteEmail(params: MemberInviteParams) {
  const subject = `You've been added to ${params.teamName} on UpForge`;

  if (params.tempPassword) {
    return {
      subject,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1a1a1a;">Welcome to UpForge</h2>
          <p>Hi ${params.memberName},</p>
          <p>You've been added to <strong>${params.teamName}</strong> on UpForge. An account has been created for you.</p>
          <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
            <tr>
              <td style="padding: 8px; border: 1px solid #e5e5e5; font-weight: 600;">Email</td>
              <td style="padding: 8px; border: 1px solid #e5e5e5;">${params.email}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border: 1px solid #e5e5e5; font-weight: 600;">Temporary Password</td>
              <td style="padding: 8px; border: 1px solid #e5e5e5; font-family: monospace;">${params.tempPassword}</td>
            </tr>
          </table>
          <p><a href="${params.loginUrl}" style="display: inline-block; padding: 10px 20px; background: #1a1a1a; color: #fff; text-decoration: none; border-radius: 6px;">Log In</a></p>
          <p>Please log in and change your password.</p>
          <p style="color: #737373; font-size: 14px;">— UpForge</p>
        </div>
      `,
    };
  }

  return {
    subject,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">New Team Added</h2>
        <p>Hi ${params.memberName},</p>
        <p>You've been added to <strong>${params.teamName}</strong> on UpForge.</p>
        <p>You can now view this team's attendance and deposit information from your dashboard.</p>
        <p><a href="${params.loginUrl}" style="display: inline-block; padding: 10px 20px; background: #1a1a1a; color: #fff; text-decoration: none; border-radius: 6px;">Go to Dashboard</a></p>
        <p style="color: #737373; font-size: 14px;">— UpForge</p>
      </div>
    `,
  };
}
