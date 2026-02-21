# Genesis — Product Specification
### Version: 1.0 Draft
### Date: February 20, 2026
### Author: Product Strategy Session

---

## Executive Summary

**Product Name:** Genesis

**One-Line Description:** An AI-powered content creation operating system that automates research, planning, scripting, analytics, and brand strategy — turning the CREATE framework into software.

**Name Origin:** Genesis — "In the beginning." The first book of creation. Building a world from nothing. Every creator starts at zero and speaks their universe into existence. This app is where that begins.

**Who it's for (v1):** The creator himself — a solo creator building a personal brand from zero, managing multiple content pillars, launching across Instagram, TikTok, and YouTube simultaneously.

**Who it's for (future):** Solo creators at any stage who want to systematize their content creation process. Team access added later.

**Core Philosophy:** 80% of content success comes from planning. This app automates and enhances the planning layer so the creator spends their limited time (5-8 hours/week) on the highest-leverage activities: filming and connecting with their audience.

**Relationship to Marketing AI App:** Completely separate product. The marketing app serves the creator's audience (helps them do marketing). This app serves the creator himself (helps him build his content brand).

**Tech Approach:** Creator codes the core architecture + uses AI tools to accelerate development. Web app first, mobile later.

---

## Product Architecture Overview

The app is organized into **8 core modules** that map directly to the CREATE framework and interconnect through shared data. Every module feeds data to the others — this is an ecosystem, not a collection of disconnected features.

### Module Map

```
┌─────────────────────────────────────────────────────────┐
│                    COMMAND CENTER                         │
│                  (Morning Dashboard)                      │
├────────────┬────────────┬────────────┬──────────────────┤
│  RESEARCH  │  RESERVOIR │  STRATEGY  │    SCRIPTING     │
│    HUB     │  (Inspo    │   ENGINE   │     STUDIO       │
│            │   Library) │            │                  │
├────────────┴────────────┼────────────┴──────────────────┤
│      ANALYTICS          │       CREATOR VISION          │
│       CENTER            │        (Living Doc)           │
├─────────────────────────┴───────────────────────────────┤
│                  CREATOR RADAR                           │
│            (Competitor/Creator Tracking)                  │
├─────────────────────────────────────────────────────────┤
│                  ASSET MANAGER                           │
│            (B-Roll, Clips, Media Library)                 │
└─────────────────────────────────────────────────────────┘
```

### Data Flow Between Modules

- **Research Hub** discovers topics → feeds **Scripting Studio** with talking points
- **Reservoir** stores inspiration → feeds **Scripting Studio** with structural frameworks
- **Analytics Center** identifies top performers → feeds **Strategy Engine** with what's working
- **Strategy Engine** assigns missions and schedules → feeds **Command Center** with today's plan
- **Creator Radar** surfaces trending creator content → feeds **Reservoir** and **Research Hub**
- **Creator Vision** provides the strategic filter for every AI suggestion across all modules
- **Asset Manager** catalogs available footage → feeds **Scripting Studio** with B-roll references

---

## Module 1: Command Center (Morning Dashboard)

### Purpose
The first thing you see when you open the app. A single screen that answers: "What do I need to know and do today?"

### Dashboard Components

**1. Today's Content Plan**
- What content is scheduled for today (pulled from Strategy Engine calendar)
- Which content mission it serves (Attract / Nurture / Position / Convert)
- Color-coded mission indicator so you can see balance at a glance
- Status: Draft → Scripted → Filmed → Edited → Scheduled → Posted

**2. Analytics Snapshot**
- Key metrics from the last 7 days vs. previous 7 days (delta arrows)
- Views trend (up/down/flat)
- Retention/watch time trend
- Follower growth rate
- Top performing post of the week with quick-view stats
- Alert flags: "Your Attract content is outperforming Nurture 3:1 this week — consider more Nurture posts"

**3. AI-Suggested Topics**
- 3-5 topic suggestions generated based on:
  - What's performing well in your analytics
  - Trending topics in your pillar areas (from Research Hub crawling)
  - Gaps in your recent content mission balance
  - Topics from your Research Hub you haven't covered yet
