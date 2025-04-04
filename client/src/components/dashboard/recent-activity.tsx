import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Activity } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";
import { useQuery } from "@tanstack/react-query";

interface RecentActivityProps {
  activities?: Activity[];
  isLoading: boolean;
}

export default function RecentActivity({ activities, isLoading }: RecentActivityProps) {
  // Fetch users for activity display
  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ["/api/users"],
    enabled: !isLoading && activities && activities.length > 0,
  });

  if (isLoading || usersLoading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-neutral-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </div>
    );
  }

  // Get user by ID from the users data
  const getUserInitials = (userId: number) => {
    if (!users) return "??";
    
    const user = users.find((u) => u.id === userId);
    if (!user) return "??";
    
    return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
  };

  // Get user name by ID from the users data
  const getUserName = (userId: number) => {
    if (!users) return "Unknown User";
    
    const user = users.find((u) => u.id === userId);
    if (!user) return "Unknown User";
    
    return `${user.firstName} ${user.lastName}`;
  };

  // Format relative time for display
  const formatActivityTime = (timestamp?: Date) => {
    if (!timestamp) return "Unknown time";
    
    try {
      const date = new Date(timestamp);
      return formatDistanceToNow(date, { addSuffix: true });
    } catch (error) {
      return "Unknown time";
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-neutral-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-neutral-800">Recent Activity</h3>
        <Button variant="link" className="h-auto p-0 text-primary text-sm font-medium">
          View All
        </Button>
      </div>

      <div className="space-y-4">
        {activities && activities.length > 0 ? (
          activities.map((activity) => (
            <div className="flex" key={activity.id}>
              <div className="flex-shrink-0 mr-3">
                <div className="h-8 w-8 rounded-full bg-neutral-200 flex items-center justify-center text-neutral-600">
                  <span className="text-sm">{getUserInitials(activity.userId)}</span>
                </div>
              </div>
              <div>
                <p className="text-sm text-neutral-800">
                  <span className="font-medium">{getUserName(activity.userId)}</span>{" "}
                  <span className="text-neutral-600">{activity.action} {activity.details?.toLowerCase()}</span>
                </p>
                <p className="text-xs text-neutral-500 mt-1">
                  {formatActivityTime(activity.createdAt)}
                </p>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-4">
            <p className="text-neutral-600">No recent activities</p>
          </div>
        )}
      </div>
    </div>
  );
}
