export type RemotePolicyType = "REMOTE" | "HYBRID" | "ONSITE" | "UNKNOWN";
export type JobSourceType =
  | "REMOTEOK"
  | "WEWORKREMOTELY"
  | "YCOMBINATOR"
  | "GREENHOUSE"
  | "LEVER"
  | "ASHBY"
  | "WELLFOUND"
  | "MANUAL";

export interface NormalizedJob {
  externalId: string;
  source: JobSourceType;
  title: string;
  companyNameRaw: string;
  location: string | null;
  remotePolicy: RemotePolicyType;
  description: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  applyUrl: string;
  postedAt: Date | null;
  tags: string[];
  rawJson: any;
}
