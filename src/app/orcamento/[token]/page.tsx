import PublicApprovalClient from "./PublicApprovalClient";

export function generateStaticParams() {
  return [{ token: "demo-token-1001" }];
}

export default function PublicApprovalPage() {
  return <PublicApprovalClient />;
}
