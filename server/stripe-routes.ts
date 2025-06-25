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
  
  // Create Stripe checkout session for subscription
  app.post("/api/stripe/create-checkout-session", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    try {
      const user = req.user;
      if (!user?.companyId) {
        return res.status(400).json({ error: "No company associated with user" });
      }
      
      const company = await storage.getCompany(user.companyId);
      if (!company) {
        return res.status(404).json({ error: "Company not found" });
      }
      
      // Initialize Stripe
      const Stripe = (await import('stripe')).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
      
      console.log('Creating Stripe checkout session for user:', user.email);
      
      // Create checkout session
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price: 'price_1Rdf4dKg2vbmnySCwtGMmTyI', // Your Boost plan price ID
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: `${process.env.REPLIT_DOMAIN || 'http://localhost:5000'}/settings?success=true`,
        cancel_url: `${process.env.REPLIT_DOMAIN || 'http://localhost:5000'}/upgrade?cancelled=true`,
        customer_email: user.email, // Use actual user email
        allow_promotion_codes: true,
        metadata: {
          companyId: company.id.toString(),
          userId: user.id.toString(),
        },
      });
      
      console.log('Stripe session created successfully:', session.id);
      
      res.json({ sessionId: session.id, url: session.url });
    } catch (error) {
      console.error('Error creating checkout session:', error);
      res.status(500).json({ error: "Failed to create checkout session" });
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