- Each suggestion includes: topic, suggested angle, recommended mission, estimated pillar alignment
- One-click to send any suggestion to Scripting Studio

**4. Reservoir Highlights**
- 3-5 recently crawled/saved inspiration pieces that match your pillars
- Pulled from Creator Radar discoveries and Research Hub findings
- Quick-preview with why it was flagged (hook style, structure, visual approach)
- One-click to save to specific Reservoir category or dismiss

**5. Script Drafts Ready for Review**
- Any AI-generated script outlines waiting for your review/editing
- Shows pillar, mission, and estimated format
- One-click to open in Scripting Studio

**6. Upcoming Calendar Glance**
- Next 7 days of scheduled content in compact view
- Mission color-coding
- Empty slots highlighted ("You have no content planned for Thursday")
- Quick-add button to fill gaps

**7. 100-Video Rule Progress**
- Current cycle progress (e.g., "Video 14 of 20 in Cycle 1")
- Top performers from current cycle so far
- When cycle completes: auto-generated "What's Working" brief

---

## Module 2: Research Hub

### Purpose
An ever-growing knowledge base on your content pillars. The app actively crawls the internet for new information, studies, articles, trends, and discussions relevant to your topics — so you always have something substantive to talk about.

### How It Works

**Auto-Crawling Engine**
- Runs on a configurable schedule (daily recommended)
- Sources it pulls from:
  - News sites and blogs (filtered by pillar keywords)
  - Reddit (subreddits mapped to each pillar)
  - Academic papers (Google Scholar, PubMed for psychology content)
  - Twitter/X (trending discussions in pillar spaces)
  - YouTube (trending videos in pillar topics — titles, descriptions, comment themes)
  - Newsletters (subscribed feeds parsed for relevant content)
  - Podcasts (transcript analysis from pillar-relevant shows)
  - Industry reports and whitepapers
  - Forum discussions (Quora, niche forums)
- Each crawled item is:
  - Auto-categorized by pillar
  - Scored for relevance (AI-determined based on your Creator Vision)
  - Summarized (key takeaway in 2-3 sentences)
  - Tagged with potential content angles
  - Flagged if it connects to multiple pillars (ecosystem crossover opportunities)

**Manual Feed**
- Paste any URL, article, or text and the app processes it the same way
- Quick-capture: paste a link with one line of context, AI does the rest
- Voice note capture (future mobile feature): speak a thought, AI transcribes and files it

**Research Hub Views**
- **By Pillar:** See all research organized under each content pillar
- **By Recency:** What's new this week across all pillars
- **By Content Potential:** AI-ranked by "how likely this would make a good video"
- **By Crossover:** Items that bridge multiple pillars (these are gold for the ecosystem model)
- **Unreviewed:** Items you haven't looked at yet

**AI Analysis Layer**
- For each research item, AI generates:
  - 2-3 potential video angles
  - Suggested hook approaches
  - Which content mission it best serves
  - Whether similar content has been done before (by you or creators you track)
  - Estimated audience interest based on your analytics patterns

**"Stories for Later" Integration**
- A quick-capture section specifically for personal experiences, thoughts, and observations
- Maps to the "Stories for Later" method from Section 1
- Each entry gets AI-tagged with relevant pillars and potential content angles
- Can be voice-recorded (future mobile), typed, or photo-captured

---

## Module 3: Evergreen Reservoir (Inspiration Library)

### Purpose
The single source of truth for all content inspiration. Replaces platform bookmarks entirely. Everything you find inspiring — hooks, structures, visual styles, CTAs, storytelling arcs — lives here, organized by WHY it inspired you.

### Category System (Based on Established Framework)

**1. Hooks**
- Opening lines, visual hooks, pattern interrupts
- Tagged by: format (talking head, text, visual), emotion triggered, pillar relevance

**2. Storytelling / Structure**
- Full video structures, narrative arcs, pacing patterns
- Tagged by: duration, format, mission alignment

