import type { Express } from "express";
import { storage } from "./storage";

export function registerStripeRoutes(app: Express) {
  // Stripe webhook handler for subscription updates
  app.post("/api/stripe/webhook", async (req, res) => {
    try {
      const event = req.body;
      
      // Handle the subscription events
      switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
          const subscription = event.data.object;
          const customerId = subscription.customer;
          const subscriptionId = subscription.id;
          
          // Update company record with subscription ID
          if (customerId && subscriptionId) {
            await storage.updateCompanyStripeSubscription(customerId, subscriptionId);
            console.log(`Updated subscription for customer ${customerId}: ${subscriptionId}`);
          }
          break;
          
        case 'customer.subscription.deleted':
          const deletedSubscription = event.data.object;
          const deletedCustomerId = deletedSubscription.customer;
          
          // Remove subscription ID from company record
          if (deletedCustomerId) {
            await storage.updateCompanyStripeSubscription(deletedCustomerId, null);
            console.log(`Removed subscription for customer ${deletedCustomerId}`);
          }
          break;
          
        default:
          console.log(`Unhandled Stripe event type: ${event.type}`);
      }
      
      res.json({ received: true });
    } catch (error) {
      console.error('Stripe webhook error:', error);
      res.status(400).send('Webhook Error');
    }
  });
  
  // Get subscription status for current user's company
  app.get("/api/subscription/status", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    try {
      const user = req.user;
      if (!user?.companyId) {
        return res.status(400).json({ error: "No company associated with user" });
      }
      
      const company = await storage.getCompany(user.companyId);
      const hasActiveSubscription = !!company?.stripeSubscriptionId;
      
      res.json({ 
        hasActiveSubscription,
        subscriptionId: company?.stripeSubscriptionId || null 
      });
    } catch (error) {
      console.error('Error getting subscription status:', error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
}