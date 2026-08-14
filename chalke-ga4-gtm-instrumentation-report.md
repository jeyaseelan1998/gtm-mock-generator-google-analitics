# GA4 & GTM Instrumentation — Chalke Festival Hub
### Phase 1 Analytics Framework — Requirements Analysis & Delivery Estimate
*Prepared 30 July 2026*

---

## 1. Mandatory Requirement (gates everything else)

| Requirement | Why it's first |
|---|---|
| Documented tracking plan (event/parameter naming taxonomy) | GA4 hard limits: 50 event-scoped custom dimensions, 25 user-scoped, 10 item-scoped, 50 custom metrics per standard property. Renaming isn't possible once registered — only archive + recreate. |
| Consent Mode configured | Required before any member-identifying event fires (logged-in product). |
| Beacon → GA4 bridge for membership data | Without this, tier/status/cohort user properties (and every tier-based report) are impossible regardless of event quality. |

---

## 2. Event Catalogue

### Authentication & Activity

| Event | Captures | Origin |
|---|---|---|
| `login` | Successful sign-in | Custom (app state) |
| `logout` | Sign-out | Custom |
| `sign_up` | Registration completed | Custom |
| `registration_abandoned` | Form started, not submitted | Custom |
| `profile_updated` | Profile edit saved | Custom |
| `password_reset` | Reset requested/completed | Custom |
| `session_start` | Session begins | Automatic (GA4) |
| `user_engagement` | Engagement time | Automatic (GA4) |
| `returning_member` | Membership-aware return visit | Custom |

### Content Engagement

| Event | Captures | Origin |
|---|---|---|
| `content_view` | Talk/page opened | Custom |
| `video_start` | Playback begins | Custom (player hook) |
| `video_progress` | 25/50/75% thresholds | Custom (player hook) |
| `video_complete` | 100%/end reached | Custom (player hook) |
| `transcript_open` | Transcript panel opened | Custom |
| `transcript_download` | Transcript downloaded | GTM file-download trigger* |
| `audio_play` | Audio content started | Custom (player hook) |
| `article_read` | Read-completion signal | Custom |
| `related_content_click` | Click from "related" module | Custom |
| `continue_watching_click` | Resume from saved position | Custom |

### Search & Discovery

| Event | Captures | Origin |
|---|---|---|
| `search` | Search performed (+ `search_term`) | Custom |
| `search_zero_results` | Search with 0 results | Custom |
| `filter_open` | Filter panel opened | Custom |
| `filter_apply` | Filter applied | Custom |
| `filter_remove` | Filter cleared | Custom |
| `sort_change` | Sort order changed | Custom |

### Feature Usage

| Event | Captures | Origin |
|---|---|---|
| `bookmark_add` / `bookmark_remove` | Save/unsave content | Custom |
| `rating_submit` | Rating given | Custom |
| `feedback_submit` | Feedback submitted | Custom |
| `speaker_follow` | Favourite a speaker | Custom |
| `playlist_create` | Playlist saved | Custom |
| `resource_download` | Non-transcript file download | GTM file-download trigger* |
| `click` (outbound) | External link followed | GTM auto-event listener |
| `share` | Share action | Custom |

### Navigation & Journey

| Event | Captures | Origin |
|---|---|---|
| `page_view` | Landing/exit pages, journeys | Automatic (GA4) |
| `cta_click` | CTA clicked | Custom |

*\* Works only if files are served as direct links, not an in-app viewer.*

---

## 3. Parameters

| Parameter | Type | Carried on | Example |
|---|---|---|---|
| `content_id` | string | all content/feature events | `talk-4471` |
| `content_title` | string | content events | `The Battle of Sarum Hoard` |
| `speaker` | string | content, speaker_follow | `Alice Roberts` |
| `topic` | string | content, search, filter | `Roman Britain` |
| `category` | string | content, filter | `Archaeology` |
| `content_type` | string | content events | `video` |
| `collection` | string | content events | `2025 Festival Talks` |
| `duration` | integer (sec) | video/audio events | `2760` |
| `percent` | integer | video_progress | `25/50/75` |
| `search_term` | string | search events | `iron age hillforts` |
| `results_count` | integer | search events | `0` |
| `filter_type` | string | filter events | `era` |
| `filter_value` | string | filter events | `medieval` |
| `sort_option` | string | sort_change | `newest` |
| `rating_value` | integer | rating_submit | `4` |
| `link_url` | string | outbound/related clicks | `https://…` |
| `device_category` | string | all events | `mobile` |

---

## 4. User Properties

| Property | Source | Set when | Enables |
|---|---|---|---|
| `membership_tier` | Beacon | login/session start | Behaviour-by-tier reporting |
| `membership_status` | Beacon | login/session start | Active vs inactive split |
| `member_type` | Beacon | login/session start | Segment by member type |
| `registration_cohort` | Beacon | login/session start | Cohort/retention analysis |

---

## 5. Reporting Feasibility

| Dashboard | GA4 tool needed | Feasible natively? | Caveat |
|---|---|---|---|
| Member Activity | Engagement + User reports, custom cohort | Mostly | "Returning member" needs a custom Exploration — GA4's built-in new/returning is device-based, not membership-based |
| Content Performance | Explore free-form report | Partially | Completion rate & watch time need a calculated metric; repeat-visit correlation needs BigQuery + Looker Studio |
| Search Behaviour | Native GA4 search report | Yes | None, if `search` recommended event is used |
| Feature Usage | Explore event-count table | Yes | None |
| Platform Usage | Tech + Pages/Path Exploration | Yes | None |

---

## 6. Delivery Estimate

| Phase | Work | Owner | Duration |
|---|---|---|---|
| A | Tracking plan + GA4/GTM setup | Analytics engineer | 4–5 days |
| B | Beacon → GA4 bridge | Frontend dev | 3–5 days |
| C | Frontend instrumentation (video, search, feature buttons) | Frontend dev | 15–20 days |
| D | GTM tags/triggers/variables | Analytics engineer | 4–5 days |
| E | QA in GA4 DebugView | Both | 3–5 days |
| F | Explore/Looker Studio reports | Analytics engineer | 3–5 days |

**Total: 7–9 weeks** with 2 people working in parallel (~32–40 person-days).

**Frontend code changes are required** — GTM alone only covers ~4–5 of the 38 events (page views, outbound clicks, direct-link downloads); everything touching membership state, video position, search, or feature buttons needs a `dataLayer.push()` added to the Hub's own code. Solo delivery: ~11–13 weeks.

---

*Sources: [GA4 recommended events](https://support.google.com/analytics/answer/9267735), [GA4 custom dimension/metric limits](https://support.google.com/analytics/answer/9267744)*
