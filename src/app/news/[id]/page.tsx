import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ArticleView } from "@/components/ArticleView";
import { ReadingProgress } from "@/components/ReadingProgress";
import { getAuthorizedUser } from "@/lib/auth";
import { formatIstDate } from "@/lib/dates";
import { getPublishedNewsById } from "@/lib/sheets";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await getAuthorizedUser();
  if (!user) {
    return { title: "Announcement" };
  }
  const { id } = await params;
  const { item } = await getPublishedNewsById(decodeURIComponent(id));
  return {
    title: item ? item.headline : "Announcement not found",
  };
}

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);

  const user = await getAuthorizedUser();
  if (!user) {
    redirect(`/sign-in?callbackUrl=${encodeURIComponent(`/news/${decodedId}`)}`);
  }

  const { snapshot, item, edition } = await getPublishedNewsById(decodedId);
  if (!item) {
    notFound();
  }

  return (
    <AppShell user={user} dataMode={snapshot.meta.mode}>
      <ReadingProgress />
      <div className="mx-auto max-w-[860px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/news"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All news</span>
          </Link>

          {edition && (
            <span className="text-xs text-ink-muted">
              From edition {formatIstDate(edition.editionDateIst, "short")}
            </span>
          )}
        </div>

        <h1 className="sr-only">{item.headline}</h1>

        <div className="rounded-xl border border-hairline bg-surface p-5 shadow-[var(--shadow-subtle)] sm:p-8 lg:p-10">
          <ArticleView
            item={item}
            allNews={snapshot.news}
            showPermalink={false}
          />
        </div>
      </div>
    </AppShell>
  );
}
