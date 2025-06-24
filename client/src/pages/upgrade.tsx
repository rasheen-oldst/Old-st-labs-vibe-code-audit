import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

export default function UpgradePage() {
  const { user } = useAuth();
  
  const { data: aiUsage } = useQuery({
    queryKey: ["/api/ai-usage"],
    enabled: !!user,
  });

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Upgrade to Boost
        </h1>
        <p className="text-lg text-gray-600">
          Unlock unlimited AI interactions with Susan, your operations director
        </p>
      </div>

      {/* Current Usage Status */}
      {aiUsage && (
        <Card className="mb-8 border-l-4 border-l-orange-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span>Current Plan: Free</span>
              <Badge variant="outline">Limited</Badge>
            </CardTitle>
            <CardDescription>
              You've used {aiUsage.totalUsage} of {aiUsage.freeLimit} free AI interactions
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Benefits Comparison */}
      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <Card className="relative">
          <CardHeader>
            <CardTitle>Free Plan</CardTitle>
            <CardDescription>Current plan</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>10 AI interactions (lifetime)</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>Full document management</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>Supplier/customer connections</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>Contract analysis (limited)</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="relative border-2 border-blue-500">
          <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
            <Badge className="bg-blue-500 text-white">Recommended</Badge>
          </div>
          <CardHeader>
            <CardTitle className="text-blue-600">Boost Plan</CardTitle>
            <CardDescription>Unlimited AI-powered operations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="font-semibold">Unlimited AI interactions</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>Full document management</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>Supplier/customer connections</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>Unlimited contract analysis</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>Priority support</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>Advanced AI features</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stripe Pricing Table */}
      <Card>
        <CardHeader>
          <CardTitle>Choose Your Plan</CardTitle>
          <CardDescription>
            Select the plan that best fits your business needs
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="stripe-pricing-container" dangerouslySetInnerHTML={{
            __html: `
              <script async src="https://js.stripe.com/v3/pricing-table.js"></script>
              <stripe-pricing-table 
                pricing-table-id="prctbl_1RdfF5Kg2vbmnySCTutO3Dxl"
                publishable-key="pk_live_51RHYTVKg2vbmnySC4HlTH8BPbpmVOucrDxtkfJab9kR0lzpEvVdJXVLZog7W66IK8tO30WRinlLHx8FCmA1lAYQ500rtdrhWPD">
              </stripe-pricing-table>
            `
          }} />
        </CardContent>
      </Card>

      {/* Additional Information */}
      <div className="mt-8 text-center text-sm text-gray-500">
        <p>
          Secure payments powered by Stripe. Cancel anytime. Questions? Contact us at{" "}
          <a href="mailto:support@buybill.co" className="text-blue-600 hover:underline">
            support@buybill.co
          </a>
        </p>
      </div>
    </div>
  );
}