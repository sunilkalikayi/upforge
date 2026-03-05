import { toRupees } from '@/lib/utils';

type DepositExhaustedParams = {
  memberName: string;
  teamName: string;
  programName: string;
  currentBalance: number;
};

export function depositExhaustedEmail(params: DepositExhaustedParams) {
  const balance = toRupees(params.currentBalance);

  return {
    subject: 'Deposit Exhausted — Your balance has reached ₹0',
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #dc2626;">Deposit Exhausted</h2>
        <p>Hi ${params.memberName},</p>
        <p>Your deposit for <strong>${params.programName}</strong> (${params.teamName}) has been fully used.</p>
        <p>Current balance: <strong style="color: #dc2626;">${balance}</strong></p>
        <p>Future absences will result in a negative balance. Please contact your team admin to add funds.</p>
        <p style="color: #737373; font-size: 14px;">— UpForge</p>
      </div>
    `,
  };
}
