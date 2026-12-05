export type PulseRow = {
  id: string;
  name: string;
  role?: string;
  status: "working" | "on_break" | "auto_break" | "offline";
  project: string;
  netToday: string;
  organizationId?: string;
};

export type ApprovalItem = {
  id: string;
  member: string;
  membershipId?: string;
  type: string;
  detail: string;
  status: "open" | "approved" | "rejected" | string;
  createdAt?: string;
};
