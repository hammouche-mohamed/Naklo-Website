// Customer-facing pages get no admin chrome — just a clean shell.
// The individual pages manage their own header/bottom-nav as needed.
export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
