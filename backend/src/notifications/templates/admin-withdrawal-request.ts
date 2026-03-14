export function buildAdminWithdrawalRequestTemplate(params: {
  username: string | null;
  email: string;
  amountKobo: number;
}) {
  const displayName = params.username ? `@${params.username}` : params.email;
  const amountNaira = (params.amountKobo / 100).toFixed(2);

  return {
    subject: `Withdrawal Request: ${displayName}`,
    text: `Hi Ghost,

${displayName} has placed a withdrawal request for ₦${amountNaira}.

Log into the admin panel to review and confirm this request.
`,
  };
}
