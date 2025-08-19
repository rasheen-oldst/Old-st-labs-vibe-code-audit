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
 * Send user credentials email with direct login information
 * @param to Recipient email address
 * @param firstName First name of the recipient
 * @param inviterName Name of the person who sent the invitation
 * @param companyName Name of the company
 * @param role User role (administrator, user, viewer)
 * @param username Generated username for the user
 * @param temporaryPassword Generated password for the user
 * @returns Promise<boolean> Success status
 */
export async function sendUserCredentialsEmail(
  to: string,
  firstName: string,
  inviterName: string,
  companyName: string,
  role: string,
  username: string,
  temporaryPassword: string
): Promise<boolean> {
  const subject = `Your Buybill account has been created for ${companyName}`;
  const baseUrl = process.env.APP_URL || 'https://buybill.co';
  const loginLink = `${baseUrl}/auth`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #F6F9FC; padding: 20px; border-bottom: 3px solid #5469D4;">
        <h1 style="color: #2E3748; margin: 0;">Buybill</h1>
      </div>
      <div style="padding: 20px; background-color: #ffffff;">
        <h2 style="color: #2E3748;">Your Account is Ready!</h2>
        <p>Hello ${firstName},</p>
        <p>${inviterName} has created a Buybill account for you at ${companyName} with the role of <strong>${role}</strong>.</p>
        <p>Buybill is a business operations management platform that helps organizations streamline document handling, vendor relationships, and supply chain management.</p>
        
        <div style="background-color: #F8F9FA; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #5469D4;">
          <h3 style="color: #2E3748; margin-top: 0;">Your Login Details</h3>
          <p><strong>Username:</strong> <span style="font-family: monospace; background: #E9ECEF; padding: 2px 6px; border-radius: 3px;">${username}</span></p>
          <p><strong>Temporary Password:</strong> <span style="font-family: monospace; background: #E9ECEF; padding: 2px 6px; border-radius: 3px;">${temporaryPassword}</span></p>
        </div>
        
        <div style="margin: 30px 0; text-align: center;">
          <a href="${loginLink}" style="background-color: #5469D4; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block; font-weight: bold;">Login to Buybill</a>
        </div>
        
        <div style="background-color: #FFF3CD; padding: 15px; border-radius: 6px; border: 1px solid #FFEAA7; margin: 20px 0;">
          <h4 style="color: #856404; margin-top: 0; margin-bottom: 10px;">🔒 Important Security Notice</h4>
          <p style="color: #856404; margin: 0; font-size: 14px;">Please change your password immediately after your first login for security purposes. You can do this in your account settings.</p>
        </div>
        
        <p>If you have any questions, please contact your administrator or reply to this email.</p>
      </div>
      <div style="padding: 20px; background-color: #F6F9FC; color: #6B7280; font-size: 12px; text-align: center;">
        <p>This is an automated message from Buybill. Please do not reply to this email.</p>
      </div>
    </div>
  `;
  
  const text = `
    Hello ${firstName},
    
    ${inviterName} has created a Buybill account for you at ${companyName} with the role of ${role}.
    
    Your Login Details:
    Username: ${username}
    Temporary Password: ${temporaryPassword}
    
    Login at: ${loginLink}
    
    IMPORTANT: Please change your password immediately after your first login for security purposes.
    
    If you have any questions, please contact your administrator.
    
    This is an automated message from Buybill. Please do not reply to this email.
  `;
  
  return sendEmail({
    to,
    subject,
    html,
    text,
  });
}

/**
 * Send a user invitation email (legacy function - kept for backwards compatibility)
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