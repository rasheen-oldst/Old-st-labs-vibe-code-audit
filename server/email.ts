import { MailService } from '@sendgrid/mail';

// Initialize SendGrid client if API key is available
let mailService: MailService | null = null;

if (process.env.SENDGRID_API_KEY) {
  mailService = new MailService();
  mailService.setApiKey(process.env.SENDGRID_API_KEY);
  console.log('SendGrid email service initialized');
} else {
  console.log('SendGrid API key not found. Email functionality disabled.');
}

interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  from?: string;
}

/**
 * Send an email using SendGrid
 * @param options Email options including to, subject, text/html content
 * @returns Promise<boolean> Success status
 */
export async function sendEmail(options: EmailOptions): Promise<boolean> {
  // Default from address - use verified SendGrid sender
  const from = options.from || 'dan@buybill.co';
  
  if (!mailService) {
    console.log('Email service not initialized. Cannot send email to:', options.to);
    return false;
  }

  try {
    await mailService.send({
      to: options.to,
      from: from as string, // Type assertion to string
      subject: options.subject,
      text: options.text || undefined,
      html: options.html || undefined,
    });
    console.log('Email sent successfully to:', options.to);
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

/**
 * Send a user invitation email
 * @param to Recipient email address
 * @param firstName First name of the recipient
 * @param inviterName Name of the person who sent the invitation
 * @param companyName Name of the company
 * @param role User role (administrator, user, viewer)
 * @param token Registration token for the user
 * @returns Promise<boolean> Success status
 */
export async function sendInvitationEmail(
  to: string,
  firstName: string,
  inviterName: string,
  companyName: string,
  role: string,
  token: string
): Promise<boolean> {
  const subject = `You've been invited to join ${companyName} on Buybill`;
  const baseUrl = process.env.APP_URL || 'https://buybill.co';
  const registrationLink = `${baseUrl}/auth?token=${token}`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #F6F9FC; padding: 20px; border-bottom: 3px solid #5469D4;">
        <h1 style="color: #2E3748; margin: 0;">Buybill</h1>
      </div>
      <div style="padding: 20px; background-color: #ffffff;">
        <h2 style="color: #2E3748;">You've been invited!</h2>
        <p>Hello ${firstName},</p>
        <p>${inviterName} has invited you to join ${companyName} on Buybill with the role of <strong>${role}</strong>.</p>
        <p>Buybill is a business operations management platform that helps organizations streamline document handling, vendor relationships, and supply chain management.</p>
        
        <div style="margin: 30px 0; text-align: center;">
          <a href="${registrationLink}" style="background-color: #5469D4; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block; font-weight: bold;">Accept Invitation</a>
        </div>
        
        <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
        <p style="word-break: break-all; color: #5469D4;">${registrationLink}</p>
        
        <p>This invitation will expire in 7 days.</p>
      </div>
      <div style="padding: 20px; background-color: #F6F9FC; color: #6B7280; font-size: 12px; text-align: center;">
        <p>This is an automated message from Buybill. Please do not reply to this email.</p>
      </div>
    </div>
  `;
  
  const text = `
    Hello ${firstName},
    
    ${inviterName} has invited you to join ${companyName} on Buybill with the role of ${role}.
    
    Buybill is a business operations management platform that helps organizations streamline document handling, vendor relationships, and supply chain management.
    
    Accept the invitation by visiting this link:
    ${registrationLink}
    
    This invitation will expire in 7 days.
    
    This is an automated message from Buybill. Please do not reply to this email.
  `;
  
  return sendEmail({
    to,
    subject,
    html,
    text,
  });
}