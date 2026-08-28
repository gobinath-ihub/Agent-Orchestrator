import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { useOnboarding } from '../context/OnboardingContext';
import { format } from 'date-fns';

export default function ActivityFeed() {
  const [events, setEvents] = useState<any[]>([]);
  const { project } = useOnboarding();

  useEffect(() => {
    const load = async () => {
      if (project?.id) {
        setEvents(await apiClient.getEvents(project.id));
      }
    };
    load();
    const int = setInterval(load, 2000);
    return () => clearInterval(int);
  }, [project?.id]);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Activity Feed</h1>
      <div className="bg-card border border-border rounded-xl shadow-sm p-6">
        <div className="space-y-6">
          {events.slice().reverse().map(event => {
            let colorClass = "bg-primary";
            if (event.type.startsWith("GOAL_")) colorClass = "bg-purple-500";
            else if (event.type.startsWith("CEO_") || event.type === "PLAN_CREATED" || event.type === "CAPABILITIES_IDENTIFIED" || event.type.includes("AGENT_CREATION") || event.type === "AGENT_MATCH_NOT_FOUND" || event.type.includes("DYNAMIC_AGENT")) colorClass = "bg-indigo-500";
            else if (event.type.startsWith("TASK_") || event.type.startsWith("AGENT_") || event.type === "TOOL_CALLED") colorClass = "bg-blue-500";
            else if (event.type.startsWith("WORKFLOW_") || event.type.includes("DEPENDENCY")) colorClass = "bg-green-500";

            return (
            <div key={event.id} className="flex relative">
              <div className="w-16 shrink-0 text-xs text-muted-foreground pt-1">
                {format(new Date(event.createdAt), 'HH:mm:ss')}
              </div>
              <div className="w-4 flex flex-col items-center shrink-0">
                <div className={`w-2 h-2 rounded-full ${colorClass} mt-1.5`} />
                <div className="w-px h-full bg-border mt-2 -mb-6" />
              </div>
              <div className="ml-4 pb-6 w-full">
                <p className="font-medium text-foreground">{event.type}</p>
                <div className="mt-2 text-sm text-muted-foreground bg-muted/30 p-3 rounded border border-border">
                  <pre className="whitespace-pre-wrap font-mono text-xs overflow-x-auto">
                    {typeof event.payload === 'string' ? event.payload : JSON.stringify(event.payload, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
            );
          })}
          {events.length === 0 && (
            <p className="text-muted-foreground text-center py-8">No activity yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