**3. Visual & Sound Vibe**
- Editing styles, transitions, music choices, color grading, text animations
- Tagged by: energy level (chaotic/dark/serious/hype), format

**4. Text & Captions**
- Caption styles, text overlay approaches, font/styling choices
- Tagged by: platform, format, engagement style

**5. CTAs (Calls to Action)**
- Direct CTAs, subliminal CTAs, comment triggers, bio references
- Tagged by: mission (convert, nurture, attract), placement (video, caption, story)

**6. Concepts**
- Broader creative concepts, series ideas, format experiments
- Tagged by: pillar, mission, effort level, scalability

### How Content Gets In

**From Creator Radar:** When the app discovers high-performing creator content, you can one-click save to any Reservoir category with auto-generated tags.

**From Research Hub:** Research items that inspire a FORMAT (not just a topic) can be routed to the Reservoir.

**Manual Save:** Browser extension or share-sheet integration (future) to save from any platform. For v1: paste URL + select category + optional note on why it inspired you.

**AI Auto-Suggest:** When you save something, AI suggests additional categorization. "You saved this for the hook, but the CTA at the end is also worth noting — save to CTAs too?"

### Reservoir Intelligence

**Pattern Detection:** Over time, the AI identifies patterns in what you save. "You've saved 12 hooks that use the 'contradiction' format — this seems to be your strongest hook style."

**Inspiration Matching:** When you're in the Scripting Studio working on a specific topic/pillar/mission, the Reservoir surfaces relevant saved items automatically. "Here are 5 hooks from your Reservoir that could work for this marketing psychology video."

**Staleness Alerts:** Items saved 6+ months ago get flagged for review. "Still relevant? Archive or keep?"

---

## Module 4: Strategy Engine

### Purpose
The strategic brain of the app. Manages your content calendar, ensures mission balance, tracks the repurposing ladder, and maintains your signature series cadence. This is where planning lives.

### Content Calendar

**Calendar View**
- Monthly and weekly views
- Color-coded by content mission (Attract = blue, Nurture = green, Position = gold, Convert = red)
- Platform indicators (IG, TikTok, YouTube, Stories)
- Drag-and-drop rescheduling
- Click any slot to see full details or create new content

**Queue View**
- Ordered list of upcoming content
- Drag to reorder priority
- Status pipeline: Idea → Scripted → Filmed → Edited → Scheduled → Posted → Analyzed
- Filter by: mission, pillar, platform, status

**Mission Balance Tracker**
- Visual breakdown of mission distribution over last 30 days
- Recommended ratio guidance (heavy on Attract and Nurture early, minimal Convert)
- Alerts when balance is off: "You haven't posted a Position piece in 2 weeks"
- Adjusts recommendations based on creator stage (pre-100 videos vs. post-100)

**Pillar Balance Tracker**
- Same concept but for content pillars
- Ensures the ecosystem model is maintained (not over-indexing on one pillar)
- Flags crossover opportunities: "You haven't combined Psychology + Marketing in a video for 3 weeks"

### Repurposing Ladder

**Automatic Tracking**
- Every piece of content has a "ladder position" indicator
- When a Story performs well → app suggests "Escalate to Reel"
- When a Reel performs well → app suggests "Create Carousel version" and "Consider YouTube deep-dive"
- When a topic consistently performs → app suggests "This could be a product/lead magnet"

**Ladder Visualization**
```
Story → Reel/TikTok → Carousel → YouTube/Long-form → Newsletter → Product
```
- Each piece of content shows where it is on the ladder
- Historical view: which topics have been repurposed how many times and with what results

### Signature Series Manager

- Define your recurring series (name, cadence, pillar, mission)
- Auto-populates calendar slots for series episodes
- Tracks series performance over time
- AI suggests new series concepts based on what's working

### Stories Strategy Planner

