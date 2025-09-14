import type { Express } from "express";
import { z } from "zod";
import { db } from "./db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";

// Notification preferences schema
const notificationPrefsSchema = z.object({
  emailNotificationFrequency: z.enum(["daily", "weekly", "monthly"]),
  systemNotificationsEnabled: z.boolean(),
  educationalEmailsEnabled: z.boolean(),
  marketingEmailsEnabled: z.boolean()
});

export function registerNotificationRoutes(app: Express) {
  // Get notification preferences
  app.get("/api/notification-preferences", async (req, res) => {
    try {
      if (!req.user?.id) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await db.select({
        emailNotificationFrequency: users.emailNotificationFrequency,
        systemNotificationsEnabled: users.systemNotificationsEnabled,
        educationalEmailsEnabled: users.educationalEmailsEnabled,
        marketingEmailsEnabled: users.marketingEmailsEnabled
      }).from(users).where(eq(users.id, req.user.id)).limit(1);

      if (!user.length) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json(user[0]);
    } catch (error) {
      console.error("Error fetching notification preferences:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Update notification preferences
  app.patch("/api/notification-preferences", async (req, res) => {
    try {
      if (!req.user?.id) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const validatedData = notificationPrefsSchema.partial().parse(req.body);

      const updated = await db.update(users)
        .set(validatedData)
        .where(eq(users.id, req.user.id))
        .returning({
          emailNotificationFrequency: users.emailNotificationFrequency,
          systemNotificationsEnabled: users.systemNotificationsEnabled,
          educationalEmailsEnabled: users.educationalEmailsEnabled,
          marketingEmailsEnabled: users.marketingEmailsEnabled
        });

      if (!updated.length) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json(updated[0]);
    } catch (error: any) {
      // Handle Zod validation errors specifically
      if (error.name === 'ZodError') {
        return res.status(400).json({ 
          message: "Invalid data", 
          errors: error.errors 
        });
      }
      console.error("Error updating notification preferences:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Test notification endpoint for admin testing
  app.post("/api/notifications/test", async (req, res) => {
    try {
      if (!req.user?.id) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const { sendEmail, generateSystemNotificationEmail } = await import('./notifications');
      const { storage } = await import('./storage');

      // Get user and company data
      const user = await db.select().from(users).where(eq(users.id, req.user.id)).limit(1);
      if (!user.length) {
        return res.status(404).json({ message: "User not found" });
      }

      if (!user[0].companyId) {
        return res.status(400).json({ message: "User has no associated company" });
      }

      const company = await storage.getCompany(user[0].companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      // Create test notifications
      const testNotifications = [
        {
          title: "Test System Notification",
          description: "This is a test notification from your Buybill notification system. If you receive this, your email notifications are working correctly.",
          actionText: "View Dashboard",
          actionUrl: "/dashboard",
          category: "system"
        }
      ];

      // Generate email content
      const emailContent = generateSystemNotificationEmail(user[0], company, testNotifications);
      
      // Send email
      const emailSent = await sendEmail({
        to: user[0].email,
        from: process.env.SENDGRID_FROM_EMAIL || 'dan@buybill.co',
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html
      });

      if (emailSent) {
        // Update lastNotificationSent
        await db.update(users)
          .set({ lastNotificationSent: new Date() })
          .where(eq(users.id, req.user.id));

        res.json({ 
          success: true, 
          message: "Test notification sent successfully",
          emailAddress: user[0].email
        });
      } else {
        res.status(500).json({ 
          success: false, 
          message: "Failed to send test notification. Check SendGrid configuration." 
        });
      }
    } catch (error: any) {
      console.error("Error testing notifications:", error);
      res.status(500).json({ 
        success: false, 
        message: "Internal server error", 
        error: error?.message || "Unknown error" 
      });
    }
  });

  // Username reminder endpoint
  app.post("/api/username-reminder", async (req, res) => {
    try {
      // Validate email with Zod for consistency
      const emailSchema = z.object({
        email: z.string().email({ message: "Please enter a valid email address" })
      });
      
      const result = emailSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ 
          message: "Please enter a valid email address" 
        });
      }

      // Normalize email (trim and lowercase)
      const email = result.data.email.trim().toLowerCase();

      // Find user by email (case-insensitive)
      const user = await db.select().from(users).where(eq(users.email, email)).limit(1);
      
      if (user.length > 0) {
        // Send email with username
        const { sendEmail } = await import('./notifications');
        
        const emailContent = {
          subject: "Your Buybill Username Reminder",
          text: `Hello!\n\nYour username for Buybill is: ${user[0].username}\n\nYou can use this username to log in at your Buybill dashboard.\n\nBest regards,\nThe Buybill Team`,
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Your Buybill Username Reminder</title>
            </head>
            <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f9fafb;">
              <div style="max-width: 600px; margin: 0 auto; background-color: white; border: 1px solid #e5e7eb; border-radius: 8px;">
                <div style="padding: 32px; text-align: center; border-bottom: 1px solid #e5e7eb;">
                  <h1 style="margin: 0; color: #1f2937; font-size: 24px; font-weight: 600;">Username Reminder</h1>
                </div>
                
                <div style="padding: 32px;">
                  <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 16px;">Hello!</p>
                  
                  <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 16px;">
                    Your username for Buybill is:
                  </p>
                  
                  <div style="background-color: #f3f4f6; border: 1px solid #d1d5db; border-radius: 6px; padding: 16px; text-align: center; margin: 0 0 24px 0;">
                    <span style="font-size: 18px; font-weight: 600; color: #1f2937;">${user[0].username}</span>
                  </div>
                  
                  <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 16px;">
                    You can use this username to log in at your Buybill dashboard.
                  </p>
                </div>
                
                <div style="padding: 24px 32px; background-color: #f9fafb; border-top: 1px solid #e5e7eb; text-align: center;">
                  <p style="margin: 0; color: #9ca3af; font-size: 14px;">
                    Best regards,<br/>
                    The Buybill Team
                  </p>
                </div>
              </div>
            </body>
            </html>
          `
        };

        const emailSent = await sendEmail({
          to: email,
          from: process.env.SENDGRID_FROM_EMAIL || 'dan@buybill.co',
          subject: emailContent.subject,
          text: emailContent.text,
          html: emailContent.html
        });

        if (!emailSent) {
          console.warn(`Failed to send username reminder email to ${email}`);
        } else {
          console.log(`Username reminder sent successfully to ${email}`);
        }
      }
      
      // Always return the same response regardless of whether user exists (security)
      res.json({ 
        success: true, 
        message: "If a username is associated with that email address, it has been sent to you." 
      });
    } catch (error) {
      console.error("Error sending username reminder:", error);
      res.status(500).json({ 
        success: false, 
        message: "An error occurred while processing your request. Please try again later." 
      });
    }
  });
}