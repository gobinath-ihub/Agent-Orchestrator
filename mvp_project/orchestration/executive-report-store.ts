import { ExecutiveAssignment } from "./executive-assignment-engine.js";

export interface ExecutiveReport {
  role: string;
  title: string;
  assignment: ExecutiveAssignment;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "ERROR";
  findings?: string;
  refinedFindings?: string;
}

export class ExecutiveReportStore {
  private reports: Map<string, ExecutiveReport> = new Map();

  public initialize(assignments: ExecutiveAssignment[]) {
    this.reports.clear();
    for (const assignment of assignments) {
      this.reports.set(assignment.role, {
        role: assignment.role,
        title: assignment.title,
        assignment: assignment,
        status: "PENDING"
      });
    }
  }

  public updateStatus(role: string, status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "ERROR") {
    const report = this.reports.get(role);
    if (report) {
      report.status = status;
    }
  }

  public saveInitialFindings(role: string, findings: string) {
    const report = this.reports.get(role);
    if (report) {
      report.findings = findings;
      report.status = "COMPLETED";
    }
  }

  public saveRefinedFindings(role: string, refinedFindings: string) {
    const report = this.reports.get(role);
    if (report) {
      report.refinedFindings = refinedFindings;
    }
  }

  public getReport(role: string): ExecutiveReport | undefined {
    return this.reports.get(role);
  }

  public getAllReports(): ExecutiveReport[] {
    return Array.from(this.reports.values());
  }

  public getPeerFindings(excludeRole: string): string {
    const peers = this.getAllReports().filter(r => r.role !== excludeRole && r.findings);
    if (peers.length === 0) return "No peer findings available.";
    
    return peers.map(p => `=== ${p.role} (${p.title}) ===\n${p.findings}\n`).join("\n");
  }

  public isAllCompleted(): boolean {
    return this.getAllReports().every(r => r.status === "COMPLETED" || r.status === "ERROR");
  }
}
