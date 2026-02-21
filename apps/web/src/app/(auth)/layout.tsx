export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-background to-muted/30 px-4">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Genesis</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Content Creation OS
        </p>
      </div>
      {children}
    </div>
  );
}
