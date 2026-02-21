import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-bold tracking-tight">Genesis</h1>
      <p className="text-muted-foreground text-lg">
        AI-powered content creation OS for solo creators
      </p>
      <Link
        href="/login"
        className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-md px-6 py-3 font-medium transition-colors"
      >
        Get Started
      </Link>
    </div>
  );
}
