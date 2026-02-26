export function buildNewMessageNotificationEmail(params: {
  title: string;
  body: string;
  ctaUrl: string;
}) {
  return {
    subject: params.title,
    text: `${params.body}\n\nOpen in Ghost: ${params.ctaUrl}\n`,
  };
}
