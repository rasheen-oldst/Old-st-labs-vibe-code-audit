// server/notifications.ts - SendGrid email notification service
import { storage } from "./storage";

// SendGrid email service using the blueprint pattern
interface EmailParams {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
}

export async function sendEmail(params: EmailParams): Promise<boolean> {
  try {
    if (!process.env.SENDGRID_API_KEY) {
      console.error("SENDGRID_API_KEY environment variable not set");
      return false;
    }
    
    const sgMail = await import('@sendgrid/mail');
    const mailService = sgMail.default;
    mailService.setApiKey(process.env.SENDGRID_API_KEY);

    await mailService.send({
      to: params.to,
      from: params.from,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    
    console.log(`Email sent successfully to ${params.to}`);
    return true;
  } catch (error) {
    console.error('SendGrid email error:', error);
    return false;
  }
}

// Generate system notification email content
export function generateSystemNotificationEmail(user: any, company: any, notifications: any[]): { subject: string; html: string; text: string } {
  const baseUrl = process.env.REPLIT_DOMAIN || 'http://localhost:5000';
  
  const subject = `${notifications.length > 1 ? 'Important Updates' : 'Important Update'} for ${company.name} - Action Required`;
  
  const notificationItems = notifications.map(notification => {
    const actionUrl = `${baseUrl}${notification.actionUrl}`;
    return `
      <tr>
        <td style="padding: 15px; border-bottom: 1px solid #e5e7eb;">
          <h3 style="margin: 0 0 8px 0; color: #1f2937; font-size: 16px;">
            ${notification.title}
          </h3>
          <p style="margin: 0 0 12px 0; color: #6b7280; font-size: 14px;">
            ${notification.description}
          </p>
          <a href="${actionUrl}" 
             style="display: inline-block; background-color: #3b82f6; color: white; padding: 8px 16px; text-decoration: none; border-radius: 6px; font-size: 14px; font-weight: 500;">
            ${notification.actionText}
          </a>
        </td>
      </tr>
    `;
  }).join('');

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f9fafb;">
  <div style="max-width: 600px; margin: 0 auto; background-color: white;">
    <!-- Header -->
    <div style="background-color: #1f2937; padding: 24px; text-align: center;">
      <h1 style="margin: 0; color: white; font-size: 24px; font-weight: 600;">
        Buybill Business Operations
      </h1>
    </div>
    
    <!-- Content -->
    <div style="padding: 32px 24px;">
      <h2 style="margin: 0 0 16px 0; color: #1f2937; font-size: 20px;">
        Hello ${user.firstName},
      </h2>
      
      <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 16px; line-height: 1.5;">
        We have ${notifications.length > 1 ? 'important updates' : 'an important update'} 
        regarding your business operations that require${notifications.length > 1 ? '' : 's'} your attention.
      </p>
      
      <!-- Notifications Table -->
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
        ${notificationItems}
      </table>
      
      <div style="margin-top: 32px; padding: 16px; background-color: #f3f4f6; border-radius: 8px;">
        <p style="margin: 0; color: #374151; font-size: 14px;">
          <strong>Need help?</strong> Visit your 
          <a href="${baseUrl}/dashboard" style="color: #3b82f6; text-decoration: none;">Buybill dashboard</a> 
          or contact our support team at 
          <a href="mailto:dan@buybill.co" style="color: #3b82f6; text-decoration: none;">dan@buybill.co</a>
        </p>
      </div>
    </div>
    
    <!-- Footer -->
    <div style="background-color: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
      <p style="margin: 0; color: #6b7280; font-size: 12px;">
        You're receiving this because you have system notifications enabled for ${company.name}.
        <br>
        <a href="${baseUrl}/settings?tab=notifications" style="color: #3b82f6; text-decoration: none;">
          Manage your notification preferences
        </a>
      </p>
    </div>
  </div>
</body>
</html>
  `;

  const text = `
Hello ${user.firstName},

We have ${notifications.length > 1 ? 'important updates' : 'an important update'} regarding your business operations that require${notifications.length > 1 ? '' : 's'} your attention.

${notifications.map(notification => `
${notification.title}
${notification.description}
Take action: ${baseUrl}${notification.actionUrl}
`).join('\n')}

Need help? Visit your Buybill dashboard at ${baseUrl}/dashboard or contact our support team at dan@buybill.co

You're receiving this because you have system notifications enabled for ${company.name}.
Manage your notification preferences: ${baseUrl}/settings?tab=notifications
  `;

  return { subject, html, text };
}

// Generate business insight email content
export function generateBusinessInsightEmail(user: any, company: any, insights: any[]): { subject: string; html: string; text: string } {
  const baseUrl = process.env.REPLIT_DOMAIN || 'http://localhost:5000';
  
  const subject = `Business Growth Opportunities for ${company.name}`;
  
  const insightItems = insights.map(insight => {
    const actionUrl = `${baseUrl}${insight.actionUrl}`;
    return `
      <tr>
        <td style="padding: 15px; border-bottom: 1px solid #e5e7eb;">
          <h3 style="margin: 0 0 8px 0; color: #059669; font-size: 16px;">
            ${insight.title}
          </h3>
          <p style="margin: 0 0 12px 0; color: #6b7280; font-size: 14px;">
            ${insight.description}
          </p>
          <div style="margin: 8px 0;">
            <span style="display: inline-block; background-color: #dcfce7; color: #166534; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 500;">
              ${insight.category}
            </span>
          </div>
          <a href="${actionUrl}" 
             style="display: inline-block; background-color: #059669; color: white; padding: 8px 16px; text-decoration: none; border-radius: 6px; font-size: 14px; font-weight: 500;">
            Learn More
          </a>
        </td>
      </tr>
    `;
  }).join('');

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f9fafb;">
  <div style="max-width: 600px; margin: 0 auto; background-color: white;">
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #059669 0%, #10b981 100%); padding: 24px; text-align: center;">
      <h1 style="margin: 0; color: white; font-size: 24px; font-weight: 600;">
        Buybill Business Insights
      </h1>
    </div>
    
    <!-- Content -->
    <div style="padding: 32px 24px;">
      <h2 style="margin: 0 0 16px 0; color: #1f2937; font-size: 20px;">
        Hello ${user.firstName},
      </h2>
      
      <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 16px; line-height: 1.5;">
        Based on your business profile and industry trends, we've identified some opportunities 
        to help ${company.name} grow and improve its operations.
      </p>
      
      <!-- Insights Table -->
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
        ${insightItems}
      </table>
      
      <div style="margin-top: 32px; padding: 16px; background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px;">
        <p style="margin: 0; color: #166534; font-size: 14px;">
          <strong>💡 Pro Tip:</strong> Implementing these suggestions can help improve your business maturity score 
          and unlock new growth opportunities.
        </p>
      </div>
    </div>
    
    <!-- Footer -->
    <div style="background-color: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
      <p style="margin: 0; color: #6b7280; font-size: 12px;">
        You're receiving this because you have educational emails enabled for ${company.name}.
        <br>
        <a href="${baseUrl}/settings?tab=notifications" style="color: #059669; text-decoration: none;">
          Manage your notification preferences
        </a>
      </p>
    </div>
  </div>
</body>
</html>
  `;

  const text = `
Hello ${user.firstName},

Based on your business profile and industry trends, we've identified some opportunities to help ${company.name} grow and improve its operations.

${insights.map(insight => `
${insight.title} (${insight.category})
${insight.description}
Learn more: ${baseUrl}${insight.actionUrl}
`).join('\n')}

Pro Tip: Implementing these suggestions can help improve your business maturity score and unlock new growth opportunities.

You're receiving this because you have educational emails enabled for ${company.name}.
Manage your notification preferences: ${baseUrl}/settings?tab=notifications
  `;

  return { subject, html, text };
}

// Check for system notifications that need to be sent
export async function checkSystemNotifications(userId: number): Promise<any[]> {
  try {
    const user = await storage.getUser(userId);
    if (!user?.companyId) return [];
    
    const company = await storage.getCompany(user.companyId);
    if (!company) return [];
    
    const notifications: any[] = [];
    
    // Check for expiring insurances (within 30 days)
    const insurances = await storage.getInsurancesByCompany(company.id);
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    
    for (const insurance of insurances) {
      if (insurance.expiryDate && insurance.expiryDate <= thirtyDaysFromNow) {
        const daysLeft = Math.ceil((insurance.expiryDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
        notifications.push({
          title: `Insurance Certificate Expiring Soon`,
          description: `Your ${insurance.type} certificate expires in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}. Renew now to avoid compliance issues.`,
          actionText: 'Renew Insurance',
          actionUrl: '/insurances',
          category: 'compliance'
        });
      }
    }
    
    // Check for expiring contracts
    const contracts = await storage.getContractsByCompany(company.id);
    for (const contract of contracts) {
      if (contract.expiryDate && contract.expiryDate <= thirtyDaysFromNow) {
        const daysLeft = Math.ceil((contract.expiryDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
        notifications.push({
          title: `Contract Renewal Required`,
          description: `Your contract "${contract.name}" expires in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}. Review and renew to maintain supplier relationships.`,
          actionText: 'View Contract',
          actionUrl: '/contracts',
          category: 'contracts'
        });
      }
    }
    
    // Check for overdue documents
    const documents = await storage.getDocumentsByCompany(company.id);
    const now = new Date();
    for (const document of documents) {
      if (document.expirationDate && document.expirationDate < now && document.status !== 'expired') {
        notifications.push({
          title: `Document Expired`,
          description: `Your ${document.name} document has expired and needs immediate attention to maintain compliance.`,
          actionText: 'Update Document',
          actionUrl: '/documents',
          category: 'compliance'
        });
      }
    }
    
    return notifications;
  } catch (error) {
    console.error('Error checking system notifications:', error);
    return [];
  }
}

export function setupNotificationRoutes(app: Express) {
  // Get user notification preferences
  app.get("/api/notification-preferences", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    try {
      const user = await storage.getUser(req.user.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      res.json({
        emailNotificationFrequency: user.emailNotificationFrequency || "monthly",
        systemNotificationsEnabled: user.systemNotificationsEnabled !== false,
        educationalEmailsEnabled: user.educationalEmailsEnabled !== false,
        marketingEmailsEnabled: user.marketingEmailsEnabled === true,
      });
    } catch (error) {
      console.error('Error getting notification preferences:', error);
      res.status(500).json({ error: "Failed to get notification preferences" });
    }
  });
  
  // Update user notification preferences
  app.patch("/api/notification-preferences", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    try {
      const { emailNotificationFrequency, systemNotificationsEnabled, educationalEmailsEnabled, marketingEmailsEnabled } = req.body;
      
      // System notifications are always enabled (required)
      const updatedUser = await storage.updateUser(req.user.id, {
        emailNotificationFrequency: emailNotificationFrequency || "monthly",
        systemNotificationsEnabled: true, // Always true for required notifications
        educationalEmailsEnabled: educationalEmailsEnabled !== false,
        marketingEmailsEnabled: marketingEmailsEnabled === true,
      });
      
      res.json({ success: true, user: updatedUser });
    } catch (error) {
      console.error('Error updating notification preferences:', error);
      res.status(500).json({ error: "Failed to update notification preferences" });
    }
  });
  
  // Send test notification
  app.post("/api/send-test-notification", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    try {
      const user = await storage.getUser(req.user.id);
      if (!user?.companyId) {
        return res.status(400).json({ error: "No company associated with user" });
      }
      
      const company = await storage.getCompany(user.companyId);
      if (!company) {
        return res.status(404).json({ error: "Company not found" });
      }
      
      const testNotifications = [{
        title: 'Test Notification - System is Working!',
        description: 'This is a test notification to confirm your email preferences are configured correctly. You will receive important business updates and alerts at this email address.',
        actionText: 'View Dashboard',
        actionUrl: '/dashboard',
        category: 'test'
      }];
      
      const emailContent = generateSystemNotificationEmail(user, company, testNotifications);
      
      const success = await sendEmail({
        to: user.email,
        from: 'notifications@buybill.co',
        subject: `Test Notification - ${company.name}`,
        html: emailContent.html,
        text: emailContent.text,
      });
      
      if (success) {
        res.json({ success: true, message: "Test notification sent successfully" });
      } else {
        res.status(500).json({ error: "Failed to send test notification" });
      }
    } catch (error) {
      console.error('Error sending test notification:', error);
      res.status(500).json({ error: "Failed to send test notification" });
    }
  });
}