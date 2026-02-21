"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { trpc } from "@/lib/trpc";

const PILLAR_COLORS = [
  "#3b82f6",
  "#ef4444",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
];

const MONETIZATION_STAGES = [
  { value: "pre_monetization", label: "Pre-Monetization (building audience)" },
  {
    value: "early_monetization",
    label: "Early Monetization (first revenue streams)",
  },
  { value: "growing", label: "Growing (consistent income, scaling up)" },
  {
    value: "established",
    label: "Established (full-time creator, diversified income)",
  },
] as const;

type Pillar = {
  name: string;
  description: string;
  keywords: string;
  color: string;
};

type AvatarData = {
  demographics: string;
  psychographics: string;
  painPoints: string;
  aspirations: string;
};

type UniquenessData = {
  pain: string;
  passion: string;
  experience: string;
  skills: string;
  intersection: string;
};

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Step 1: Core Brand Message
  const [coreMessage, setCoreMessage] = useState("");

  // Step 2: Content Pillars
  const [pillars, setPillars] = useState<Pillar[]>([
    { name: "", description: "", keywords: "", color: PILLAR_COLORS[0] },
    { name: "", description: "", keywords: "", color: PILLAR_COLORS[1] },
    { name: "", description: "", keywords: "", color: PILLAR_COLORS[2] },
  ]);

  // Step 3: Target Avatar
  const [avatar, setAvatar] = useState<AvatarData>({
    demographics: "",
    psychographics: "",
    painPoints: "",
    aspirations: "",
  });

  // Step 4: Uniqueness Profile
  const [uniqueness, setUniqueness] = useState<UniquenessData>({
    pain: "",
    passion: "",
    experience: "",
    skills: "",
    intersection: "",
  });
  const [monetizationStage, setMonetizationStage] = useState<string>(
    "pre_monetization"
  );

  const updateVision = trpc.creatorVision.update.useMutation();
  const createPillar = trpc.pillars.create.useMutation();

  const totalSteps = 4;

  const addPillar = () => {
    if (pillars.length >= 5) return;
    setPillars([
      ...pillars,
      {
        name: "",
        description: "",
        keywords: "",
        color: PILLAR_COLORS[pillars.length % PILLAR_COLORS.length],
      },
    ]);
  };

  const removePillar = (index: number) => {
    if (pillars.length <= 3) return;
    setPillars(pillars.filter((_, i) => i !== index));
  };

  const updatePillar = (
    index: number,
    field: keyof Pillar,
    value: string
  ) => {
    const updated = [...pillars];
    updated[index] = { ...updated[index], [field]: value };
    setPillars(updated);
  };

  const canProceed = (): boolean => {
    switch (step) {
      case 1:
        return coreMessage.trim().length > 0;
      case 2:
        return (
          pillars.length >= 3 &&
          pillars.every((p) => p.name.trim().length > 0)
        );
      case 3:
        return avatar.demographics.trim().length > 0;
      case 4:
        return (
          uniqueness.pain.trim().length > 0 &&
          uniqueness.passion.trim().length > 0
        );
      default:
        return false;
    }
  };

  const handleComplete = async () => {
    setIsSubmitting(true);
    try {
      // 1. Create/update the Creator Vision
      await updateVision.mutateAsync({
        coreMessage,
        avatar: {
          demographics: avatar.demographics,
          psychographics: avatar.psychographics,
          painPoints: avatar.painPoints,
          aspirations: avatar.aspirations,
        },
        uniqueness: {
          pain: uniqueness.pain,
          passion: uniqueness.passion,
          experience: uniqueness.experience,
          skills: uniqueness.skills,
          intersection: uniqueness.intersection,
        },
        monetizationStage: monetizationStage as any,
      });

      // 2. Create each content pillar
      for (let i = 0; i < pillars.length; i++) {
        const pillar = pillars[i];
        const keywords = pillar.keywords
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean);

        await createPillar.mutateAsync({
          name: pillar.name,
          description: pillar.description || undefined,
          keywords,
          color: pillar.color,
          sortOrder: i,
        });
      }

      // 3. Redirect to command center
      router.push("/command-center");
    } catch (error) {
      console.error("Failed to complete onboarding:", error);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-2xl">
      {/* Progress Indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {Array.from({ length: totalSteps }, (_, i) => (
            <div key={i} className="flex items-center">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                  i + 1 <= step
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {i + 1}
              </div>
              {i < totalSteps - 1 && (
                <div
                  className={`mx-2 h-0.5 w-12 sm:w-20 md:w-28 transition-colors ${
                    i + 1 < step ? "bg-primary" : "bg-muted"
                  }`}
                />
              )}
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>Brand Message</span>
          <span>Pillars</span>
          <span>Avatar</span>
          <span>Uniqueness</span>
        </div>
      </div>

      {/* Step Content */}
      <div className="rounded-xl border bg-card p-8 shadow-sm">
        {/* Step 1: Core Brand Message */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Core Brand Message</h2>
            <p className="text-sm text-muted-foreground">
              This is the foundation of your Creator Vision. Every piece of
              content you create should reinforce this message.
            </p>
            <div>
              <label
                htmlFor="coreMessage"
                className="mb-2 block text-sm font-medium"
              >
                What is the one thing you want your audience to remember about
                you?
              </label>
              <textarea
                id="coreMessage"
                value={coreMessage}
                onChange={(e) => setCoreMessage(e.target.value)}
                placeholder="e.g., I help overwhelmed developers build side projects that actually ship, using simple systems anyone can follow."
                className="h-40 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                maxLength={500}
              />
              <p className="mt-1 text-right text-xs text-muted-foreground">
                {coreMessage.length}/500
              </p>
            </div>
          </div>
        )}

        {/* Step 2: Content Pillars */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Content Pillars</h2>
            <p className="text-sm text-muted-foreground">
              Define 3-5 content pillars that represent the core topics you
              create about. These will help you stay focused and diversified.
            </p>

            <div className="space-y-6">
              {pillars.map((pillar, index) => (
                <div
                  key={index}
                  className="relative rounded-lg border p-4"
                  style={{ borderLeftColor: pillar.color, borderLeftWidth: 4 }}
                >
                  {pillars.length > 3 && (
                    <button
                      onClick={() => removePillar(index)}
                      className="absolute right-2 top-2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label="Remove pillar"
                    >
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                  )}

                  <div className="grid gap-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        value={pillar.name}
                        onChange={(e) =>
                          updatePillar(index, "name", e.target.value)
                        }
                        placeholder={`Pillar ${index + 1} name`}
                        className="flex-1 rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        maxLength={100}
                      />
                      <div className="flex items-center gap-1">
                        <label className="text-xs text-muted-foreground">
                          Color
                        </label>
                        <input
                          type="color"
                          value={pillar.color}
                          onChange={(e) =>
                            updatePillar(index, "color", e.target.value)
                          }
                          className="h-8 w-8 cursor-pointer rounded border"
                        />
                      </div>
                    </div>

                    <input
                      type="text"
                      value={pillar.description}
                      onChange={(e) =>
                        updatePillar(index, "description", e.target.value)
                      }
                      placeholder="Brief description of this pillar"
                      className="rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      maxLength={500}
                    />

                    <input
                      type="text"
                      value={pillar.keywords}
                      onChange={(e) =>
                        updatePillar(index, "keywords", e.target.value)
                      }
                      placeholder="Keywords (comma-separated): react, typescript, tutorials"
                      className="rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              ))}
            </div>

            {pillars.length < 5 && (
              <button
                onClick={addPillar}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed py-3 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                Add Pillar ({pillars.length}/5)
              </button>
            )}
          </div>
        )}

        {/* Step 3: Target Avatar */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Target Avatar</h2>
            <p className="text-sm text-muted-foreground">
              Define who your ideal audience member is. The more specific, the
              better your content strategy will be.
            </p>

            <div className="grid gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Demographics
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  Age range, location, occupation, education level
                </p>
                <textarea
                  value={avatar.demographics}
                  onChange={(e) =>
                    setAvatar({ ...avatar, demographics: e.target.value })
                  }
                  placeholder="e.g., 25-35 year old software developers in the US, self-taught or bootcamp graduates working at startups"
                  className="h-24 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  maxLength={1000}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Psychographics
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  Interests, values, what they care about
                </p>
                <textarea
                  value={avatar.psychographics}
                  onChange={(e) =>
                    setAvatar({ ...avatar, psychographics: e.target.value })
                  }
                  placeholder="e.g., Values practical knowledge over theory, loves building things, wants financial independence through side projects"
                  className="h-24 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  maxLength={1000}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Pain Points
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  What challenges do they face that your content addresses?
                </p>
                <textarea
                  value={avatar.painPoints}
                  onChange={(e) =>
                    setAvatar({ ...avatar, painPoints: e.target.value })
                  }
                  placeholder="e.g., Tutorial hell, starts projects but never finishes, overwhelmed by framework choices, imposter syndrome"
                  className="h-24 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  maxLength={1000}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Aspirations
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  What does their ideal future look like?
                </p>
                <textarea
                  value={avatar.aspirations}
                  onChange={(e) =>
                    setAvatar({ ...avatar, aspirations: e.target.value })
                  }
                  placeholder="e.g., Ship a profitable SaaS, become a recognized voice in the dev community, achieve location independence"
                  className="h-24 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  maxLength={1000}
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Uniqueness Profile */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Uniqueness Profile</h2>
            <p className="text-sm text-muted-foreground">
              What makes you different from every other creator in your niche?
              Your uniqueness is where pain, passion, experience, and skills
              intersect.
            </p>

            <div className="grid gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Pain You&apos;ve Overcome
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  What struggles have you personally gone through that your
                  audience relates to?
                </p>
                <textarea
                  value={uniqueness.pain}
                  onChange={(e) =>
                    setUniqueness({ ...uniqueness, pain: e.target.value })
                  }
                  placeholder="e.g., Spent 2 years in tutorial hell before shipping my first project. Burned out at a FAANG company."
                  className="h-20 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  maxLength={500}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Passion That Drives You
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  What would you create content about even if nobody watched?
                </p>
                <textarea
                  value={uniqueness.passion}
                  onChange={(e) =>
                    setUniqueness({ ...uniqueness, passion: e.target.value })
                  }
                  placeholder="e.g., Making complex systems simple. I genuinely love breaking down architecture into digestible pieces."
                  className="h-20 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  maxLength={500}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Experience You Bring
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  What professional or life experience gives you credibility?
                </p>
                <textarea
                  value={uniqueness.experience}
                  onChange={(e) =>
                    setUniqueness({ ...uniqueness, experience: e.target.value })
                  }
                  placeholder="e.g., 8 years as a full-stack dev, built 3 profitable side projects, led a team of 12 engineers"
                  className="h-20 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  maxLength={500}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Skills You Excel At
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  What are you genuinely better at than most people?
                </p>
                <textarea
                  value={uniqueness.skills}
                  onChange={(e) =>
                    setUniqueness({ ...uniqueness, skills: e.target.value })
                  }
                  placeholder="e.g., Explaining complex topics simply, visual design, storytelling with code demos"
                  className="h-20 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  maxLength={500}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Your Unique Intersection
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  Where do all of the above converge? This is your creator
                  superpower.
                </p>
                <textarea
                  value={uniqueness.intersection}
                  onChange={(e) =>
                    setUniqueness({
                      ...uniqueness,
                      intersection: e.target.value,
                    })
                  }
                  placeholder="e.g., I combine my FAANG burnout recovery with practical dev skills to help devs build sustainable side businesses without burning out."
                  className="h-20 w-full rounded-lg border bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  maxLength={500}
                />
              </div>

              <div className="border-t pt-4">
                <label className="mb-1 block text-sm font-medium">
                  Monetization Stage
                </label>
                <p className="mb-1 text-xs text-muted-foreground">
                  Where are you on your creator journey? This helps Genesis
                  tailor recommendations.
                </p>
                <select
                  value={monetizationStage}
                  onChange={(e) => setMonetizationStage(e.target.value)}
                  className="w-full rounded-lg border bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {MONETIZATION_STAGES.map((stage) => (
                    <option key={stage.value} value={stage.value}>
                      {stage.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="mt-8 flex items-center justify-between">
          <button
            onClick={() => setStep(step - 1)}
            disabled={step === 1}
            className="rounded-lg border px-6 py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Back
          </button>

          {step < totalSteps ? (
            <button
              onClick={() => setStep(step + 1)}
              disabled={!canProceed()}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-6 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          ) : (
            <button
              onClick={handleComplete}
              disabled={!canProceed() || isSubmitting}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-6 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <svg
                    className="h-4 w-4 animate-spin"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Setting up...
                </span>
              ) : (
                "Complete Setup"
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