- Weekly stories calendar with recommended story types per day
- Maps to the 5 story types from Section 3: Q&A, Value-centric, Signature series, Day-in-life, Transformation
- Tracks story viewership trends
- Suggests story content based on recent posts (e.g., "You posted a reel about cognitive biases — do a Q&A story to drive engagement")

### Posting Schedule Intelligence

- Tracks posting times and correlates with performance
- After 3-4 weeks of data, suggests optimal posting windows based on YOUR audience
- Platform-specific recommendations
- Accounts for your target avatar's schedule (students: before/after class, evenings)

---

## Module 5: Scripting Studio

### Purpose
Where content goes from idea to filmable plan. Implements the "Structured Flexibility" approach: AI generates the strategic framework (talking points, sequence, pacing, hooks), and you deliver it naturally.

### Scripting Workflow

**Step 1: Choose Your Starting Point**
- Start from an AI-suggested topic (from Command Center)
- Start from a Research Hub item
- Start from a Reservoir inspiration piece
- Start from scratch (enter topic manually)
- Start from a high-performing past video (repurposing flow)

**Step 2: AI Generates Framework**
Based on the 6-part storytelling framework from Section 3:

1. **Hook** — AI generates 3-5 hook options (word-for-word, since hooks should be scripted exactly). Pulls from your Reservoir's hook patterns and what's worked in your analytics.
2. **Problem** — AI articulates the audience pain point based on your avatar's psychographics and the specific topic.
3. **Promise** — What the viewer will gain. Tied to the content mission.
4. **Credibility** — AI suggests which proof points to reference (your experience, client results, research, etc.)
5. **Delivery** — Bullet-pointed talking points in suggested sequence. NOT a word-for-word script. Includes pacing notes ("slow down here," "this is the emotional peak," "pause for emphasis").
6. **CTA** — Suggested call-to-action matched to the content mission. Direct or subliminal based on context.

**Step 3: Creator Edits & Refines**
- Edit any section inline
- Reorder talking points via drag-and-drop
- Ask AI to regenerate any section with different angle
- Add personal notes and reminders ("remember to mention the BPD connection here")
- Mark sections as "strong" or "needs work" for AI learning

**Step 4: Shot List Generation**
- Based on the script framework, AI suggests:
  - Talking head segments (which points to deliver on camera)
  - B-roll needs (references your Asset Manager for existing clips)
  - Text overlay moments
  - Overlay/screenshot needs
  - Music mood suggestions
- Exportable as a simple checklist for filming

**Step 5: Caption Pre-Write**
- AI drafts caption based on the script content
- Ensures first visible characters hook the reader
- Includes relevant hashtags (platform-specific)
- CTA in caption mirrors or complements the video CTA

### Batch Scripting Mode

- Script 4-5 videos in one session (maps to the 60-90 minute batching recommendation)
- AI pre-generates frameworks for all queued topics
- Side-by-side view so you can ensure variety across the batch
- Mission balance check: "This batch is 3 Attract and 2 Nurture — no Position content. Want to swap one?"

### Script Templates

- Save successful script structures as reusable templates
- AI suggests templates based on the content type
- Templates categorized by: pillar, mission, format, duration

### Voice & Tone Calibration

- The app does NOT try to write in your voice — it provides strategic ammunition
- Output format is always: talking points + sequence + pacing guidance
- Over time, AI learns which hook styles you select vs. reject, which structures you prefer, and which talking point depth levels work for you

---

## Module 6: Analytics Center

### Purpose
Pulls real performance data from Instagram, TikTok, and YouTube. Focuses on the two metrics that matter (views and retention) while providing deeper drill-downs when needed. Generates actionable insights, not just charts.

### Platform Connections

- **Instagram:** Via Instagram Graph API (requires Business/Creator account)
- **TikTok:** Via TikTok API for Business
- **YouTube:** Via YouTube Data API v3
- Data syncs on a configurable schedule (default: every 6 hours)

### Core Dashboard (Section 6 Aligned)

**The Two Metrics That Matter**
- **Views** — Total, average per post, trend line (7-day, 30-day, 90-day)
- **Retention / Watch Time** — Average, trend line, per-platform breakdown

