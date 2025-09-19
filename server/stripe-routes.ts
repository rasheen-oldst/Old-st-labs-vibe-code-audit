import type { Express, Request, Response } from "express";
import { storage } from "./storage";

// Helper function to get current organization ID from session
function getCurrentOrgId(req: Request): number | null {
  return req.session.currentOrgId || null;
}

// Organization-aware authentication middleware
function isOrgUser(req: Request, res: Response, next: Function) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  
  const currentOrgId = getCurrentOrgId(req);
  if (!currentOrgId) {
    return res.status(400).json({ message: "No organization selected" });
  }
  
  next();
}

export function registerStripeRoutes(app: Express) {
  // Stripe webhook handler for subscription updates
  app.post("/api/stripe/webhook", async (req, res) => {
    try {
      const sig = req.headers['stripe-signature'];
      
      if (!process.env.STRIPE_WEBHOOK_SECRET) {
        console.error('STRIPE_WEBHOOK_SECRET not configured');
        return res.status(400).send('Webhook secret not configured');
      }
      
      // Verify webhook signature for security
      let event;
      try {
        const Stripe = (await import('stripe')).default;
        const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
        event = stripe.webhooks.constructEvent(req.body, sig as string, process.env.STRIPE_WEBHOOK_SECRET);
      } catch (err) {
        console.log('Webhook signature verification failed:', err);
        return res.status(400).send('Webhook signature verification failed');
      }
      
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
      const { plan = 'monthly' } = req.body; // Accept plan parameter (monthly/annual)
      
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
      
      console.log('Creating Stripe checkout session for user:', user.email, 'Plan:', plan);
      
      // Determine country-based pricing
      const country = company.country || 'United Kingdom';
      let priceId: string;
      
      // UK pricing (default) - Using your actual Stripe price IDs
      if (country === 'United Kingdom' || country === 'UK') {
        priceId = plan === 'annual' 
          ? 'price_1RyE6pKg2vbmnySCQdrRJrt6'  // Annual (£200/year)
          : 'price_1RyE1DKg2vbmnySCSbay4XZJ'; // Monthly (£20/month)
      } else {
        // For other countries, use same prices for now (you can create separate USD prices later)
        priceId = plan === 'annual'
          ? 'price_1RyE6pKg2vbmnySCQdrRJrt6' // Annual (£200/year)
          : 'price_1RyE1DKg2vbmnySCSbay4XZJ'; // Monthly (£20/month)
      }
      
      // Create or retrieve customer
      let customerId = company.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          name: `${user.firstName} ${user.lastName}`,
          metadata: {
            companyId: company.id.toString(),
            userId: user.id.toString(),
            companyName: company.name,
          },
        });
        customerId = customer.id;
        
        // Update company with customer ID
        await storage.updateStripeCustomerId(company.id, customerId);
      }
      
      // Create checkout session
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        customer: customerId,
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: `${process.env.REPLIT_DOMAIN || 'http://localhost:5000'}/settings?success=true&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.REPLIT_DOMAIN || 'http://localhost:5000'}/upgrade?cancelled=true`,
        allow_promotion_codes: true,
        automatic_tax: {
          enabled: true,
        },
        metadata: {
          companyId: company.id.toString(),
          userId: user.id.toString(),
          plan: plan,
          country: country,
        },
      });
      
      console.log('Stripe session created successfully:', session.id);
      
      res.json({ sessionId: session.id, url: session.url });
    } catch (error) {
      console.error('Error creating checkout session:', error);
      res.status(500).json({ error: "Failed to create checkout session" });
    }
  });

  // Create Stripe subscription intent for embedded payments
  app.post("/api/stripe/create-subscription-intent", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    try {
      const user = req.user;
      const { plan = 'monthly' } = req.body; // Accept plan parameter (monthly/annual)
      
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
      
      console.log('Creating Stripe subscription intent for user:', user.email, 'Plan:', plan);
      
      // Determine country-based pricing
      const country = company.country || 'United Kingdom';
      let priceId: string;
      
      // UK pricing (default) - Using your actual Stripe price IDs
      if (country === 'United Kingdom' || country === 'UK') {
        priceId = plan === 'annual' 
          ? 'price_1RyE6pKg2vbmnySCQdrRJrt6'  // Annual (£200/year)
          : 'price_1RyE1DKg2vbmnySCSbay4XZJ'; // Monthly (£20/month)
      } else {
        // For other countries, use same prices for now (you can create separate USD prices later)
        priceId = plan === 'annual'
          ? 'price_1RyE6pKg2vbmnySCQdrRJrt6' // Annual (£200/year)
          : 'price_1RyE1DKg2vbmnySCSbay4XZJ'; // Monthly (£20/month)
      }
      
      console.log('Country:', country);
      console.log('Selected price ID:', priceId);
      
      // Create or retrieve customer
      let customerId = company.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          name: `${user.firstName} ${user.lastName}`,
          metadata: {
            companyId: company.id.toString(),
            userId: user.id.toString(),
            companyName: company.name,
          },
        });
        customerId = customer.id;
        
        // Update company with customer ID
        await storage.updateStripeCustomerId(company.id, customerId);
      }
      
      // Create subscription with incomplete status for embedded payment
      const subscription = await stripe.subscriptions.create({
        customer: customerId,
        items: [{
          price: priceId,
        }],
        payment_behavior: 'default_incomplete',
        payment_settings: {
          save_default_payment_method: 'on_subscription',
        },
        expand: ['latest_invoice.payment_intent'],
        metadata: {
          companyId: company.id.toString(),
          userId: user.id.toString(),
          plan: plan,
          country: country,
        },
      });

      // For embedded payments, we need to ensure the invoice has a payment intent
      let paymentIntent = subscription.latest_invoice?.payment_intent;
      
      if (!paymentIntent || typeof paymentIntent === 'string') {
        // Get the invoice and create a payment intent for it
        const invoice = subscription.latest_invoice;
        if (invoice && typeof invoice === 'object') {
          // Create a payment intent for the invoice amount
          paymentIntent = await stripe.paymentIntents.create({
            amount: invoice.amount_due,
            currency: invoice.currency,
            customer: customerId,
            metadata: {
              invoice_id: invoice.id,
              subscription_id: subscription.id,
              companyId: company.id.toString(),
              plan: plan
            }
          });
        }
      }
      
      if (!paymentIntent || typeof paymentIntent === 'string') {
        throw new Error('Failed to create payment intent for embedded payment');
      }

      res.json({ 
        clientSecret: paymentIntent.client_secret,
        subscriptionId: subscription.id 
      });
    } catch (error) {
      console.error('Error creating subscription intent:', error);
      res.status(500).json({ error: "Failed to create subscription intent" });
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

  // Manual subscription linking endpoint for paid users
  app.post("/api/stripe/link-subscription", async (req, res) => {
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
      
      console.log('Searching for subscriptions for email:', user.email);
      
      // Search for customers by email
      const customers = await stripe.customers.list({
        email: user.email,
        limit: 10
      });
      
      console.log('Found customers:', customers.data.length);
      
      for (const customer of customers.data) {
        console.log('Checking customer:', customer.id);
        
        // Get subscriptions for this customer
        const subscriptions = await stripe.subscriptions.list({
          customer: customer.id,
          status: 'active',
          limit: 10
        });
        
        console.log('Found active subscriptions:', subscriptions.data.length);
        
        if (subscriptions.data.length > 0) {
          const subscription = subscriptions.data[0];
          console.log('Linking subscription:', subscription.id);
          
          // Update company with both customer and subscription IDs  
          await storage.updateCompanyStripeSubscription(customer.id, subscription.id);
          
          console.log(`Successfully linked subscription ${subscription.id} to company ${user.companyId}`);
          
          return res.json({ 
            success: true,
            message: "Subscription linked successfully",
            subscriptionId: subscription.id
          });
        }
      }
      
      res.json({ 
        success: false,
        message: "No active subscriptions found for this email"
      });
      
    } catch (error) {
      console.error('Error linking subscription:', error);
      res.status(500).json({ error: "Failed to link subscription" });
    }
  });

  // Create Stripe billing portal session
  app.post("/api/stripe/create-portal-session", isOrgUser, async (req, res) => {
    try {
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ error: "No organization selected" });
      }

      const company = await storage.getCompany(currentOrgId);
      if (!company?.stripeCustomerId) {
        return res.status(400).json({ error: "No Stripe customer found" });
      }

      // Initialize Stripe
      const Stripe = (await import('stripe')).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

      console.log('Creating Stripe billing portal session for customer:', company.stripeCustomerId);

      // Create billing portal session
      const session = await stripe.billingPortal.sessions.create({
        customer: company.stripeCustomerId,
        return_url: `${process.env.REPLIT_DOMAIN || 'http://localhost:5000'}/settings?tab=billing`,
      });

      console.log('Stripe billing portal session created:', session.id);

      res.json({ url: session.url });
    } catch (error) {
      console.error('Error creating billing portal session:', error);
      res.status(500).json({ error: "Failed to create billing portal session" });
    }
  });

  // Get detailed subscription info
  app.get("/api/stripe/subscription-details", isOrgUser, async (req, res) => {
    try {
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ error: "No organization selected" });
      }

      const company = await storage.getCompany(currentOrgId);
      if (!company?.stripeSubscriptionId) {
        return res.json({ hasActiveSubscription: false });
      }

      // Initialize Stripe
      const Stripe = (await import('stripe')).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

      const subscription = await stripe.subscriptions.retrieve(company.stripeSubscriptionId);
      const product = await stripe.products.retrieve(subscription.items.data[0].price.product as string);

      res.json({
        hasActiveSubscription: true,
        subscription: {
          id: subscription.id,
          status: subscription.status,
          current_period_start: subscription.current_period_start,
          current_period_end: subscription.current_period_end,
          cancel_at_period_end: subscription.cancel_at_period_end,
          plan: {
            name: (product as any).name || 'Boost Plan',
            amount: subscription.items.data[0].price.unit_amount,
            currency: subscription.items.data[0].price.currency,
            interval: subscription.items.data[0].price.recurring?.interval,
          }
        }
      });
    } catch (error) {
      console.error('Error getting subscription details:', error);
      res.status(500).json({ error: "Failed to get subscription details" });
    }
  });
}