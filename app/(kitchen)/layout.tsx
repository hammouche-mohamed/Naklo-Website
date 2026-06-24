// Kitchen Display System — standalone full-screen dark view
// No admin chrome (sidebar / topbar)
export default function KDSLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