**Weekly Performance Brief (Auto-Generated)**
- AI-written summary of the week: what worked, what didn't, patterns detected
- Compares to previous weeks and long-term trends
- Specific recommendations tied to your Creator Vision

**Mission Performance Breakdown**
- Views and retention segmented by content mission
- "Your Attract content averages 2.3x more views than Nurture, but Nurture has 40% higher retention"
- Helps calibrate strategy

**Pillar Performance Breakdown**
- Same segmentation by content pillar
- Identifies which pillars are carrying weight and which need attention

### 100-Video Rule Engine

**Cycle Tracking**
- Automatically tracks which cycle you're in (Cycle 1: videos 1-20, etc.)
- At the end of each 20-video cycle:
  - Identifies top 4 performers (top 20%)
  - Generates "What's Working" brief analyzing common patterns
  - Patterns analyzed: duration, hook style, pillar, mission, format, posting time, caption length
  - Recommendations for next cycle

**Cumulative Learning**
- After each cycle, the AI model gets smarter about what works for YOU
- By Cycle 5 (video 100), the app should be generating highly calibrated suggestions

### Content-Level Analytics

For each individual post:
- Views, retention curve, engagement metrics
- Which mission and pillar it was tagged as
- Where it sits on the repurposing ladder
- Performance vs. average for that mission type
- AI assessment: "This outperformed your average Attract content by 180% — the contradiction-style hook and the BPD vulnerability angle likely drove this"

### Conversion Tracking (Phase 2+)

- Track which content drives sales (link clicks, DM automations, story swipe-ups)
- Correlate sales spikes to specific content posted 1-2 days prior
- Over/under promotion alerts
- Best-performing conversion content formats

### Monthly Review Generator

