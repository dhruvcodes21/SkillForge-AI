"use client";

import { BriefcaseBusiness, UserRound } from "lucide-react";

import { Switch } from "@/components/ui/switch";
import { useRoleMode } from "@/lib/use-role-mode";

export function RoleToggle() {
  const { mode, setMode } = useRoleMode();
  const recruiter = mode === "recruiter";

  return (
    <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium shadow-sm">
      <UserRound className="h-4 w-4 text-muted-foreground" />
      <span className={recruiter ? "text-muted-foreground" : "text-foreground"}>Candidate</span>
      <Switch
        checked={recruiter}
        onCheckedChange={(checked) => setMode(checked ? "recruiter" : "candidate")}
        aria-label="Switch candidate or recruiter mode"
      />
      <span className={recruiter ? "text-foreground" : "text-muted-foreground"}>Recruiter</span>
      <BriefcaseBusiness className="h-4 w-4 text-muted-foreground" />
    </div>
  );
}
