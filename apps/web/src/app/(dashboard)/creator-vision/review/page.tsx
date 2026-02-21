"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronUp, Send, Clock } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

const REVIEW_QUESTIONS = [
  {
    key: "happiness",
    question: "Am I still happy with the content I'm making?",
    description:
      "Reflect on whether your content still brings you joy and fulfillment.",
  },
  {
    key: "alignment",
    question: "Does my content still align with my core message?",
    description:
      "Check if what you are creating matches the vision you set for yourself.",
  },
  {
    key: "pillars",
    question: "Are my content pillars still relevant to my audience?",
    description:
      "Consider whether your topic areas resonate with the people you are trying to reach.",
  },
  {
    key: "monetization",
    question: "Am I progressing toward my monetization goals?",
    description:
      "Evaluate whether your content strategy is moving you closer to your financial goals.",
  },
  {
    key: "changes",
    question: "What would I change about my content strategy?",
    description:
      "Identify specific adjustments you would make if you were starting fresh today.",
  },
  {
    key: "burnout",
    question: "How am I feeling about my creative work?",
    description:
      "Be honest about your energy levels, motivation, and signs of burnout.",
  },
] as const;

export default function VisionReviewPage() {
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);

  const reviewsQuery = trpc.visionReviews.list.useQuery();
  const createReview = trpc.visionReviews.create.useMutation({
    onSuccess: () => {
      setResponses({});
      reviewsQuery.refetch();
    },
  });

  const handleResponseChange = (key: string, value: string) => {
    setResponses((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = () => {
    // Only submit if at least one response is filled
    const hasResponses = Object.values(responses).some(
      (v) => v.trim().length > 0
    );
    if (!hasResponses) return;

    createReview.mutate({ responses });
  };

  const allFilled = REVIEW_QUESTIONS.every(
    (q) => responses[q.key]?.trim().length
  );

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/creator-vision">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Monthly Vision Review
          </h1>
          <p className="text-muted-foreground">
            Reflect on your creative journey and realign your content strategy.
          </p>
        </div>
      </div>

      {/* Review Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Reflection Questions</CardTitle>
          <CardDescription>
            Take a few minutes to thoughtfully answer each question. Your
            responses will help you stay aligned with your Creator Vision.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {REVIEW_QUESTIONS.map((q, index) => (
            <div key={q.key} className="space-y-2">
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {index + 1}
                </span>
                <div className="flex-1 space-y-1">
                  <Label
                    htmlFor={`review-${q.key}`}
                    className="text-base font-medium"
                  >
                    {q.question}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {q.description}
                  </p>
                  <Textarea
                    id={`review-${q.key}`}
                    placeholder="Write your reflection here..."
                    value={responses[q.key] ?? ""}
                    onChange={(e) =>
                      handleResponseChange(q.key, e.target.value)
                    }
                    className="mt-2 min-h-[100px]"
                  />
                </div>
              </div>
              {index < REVIEW_QUESTIONS.length - 1 && (
                <Separator className="ml-10 mt-4" />
              )}
            </div>
          ))}
        </CardContent>
        <CardFooter className="flex justify-between">
          <p className="text-sm text-muted-foreground">
            {allFilled
              ? "All questions answered"
              : `${Object.values(responses).filter((v) => v.trim().length > 0).length} of ${REVIEW_QUESTIONS.length} answered`}
          </p>
          <Button
            onClick={handleSubmit}
            disabled={
              createReview.isPending ||
              !Object.values(responses).some((v) => v.trim().length > 0)
            }
          >
            {createReview.isPending ? (
              "Saving..."
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Submit Review
              </>
            )}
          </Button>
        </CardFooter>
      </Card>

      {/* Error */}
      {createReview.isError && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          Failed to submit review: {createReview.error.message}
        </div>
      )}

      {/* Past Reviews */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Past Reviews</h2>

        {reviewsQuery.isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-5 w-48" />
                </CardHeader>
              </Card>
            ))}
          </div>
        )}

        {reviewsQuery.isError && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            Failed to load reviews: {reviewsQuery.error.message}
          </div>
        )}

        {reviewsQuery.data?.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <Clock className="mx-auto mb-2 h-8 w-8" />
              <p>No past reviews yet.</p>
              <p className="text-sm">
                Complete the reflection above to create your first review.
              </p>
            </CardContent>
          </Card>
        )}

        {reviewsQuery.data?.map((review) => {
          const isExpanded = expandedReviewId === review.id;
          const reviewResponses =
            (review.responses as Record<string, string>) ?? {};

          return (
            <Card key={review.id}>
              <CardHeader
                className="cursor-pointer"
                onClick={() =>
                  setExpandedReviewId(isExpanded ? null : review.id)
                }
              >
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    Review - {formatDate(review.createdAt)}
                  </CardTitle>
                  <Button variant="ghost" size="icon">
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </CardHeader>
              {isExpanded && (
                <CardContent className="space-y-4">
                  {REVIEW_QUESTIONS.map((q) => {
                    const answer = reviewResponses[q.key];
                    if (!answer) return null;

                    return (
                      <div key={q.key} className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">
                          {q.question}
                        </p>
                        <p className="text-sm whitespace-pre-wrap">{answer}</p>
                      </div>
                    );
                  })}
                  {review.aiAnalysis && (
                    <>
                      <Separator />
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-primary">
                          AI Analysis
                        </p>
                        <p className="text-sm whitespace-pre-wrap">
                          {review.aiAnalysis}
                        </p>
                      </div>
                    </>
                  )}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
