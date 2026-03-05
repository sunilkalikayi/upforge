import { toRupees } from '@/lib/utils';

type AbsenceDebitParams = {
  memberName: string;
  teamName: string;
  programName: string;
  date: string;
  penaltyAmount: number;
  remainingBalance: number;
};

export function absenceDebitEmail(params: AbsenceDebitParams) {
  const penalty = toRupees(params.penaltyAmount);
  const balance = toRupees(params.remainingBalance);
  const isNegative = params.remainingBalance < 0;

  return {
    subject: `Attendance Penalty — ${penalty} debited from your deposit`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">Attendance Penalty</h2>
        <p>Hi ${params.memberName},</p>
        <p>You were marked <strong>absent</strong> on <strong>${params.date}</strong> in the following program:</p>
        <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
          <tr>
            <td style="padding: 8px; border: 1px solid #e5e5e5; font-weight: 600;">Team</td>
            <td style="padding: 8px; border: 1px solid #e5e5e5;">${params.teamName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border: 1px solid #e5e5e5; font-weight: 600;">Program</td>
            <td style="padding: 8px; border: 1px solid #e5e5e5;">${params.programName}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border: 1px solid #e5e5e5; font-weight: 600;">Penalty Deducted</td>
            <td style="padding: 8px; border: 1px solid #e5e5e5; color: #dc2626;">${penalty}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border: 1px solid #e5e5e5; font-weight: 600;">Remaining Balance</td>
            <td style="padding: 8px; border: 1px solid #e5e5e5;${isNegative ? ' color: #dc2626;' : ''}">${balance}</td>
          </tr>
        </table>
        ${isNegative ? '<p style="color: #dc2626; font-weight: 600;">Your balance is now negative. Please contact your team admin.</p>' : ''}
        <p style="color: #737373; font-size: 14px;">— UpForge</p>
      </div>
    `,
  };
}