- Auto-generates the monthly evaluation report recommended in Section 6
- Includes: analytics summary, mission balance, pillar balance, top performers, underperformers, AI recommendations
- Includes personal reflection prompts (from Section 6's framework)
- Includes audience feedback themes (from comments/DMs if integrated)

---

## Module 7: Creator Radar

### Purpose
Tracks creators you follow and auto-discovers rising creators in your space. Surfaces their top-performing content so you can study what's working without manually checking accounts.

### Creator Tracking (Manual Add)

- Add any creator by username (IG, TikTok, YouTube)
- App monitors their posting activity and performance signals
- Weekly digest: "Here's what your tracked creators posted this week, ranked by estimated performance"
- Drill down to see any video with AI analysis of why it likely performed well

### Auto-Discovery Engine

- Uses your content pillar keywords and the Creator Discovery Protocol
- Scans platforms for the "outlier signal": high engagement from low-follower accounts
- Surfaces potential creators to watch with:
  - Their top-performing recent content
  - Estimated growth rate
  - Which of your pillars they align with
  - Gap analysis: what they're NOT covering that you could
- You can: Add to tracked list, Dismiss, or Save specific content to Reservoir

### Trend Detection

- Across all tracked and discovered creators, identifies emerging:
  - Topics gaining traction
  - Format innovations (new editing styles, hooks, structures)
  - Platform feature adoption (new IG features, TikTok tools)
- Feeds these trends into the Research Hub and Strategy Engine

### Competitive Gap Map

- Maintains a living gap analysis based on Section 2's framework
- "Creators in the marketing psychology space are all doing X — nobody is doing Y"
- Updated as new creators are discovered and tracked
- Directly informs your positioning and topic selection

---

## Module 8: Creator Vision (Living Document)

### Purpose
A digital, interactive version of the creator-vision-state.md document. Not just a static page — it's a living strategic document that evolves based on real data and prompts regular review.

### What It Contains

**Branch 1: The What**
- Core message (current version with revision history)
- Content pillars with ecosystem mapping visualization
- AI-suggested message refinements based on what's resonating with your audience

**Branch 2: The Who**
- Target avatar (demographics + psychographics)
- Evolving pain points list (updated from audience feedback and analytics)
- "What's resonating" tracker — which psychographic angles get the most engagement

**Branch 3: Uniqueness**
- Pain, Passion, Experiences, Skill Set documentation
- Intersection statement
- AI suggestions for new angles to explore based on audience response

**Branch 4: Monetization**
- Current stage indicator
- Ecosystem pipeline visualization
- Revenue tracking (when applicable)

### Monthly Review System

- On a configurable cadence (default: monthly), the app surfaces structured reflection questions from Section 6:
  - "Do I feel happy with the content I'm making?"
  - "Am I fully aligned with this content?"
  - "Can I see myself doing this for another year or two?"
  - "Where is my time and energy best spent right now?"
- Review is saved with timestamp, creating a journal of strategic evolution
- AI can analyze trends across reviews: "You've mentioned burnout concerns in 3 of the last 4 reviews — here are some framework suggestions from Section 6"

### Anti-Burnout Monitor

- Based on posting consistency, content quality signals, and review responses
- Suggests framework-aligned reductions when burnout signals appear:
  - Drop the "Tell" phase
  - Simplify captions
  - Reduce story frequency
  - Skip fancy edits
  - But keep posting main content
- Never suggests disappearing — always suggests reducing elements

---

## Module 9: Asset Manager (B-Roll & Media Library)

### Purpose
Catalogs all filmed footage — B-roll clips, talking head takes, photos, screenshots — organized for fast retrieval during editing.

### Features

**Clip Cataloging**
- Upload clips from phone (batch upload)
- Auto-tag by: action type, mood/attitude, angle, location, date filmed
- AI-assisted tagging: "This looks like desk work, focused attitude, straight-on angle"
- Manual override on any tag

**Search & Filter**
- "Show me all focused desk work clips shot from the side"
- "Show me chaotic energy dancing clips"
- "Show me B-roll I haven't used in any video yet"

**Usage Tracking**
- Tracks which clips have been used in which videos
- Prevents over-reuse of the same B-roll
- Suggests when it's time to batch-film new B-roll based on depleted categories

**Shot List Integration**
- When the Scripting Studio generates a shot list, it cross-references the Asset Manager
- "You need 'writing on whiteboard' B-roll — you have 3 clips available" vs. "You need 'running outdoors' B-roll — none available, add to next filming session"

---

## Phased Build Plan

### Phase 1: Foundation (Weeks 1-4) — "Make It Usable"

Build the core infrastructure and the modules you'll use DAILY from day one.

**Build:**
- User authentication and basic app shell
- Database architecture (see Data Architecture section)
- **Creator Vision module** — digital version of the state document (this is your strategic foundation)
- **Strategy Engine (basic)** — content calendar + queue + mission tagging (no AI yet, just the planning tool)
- **Scripting Studio (basic)** — the 6-part framework template, manual input, batch scripting view (no AI generation yet)

**Why this first:** You need to plan and script content before you post. These three modules let you do that immediately, even without AI or analytics. You can start creating content while building the rest.

### Phase 2: Intelligence Layer (Weeks 5-8) — "Make It Smart"

Add AI capabilities to the existing modules and build the research engine.

**Build:**
- AI integration across Scripting Studio (hook generation, talking point generation, caption drafting)
- **Research Hub** — auto-crawling engine + manual feed + AI analysis
- **Reservoir** — full inspiration library with categorization and search
- AI-suggested topics on the Strategy Engine
- **Command Center dashboard** — pulling from all active modules

**Why second:** By now you're posting content and have the planning infrastructure. Adding AI makes everything faster and the research/reservoir modules give you an endless supply of topics.

### Phase 3: Data Layer (Weeks 9-12) — "Make It Measurable"

Connect to platforms and start learning from real performance data.

**Build:**
- **Analytics Center** — API connections to IG, TikTok, YouTube
- 100-Video Rule engine
- Mission and pillar performance breakdowns
- Weekly auto-generated performance briefs
- Analytics-informed suggestions flowing into Strategy Engine and Scripting Studio

**Why third:** You need a body of work before analytics matter (Section 6's explicit warning). By week 9, you should have 30-50+ posts — enough data to start finding patterns.

### Phase 4: Discovery Layer (Weeks 13-16) — "Make It Aware"

Add external awareness — what's happening in your space beyond your own content.

**Build:**
- **Creator Radar** — tracked creator monitoring + auto-discovery engine
- Trend detection feeding into Research Hub
- Competitive gap map
- **Asset Manager** — B-roll cataloging and search

**Why fourth:** These are powerful but not essential for day-one content creation. By this point your workflow is established and these modules enhance it.

### Phase 5: Refinement (Ongoing) — "Make It Yours"

Iterate based on actual usage patterns.

**Build:**
- Pattern detection across all modules ("you always pick contradiction hooks")
- Repurposing ladder automation
- Conversion tracking
- Stories strategy intelligence
- Monthly review system with AI trend analysis
- Anti-burnout monitoring
- Browser extension for quick-saving to Reservoir
- Export/sharing capabilities

---

## Data Architecture Considerations

### Core Entities

**Content Piece** (central entity — everything connects to this)
- ID, title, topic, status (idea → posted → analyzed)
- Content mission (Attract/Nurture/Position/Convert)
- Content pillar(s)
- Platform(s) targeted
- Format (reel, story, carousel, YouTube, etc.)
- Style (talking head, silent film, narration, etc.)
- Script/framework reference
- Repurposing ladder position
- Parent content (if repurposed from something)
- Analytics data (views, retention, engagement — per platform)
- Signature series reference (if part of one)
- Posted date, scheduled date

**Research Item**
- ID, source URL, source type (article, Reddit, academic, etc.)
- Title, summary (AI-generated)
- Pillar tag(s)
- Content potential score
- Suggested angles
- Status (unreviewed, reviewed, used, archived)
- Created date, last reviewed date

**Reservoir Item**
- ID, source URL or manual entry
- Category (Hook, Structure, Visual, Text, CTA, Concept)
- Tags (format, emotion, energy level, pillar relevance)
- Note (why it inspired you)
- Times referenced in scripts
- Created date, last referenced date

**Creator (tracked)**
- ID, username, platform(s)
- Pillar alignment
- Discovery method (manual add vs. auto-discovered)
- Performance trend
- Gap analysis notes

**Analytics Snapshot**
- Content piece reference
- Platform
- Views, retention/watch time, engagement metrics
- Timestamp
- Compared-to-average flags

**Creator Vision**
- Message (with version history)
- Pillars (with ecosystem connections)
- Avatar (with evolving pain points)
- Uniqueness profile
- Monetization stage
- Monthly review entries

### Relationships to Build For

- Content pieces can be parents of other content pieces (repurposing chain)
- Research items can spawn multiple content pieces
- Reservoir items can be referenced by multiple scripts
- Analytics data aggregates by: mission, pillar, format, style, platform, time period
- Creator Vision data filters AI suggestions across all modules

### Future-Proofing for Teams

Even though v1 is solo, structure the database with:
- User ID on every entity
- Workspace/organization concept (inactive but present)
- Role-based access control schema (unused but ready)
- This prevents a painful migration later when you add team features

---

## API & Integration Requirements

### Platform APIs (Phase 3)

**Instagram Graph API**
- Requires: Facebook Developer account, Instagram Business/Creator account
- Data available: Impressions, reach, engagement, follower demographics, story insights
- Rate limits: 200 calls/user/hour
- Note: Instagram API does NOT provide retention/watch time for Reels as granularly as in-app analytics. May need screenshot-import as fallback for some metrics.

**TikTok API for Business**
- Requires: TikTok for Developers account
- Data available: Video views, likes, comments, shares, watch time, audience demographics
- Rate limits: Varies by endpoint
- Note: TikTok's API access for individual creators (not businesses) can be limited. Research current state of Creator API access before building.

**YouTube Data API v3**
- Requires: Google Cloud project
- Data available: Views, watch time, retention curves, subscriber changes, traffic sources
- Rate limits: 10,000 units/day (generous for single-creator use)
- Note: Most complete analytics API of the three. Retention curve data is gold.

### AI API (Phase 2)

**Claude API (Anthropic)** — Recommended for:
- Script framework generation (complex reasoning, understands structure)
- Research item analysis and summarization
- Hook generation (creative + strategic)
- Weekly performance brief generation
- Creator Vision refinement suggestions

**Considerations:**
- Context window usage: The Creator Vision document should be passed as context for every generation call so suggestions are always on-brand
- Cost management: Cache the Creator Vision context, batch research analysis calls
- Model selection: Use Sonnet for routine tasks (summaries, tagging), Opus for complex generation (scripts, strategic analysis)

### Web Crawling (Phase 2)

**For Research Hub auto-crawling:**
- RSS feed parsing for blogs and newsletters
- Reddit API for subreddit monitoring
- Google Scholar API or Semantic Scholar API for academic papers
- Social media scraping considerations: Platform ToS compliance is critical. Use official APIs where available, RSS/public feeds otherwise
- Consider a service like Apify or custom scrapers for platform-specific content discovery

### Future Integrations

- **CapCut:** No public API currently. Asset Manager would need manual import.
- **Notion:** If you want to sync Creator Vision or research notes bidirectionally.
- **Google Docs:** For script export/collaboration.
- **Buffer/Later:** For scheduling posts across platforms (could replace needing to schedule natively).

---

## Key Design Principles

### 1. Creator Vision as the Filter
Every AI suggestion, every auto-categorization, every recommendation should be filtered through the Creator Vision. The app shouldn't suggest generic "trending topics" — it should suggest topics that align with YOUR pillars, YOUR audience, YOUR mission balance, YOUR brand vibe.

### 2. Action-Oriented, Not Information-Overload
The biggest risk with an app this comprehensive is drowning in data. Every screen should answer "What should I DO with this?" not just "Here's some information." The Research Hub shouldn't just show articles — it should say "Here's an article + here's how it could become a video + here's the hook."

### 3. Speed Over Perfection in v1
You're building this while also creating content. The app needs to be useful fast. Phase 1 should be a functional planning tool within 1-2 weeks, even if it's ugly. Polish comes later. This IS the MVC philosophy applied to product development.

### 4. The 80/20 of Features
20% of the features will deliver 80% of the value. For you specifically, that 20% is likely:
- Content calendar with mission tagging
- AI script framework generation
- Research Hub auto-crawling
- Analytics dashboard with the two key metrics
- Reservoir with search

Build these first. Build them well. Everything else is enhancement.

### 5. Build for Solo, Architect for Scale
Every database table has a user_id. Every API call is user-scoped. Every AI prompt includes user-specific context. This costs nothing extra now and saves months of refactoring later.

---

## Open Questions for Future Sessions

1. **Mobile companion** — When you add mobile, is it a full-featured app or a lightweight companion (quick capture, notifications, basic calendar view)?

2. **ManyChat integration** — Section 5 covers DM automation extensively. Should the app integrate with ManyChat or build its own DM automation?

3. **Community features** — When productized, should there be a community layer where creators share Reservoir items or Research findings?

4. **Notification strategy** — How aggressive should the app be with prompts? Daily nudges? Only when something important happens? Configurable?

5. **Offline capability** — Any need for offline access (scripting on planes, etc.)?

6. **Export formats** — What do you need to export? Scripts to Google Docs? Analytics to PDF? Calendar to external tools?

---

## Summary: What You're Building

**Genesis** isn't just a content planning tool. It's the CREATE framework turned into software — an AI-powered operating system that handles the 80% (planning, research, strategy, analysis) so you can focus on the 20% that only YOU can do (filming, delivering, connecting with your audience).

The phased build ensures you have something usable within weeks, not months. Each phase adds a layer of intelligence. By Phase 3, the app is learning from your actual performance data. By Phase 4, it's aware of your entire competitive landscape.

Built for one. Architected for many.
