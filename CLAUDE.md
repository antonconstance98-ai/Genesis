# Genesis

AI-powered content creation operating system built on the CREATE framework.
Web app: solo creator tool for research, planning, scripting, analytics, and brand strategy.

## Project Status

Greenfield — product spec complete, deep research complete, no code yet.
- `genesis-product-spec.md` — full specification (800 lines)
- `research-intelligence-briefing.md` — competitive landscape, API realities, AI architecture, creator pain points, analytics science

## Tech Stack

- **OpenClaw patterns** — use its architecture (skill-as-instructions, agent isolation, progressive disclosure) but NOT the runtime itself (it's a messaging daemon, not a web framework)
- **Claude Code** — AI-assisted development (this CLI)
- **AI backend:** Claude API with smart model routing:
  - Haiku 4.5: tagging, summarization, categorization (~$1/M input)
  - Sonnet 4.6: scripts, briefs, generation (~$3/M input)
  - Opus 4.5: deep pattern analysis, Creator Vision refinement (~$5/M input)
- **Data layer:** PostgreSQL (relational core) + Qdrant (vector search) + Redis (caching)
- **Scheduling:** Temporal for durable autonomous agent execution
- Web app first, mobile later

## Architecture (Planned)

9 core modules: Command Center, Research Hub, Reservoir, Strategy Engine,
Scripting Studio, Analytics Center, Creator Radar, Creator Vision, Asset Manager.

Phased build:
- Phase 1 (Foundation): Auth, DB, Creator Vision, Strategy Engine, Scripting Studio, Anti-Burnout Monitor (simple version)
- Phase 2 (Intelligence): AI integration, Research Hub, Reservoir, Command Center (hero feature)
- Phase 3 (Data): Analytics Center — YouTube FIRST (only platform with retention curves via API), then IG, then TikTok
- Phase 4 (Discovery): Creator Radar, Asset Manager

## Key Design Principles

- Creator Vision filters ALL AI suggestions (pass as cached context in every AI call)
- Action-oriented UX — every screen answers "what should I DO?"
- Morning Dashboard = hero feature (solves #1 pain point: "what should I create?")
- Weekly AI briefs > dashboards (creators need decisions, not charts)
- AI is "behind the scenes" — never position as "AI creates your content"
- Speed over perfection in v1
- Solo user v1, architect with user_id on every entity for multi-tenancy

## Critical Research Findings

### Platform API Reality
- YouTube: ONLY platform with granular retention curves (100 data points/video) via API
- Instagram: Retention curves NOT in API (only aggregate). Build against v22 unified `views` metric.
- TikTok: Hardest integration (6 req/min, 5-7 day approval). Consider Phyllo aggregator.
- Plan manual retention input for IG/TikTok as workaround.

### AI Cost Optimization
- Prompt caching on Creator Vision = 90% savings on repeated context
- Batch API = 50% off background processing (research crawling)
- Structured outputs with `strict: true` prevent hallucination
- Estimated total: ~$10-15/month per creator

### Competitive Position
- No tool combines deep content strategy + multi-platform support (empty quadrant)
- Closest: Lately AI (learns from data), Narrato (content OS but for marketing teams), VidIQ (YouTube-only)
- Genesis replaces: VidIQ ($49) + Jasper ($29) + Buffer ($15) + Notion templates ($30)

### Target User Data
- 96% of creators earn <$100K/year; $15K/year = critical monetization barrier
- 52% have experienced burnout; 37% considering quitting
- Nano/micro-influencers (1K-10K) have HIGHEST engagement rates (6.23% IG, 10.3% TikTok)
- Only 26% of consumers prefer AI-generated content (down from 60% in 2023)

## Data Model

Content Piece is the central entity — everything connects to it.
Core entities: Content Piece, Research Item, Reservoir Item, Creator (tracked),
Analytics Snapshot, Creator Vision.

## Gotchas

- Instagram Graph API v21/v22 deprecation wave: `impressions`, `plays`, `video_views` all deprecated
- TikTok API: 3 separate APIs with different access levels, unpredictable approval
- YouTube `search.list` costs 100 units vs 1 unit for `videos.list` — avoid search endpoint
- Reddit API: 1,000-post ceiling per listing; must poll /new frequently to build archive
- OpenClaw is NOT a web framework — adopt patterns only (skill-as-instructions, agent isolation)
