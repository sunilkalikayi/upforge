import { toRupees } from '@/lib/utils';

type WeeklySummaryMember = {
  name: string;
  daysPresent: number;
  daysAbsent: number;
  totalPenalties: number;
  currentBalance: number;
};

type WeeklySummaryProgram = {
  name: string;
  workingDays: number;
  paymentActive: boolean;
  members: WeeklySummaryMember[];
  attendancePercentage: number;
  totalPenalties: number;
  totalDeposits: number;
};

export type WeeklySummaryParams = {
  adminName: string;
  teamName: string;
  weekStart: string;
  weekEnd: string;
  programs: WeeklySummaryProgram[];
};

export function weeklySummaryEmail(params: WeeklySummaryParams) {
  const programSections = params.programs
    .map((prog) => {
      const memberRows = prog.members
        .map(
          (m) => `
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #e5e5e5;">${m.name}</td>
            <td style="padding: 6px 8px; border: 1px solid #e5e5e5; text-align: center;">${m.daysPresent}</td>
            <td style="padding: 6px 8px; border: 1px solid #e5e5e5; text-align: center;">${m.daysAbsent}</td>
            ${prog.paymentActive ? `<td style="padding: 6px 8px; border: 1px solid #e5e5e5; text-align: right; color: #dc2626;">${m.totalPenalties > 0 ? toRupees(m.totalPenalties) : '—'}</td>` : ''}
            ${prog.paymentActive ? `<td style="padding: 6px 8px; border: 1px solid #e5e5e5; text-align: right;${m.currentBalance < 0 ? ' color: #dc2626;' : ''}">${toRupees(m.currentBalance)}</td>` : ''}
          </tr>`,
        )
        .join('');

      return `
        <h3 style="margin-top: 24px; color: #1a1a1a;">${prog.name}</h3>
        <p style="color: #737373; font-size: 14px;">
          ${prog.workingDays} working day${prog.workingDays !== 1 ? 's' : ''} &middot;
          ${prog.attendancePercentage}% overall attendance
        </p>
        <table style="border-collapse: collapse; width: 100%; font-size: 14px;">
          <thead>
            <tr style="background: #f5f5f5;">
              <th style="padding: 6px 8px; border: 1px solid #e5e5e5; text-align: left;">Member</th>
              <th style="padding: 6px 8px; border: 1px solid #e5e5e5; text-align: center;">Present</th>
              <th style="padding: 6px 8px; border: 1px solid #e5e5e5; text-align: center;">Absent</th>
              ${prog.paymentActive ? '<th style="padding: 6px 8px; border: 1px solid #e5e5e5; text-align: right;">Penalties</th>' : ''}
              ${prog.paymentActive ? '<th style="padding: 6px 8px; border: 1px solid #e5e5e5; text-align: right;">Balance</th>' : ''}
            </tr>
          </thead>
          <tbody>${memberRows}</tbody>
        </table>
        ${
          prog.paymentActive
            ? `<p style="font-size: 13px; color: #737373; margin-top: 8px;">
                Total penalties this week: ${toRupees(prog.totalPenalties)} &middot;
                Total deposits this week: ${toRupees(prog.totalDeposits)}
              </p>`
            : ''
        }
      `;
    })
    .join('');

  return {
    subject: `Weekly Summary — ${params.teamName} — ${params.weekStart} to ${params.weekEnd}`,
    html: `
      <div style="font-family: sans-serif; max-width: 700px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">Weekly Summary</h2>
        <p>Hi ${params.adminName},</p>
        <p>Here is the attendance and financial summary for <strong>${params.teamName}</strong> for the week of <strong>${params.weekStart}</strong> to <strong>${params.weekEnd}</strong>.</p>
        ${programSections}
        <p style="color: #737373; font-size: 14px; margin-top: 24px;">— UpForge</p>
      </div>
    `,
  };
}
