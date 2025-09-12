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
        from: process.env.SENDGRID_FROM_EMAIL || 'noreply@buybill.app',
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
}