# v0.16.0 (December 2026)

It's been six months since the last proper release post, so this is a long one. v0.15.0 went live in August without an announcement, so everything from that version is in here too.

Since June, about 1,000 of you added more than 3,000 handheld reports and over 400 PC reports. Thank you, the site is nothing without those.

## New emulators and devices

- **XenDroid** and **Xendroid+** are finally here, with the same settings the emulators themselves use. There were seven separate requests for this one. I wanted to see if it would stick around first, sorry for the wait.
- **DroidDeck**, **ARMSX3**, **NX** and **touchHLE** were added as well.
- Lots of new devices, many of them requested by you: the Galaxy S26 Ultra, Oppo Find X9, OnePlus 15R, Honor Magic 8 Lite, Legion Y700 Gen 5, Galaxy Tab S11 and more.

## Creating reports

- **The driver list went from about 300 to almost 900 drivers.** It now includes drivers from DroidDeck, GameNative, WinNative, Banners Turnip, Weab-Chan, ARMSX2 and others, plus Mali and Xclipse drivers. If yours is still missing, you can type it in yourself ([#272](https://github.com/Producdevity/EmuReady/issues/272)).
- **Use last settings** fills in the emulator settings from your previous report, so you don't have to enter everything again ([#229](https://github.com/Producdevity/EmuReady/issues/229)).
- If your CPU or GPU is missing, there is now a link next to the field to request it ([#260](https://github.com/Producdevity/EmuReady/issues/260)).
- Text like `resolution=1920x1080` or `<3` no longer gets mangled when you save a report.
- Eden settings use the right resolution scale again. Some values were off by a step.
- Pressing Cmd+Enter or Ctrl+Enter posts your comment.

## Using the site on your phone

This was overdue. Dropdowns used to float away from their field when you scrolled, and the keyboard could cover half of what you were doing.

- All dropdowns, search fields and inputs were rebuilt. The list stays attached to its field, and on a phone it opens full screen.
- Long lists load a bit at a time while you scroll, instead of everything at once.
- Every dialog stays above the keyboard, and the page behind it stays where it is.
- You can add a game from your phone now ([#249](https://github.com/Producdevity/EmuReady/issues/249)).

## Your profile

- **My Reports** shows everything you submitted and whether it's pending, approved or rejected ([#144](https://github.com/Producdevity/EmuReady/issues/144)).
- **Bookmarks** can be filtered and sorted, and you can bookmark a report straight from the list ([#62](https://github.com/Producdevity/EmuReady/issues/62)).
- The report filters link to your saved devices and chips ([#68](https://github.com/Producdevity/EmuReady/issues/68)).
- You can **block someone**. You won't see their reports, comments and activity anymore, and they won't see yours. Moderators can still see everything they need to do their work.
- If you delete your account, your reports stay but your name is removed from them.

## Notifications

- They are more reliable. Some never arrived before, like votes on comments.
- Opening a notification takes you to the right report or comment.
- Downvotes and "new report for a device or chip you follow" are off by default now. If you already chose a setting yourself, that stays.

## Privacy

- Google Analytics only loads if you accept it. Before that, nothing is sent to Google.
- You can change your mind at any time with the cookie settings link at the bottom of every page. Saying no also removes the old cookies.
- The Ko-fi script is gone. The button just opens Ko-fi in a new tab.
- The [privacy page](https://www.emuready.com/privacy) lists which companies are involved and what they receive.

## Fixes

- Opening a report could show an error page if you had visited the site before. That was an old cache on your device, and it cleans itself up now.
- The page wouldn't scroll after you closed the filters on desktop ([#462](https://github.com/Producdevity/EmuReady/issues/462)).
- Searching from the menu kept showing the previous search ([#465](https://github.com/Producdevity/EmuReady/issues/465)).
- Searching reports mixed in results that didn't belong there.
- Very large cover art broke the report page ([#337](https://github.com/Producdevity/EmuReady/issues/337)).
- What you typed could disappear while the page was still signing you in.
- Featured reports could open a "Report Unavailable" page.

## For moderators

- PC reports have the same processed reports page as handheld reports.
- You get a notification when someone flags a report, with the game, the device and the reason in it.
- Changing a decision on a report now also corrects the trust points and the public pages.
- The custom fields of an emulator can be edited as JSON. Fields that reports already use are protected.
- Removing an image from a game is now actually saved.
- The admin menu follows your current role right away.

## For developers

- EmuReady moved from Vercel to our own server, with uploaded images on Cloudflare R2.
- Next.js is on 16.4.6.
- Notifications are saved together with the change that caused them and sent by a background worker, so a crash no longer loses them.
- New in the mobile API: driver search in pages, and a smaller paged list of reports per game. The API docs are up to date again.
- The service worker only caches images now. Pages and scripts always come from the server.
- All pickers, inputs and dialogs share one set of components in `src/components/ui`.
- [CONTRIBUTING.md](https://github.com/Producdevity/EmuReady/blob/master/CONTRIBUTING.md) was rewritten. If you want to help out, start there.

Found something broken? [Open an issue](https://github.com/Producdevity/EmuReady/issues/new/choose) or tell me on Discord.

**Full changelog**: https://github.com/Producdevity/EmuReady/compare/v0.14.0...v0.16.0

---

# 🚀 EmuReady Release Notes – 22 August 2026 (v0.15.0)

v0.15.0 brings the PC moderation workflow up to parity with handheld reports, hardens the web and mobile API paths, and cuts unnecessary server traffic. It also includes a set of smaller fixes across report browsing, comments, notifications, admin tools, and GameNative configuration.

## Users

- Handheld report search now combines the search term with approval and ownership rules correctly. Signed-out users see matching approved reports, signed-in users also see their own matching pending reports, and unrelated reports no longer leak into the results.
- Comments and replies can now be submitted with Cmd+Enter or Ctrl+Enter without bypassing validation or human-verification checks.
- Oversized cover art no longer pushes handheld or PC report detail cards outside their containers.
- Translation language detection now loads only when translated content is near the viewport, and cached translated text is reset when the source content changes.
- Notification lists load only while the notification menu is open. The unread badge refreshes less often in the background and refreshes again when the menu is opened.
- Handheld and PC report filters now use the async selectors consistently instead of depending on feature flags.
- New GameNative configurations now default `startup_selection` to Essential, matching the generated configuration.

## Moderators and admins

- Added a processed PC reports page with status filtering, search, sorting, pagination, status overrides, and reset-to-pending actions.
- Handheld and PC processed-report actions now share the same admin UI and keep trust changes, notifications, and cache invalidation aligned.
- Moderator-role users and above now receive notifications when handheld or PC reports are submitted through the web or mobile API.
- Report submission and moderation paths now share more of their validation and persistence logic, including description sanitization for PC and mobile submissions.
- Custom field template search now matches template names, descriptions, field names, and field labels, with a separate empty state when no filtered results match.
- CPU and GPU admin pages now request the correct brand category from the server instead of maintaining client-side brand allowlists.
- IGDB image selection is available to moderators while the normal author flow keeps its existing RAWG and TheGamesDB choices.
- Admin pages use more of the shared layout, error, statistics, and empty-state components. Deleting an in-use performance scale now completes its replacement step before removal.

## Developers and contributors

- Anonymous public GET lookups can use shared-cache headers. Authenticated requests, errors, batches, mutations, and requests carrying credentials remain `private, no-store`.
- Mobile CORS and origin handling were standardized. Browser requests with untrusted origin metadata are rejected, while native clients without browser origin headers continue to work.
- Explicit invalid `Authorization: ApiKey ...` credentials are rejected. The legacy `x-api-key` fallback remains temporarily permissive for shipped mobile clients that also use Bearer authentication.
- Steam batch lookup now uses one shared service for the mobile API and admin tools, preserves the requested App ID order, and returns explicit not-found results.
- CPU and GPU code now lives in feature-owned modules with shared contracts, repositories, services, policies, mappers, routers, and admin components.
- Mobile API documentation and generated OpenAPI output were refreshed for the current authentication, validation, hardware lookup, report, and Steam batch contracts.
- Game image handling now uses provider-aware validation and rendering, and the deprecated image proxy path was removed.
- Removed unused realtime notification/SSE code, Vercel Analytics integration, old popup code, and the experimental v2 listings implementation.
- Session analytics now derive sign-in method, page views, and interaction counts from actual client activity instead of placeholder values.
- Test coverage was expanded for mobile authentication, proxy origin handling, CORS, tRPC cache policy, Steam batch lookups, CPU/GPU modules, PC moderation, notifications, session tracking, admin search, report layout, and search visibility across user roles.

---

# 🚀 EmuReady Release Notes – 4 June 2026 (v0.14.0)

This update is smaller than the v0.13.0 catch-up release, but it touches some important day-to-day workflows. The main themes are safer moderation, better spam protection, faster report browsing, and fewer stale-cache issues. Routine cleanup, small dependency churn, and test-only refactors are omitted unless they affect users, moderators, or maintenance.

## Users

- Human verification now uses Cloudflare Turnstile instead of reCAPTCHA for game, report, and comment submissions, with challenge-on-demand behavior when spam or rate-limit checks need more confidence.
- Game submission now has stronger duplicate and rate-limit handling, clearer duplicate/submission-limit error handling, and safer defaults for signed-out users.
- Compatibility report tables now respect modifier-click and middle-click behavior, so rows can be opened in new tabs without fighting the table click handler.
- Handheld and PC browsing now use lighter async lookup filters for large device, SoC, CPU, and GPU lists where enabled, with longer-lived lookup caches to reduce repeated loading.
- Markdown inline code/backticks no longer get generated incorrectly, and game placeholder artwork was refreshed.
- The service worker was reworked to avoid stale static assets and old registration scripts, reducing cases where users could keep seeing outdated pages after a deploy.
- PC report visibility was tightened to better match handheld report behavior for shadow-banned or rejected submissions.
- Seeded hardware data now includes additional Xiaomi, POCO, and Black Shark devices, plus Snapdragon 6 Gen 3 and Snapdragon 8 Elite Gen 5 SoCs.
- Notification counts and several page-level error states were made more reliable when returning to the site or when a data load fails.

## Moderators and admins

- Pending handheld and PC approval queues now have a review-risk filter that combines author-risk and submission-risk signals.
- Review queues now use a shared compatibility report review modal for handheld and PC reports, showing the game, hardware, emulator, performance, notes, custom fields, author link, risk warnings, and rejection presets in one place.
- Admins can now auto-reject matching review-risk reports from the risk-only approval queues. The action previews how many reports qualify, confirms the exact scope, and generates rejection notes from the detected risk signals.
- The auto-reject rule rejects reports with high author risk, and reports with high submission risk only when the author also has at least one author-risk signal.
- Bulk and single-report review flows now handle author/submission risk warnings more consistently, including safer messaging when selected reports include risky submissions.
- Auto-rejection now guards against status races before updating reports and keeps trust/notification side-effect failures from making an already-applied rejection look like a failed request.
- Admin queue and edit links were cleaned up with safer new-tab behavior, direct user links, shared error states, and more consistent handheld/PC approval behavior.
- Admin editing pages for games, emulators, emulator custom fields, and reports were reorganized around client/server boundaries and shared loading behavior.
- Experimental cache monitoring and cache-warming admin routes were removed after the SEO/cache implementation moved toward Next cache primitives.

## Developers and contributors

- Upgraded the core stack to Next 16.2, React 19.2, Prisma 7.8, the Prisma PG adapter, and updated Next/React type packages.
- Prisma generation is now part of type-check and Vercel build scripts, Prisma config owns datasource/migration paths, and app imports distinguish browser-safe `@orm` from server `@orm/client`.
- Added composite database indexes for common handheld and PC report listing queries by status, created date, hardware, game, emulator, and author.
- Listing and PC listing repositories were reworked to reduce query churn, support risk-filtered pending queues, expose async filter option endpoints, and better share status/visibility logic.
- SEO and cache invalidation were refactored around Next cache components/cache lifetimes and explicit invalidation helpers; older custom SEO cache metrics and warming utilities were removed.
- Service-worker registration moved into the app with `/sw.js`, stricter no-cache headers for the worker, and cleanup for old service-worker registrations.
- Sentry and server initialization now avoid production-build side effects, only enable Sentry wrapping when configured, and upload source maps only in the intended build environment.
- Error handling gained safer tRPC app-error extraction, serialized error causes, clearer route errors, and more consistent HTTP/API logging.
- Mobile API docs and OpenAPI output were refreshed for the latest auth, nullable input, and custom-field value shapes.
- Spam detection now supports separate limits for reports, comments, and game submissions, role/trust-aware report limits, duplicate detection controls, and Turnstile challenge escalation.
- Custom field validation and seeding were expanded, including categorized seeded fields for Eden, Azahar, and GameNative and generated custom field values for seeded handheld and PC reports.
- Tests were expanded for review-risk services, auto-rejection, review modals, confirmation dialogs, human verification, custom field validation, service-worker registration, SEO invalidation, repository queries, and app-error serialization.
- E2E setup now uses deterministic local storage prefixes, external-service mocks, duplicate-report spam prevention, and more stable auth/test path handling.
- Git hooks, docs, and contribution guidance were aligned with pnpm, and the PR template links were corrected.

---

# 🚀 EmuReady Release Notes – 13 May 2026 (v0.13.0) Changes since v0.10.0

Apologies for not sharing proper release notes for some time. A lot has changes and we will do an attempt at listing the biggest changes.

There is A LOT but this summarizes user-facing, moderation, and contributor-facing changes added after v0.10.0 for the 0.13.x release line. Routine version bumps, small copy edits, and internal cleanup are omitted unless they affect day-to-day use or maintenance.

## Users

- Profile pages now include separate areas for bookmarks, followed games, followers, following, friends, blocked users, privacy settings, hardware preferences, PC presets, and notification preferences.
- Public profiles can show approved reports, vote activity, success-rate summaries, bookmarks, and followed games when the user has made those sections visible.
- Added a feed for recent compatibility activity, with separate community and following views.
- Bookmarks and game follows now work across handheld and PC reports, and followed games can trigger notifications when new reports are approved.
- The downloads page supports EmuReady app access through Play purchases, Patreon, or manual entitlements.
- The home page now includes platform stats, top contributors, trending devices, trending emulators, app promotion, and entry points for browsing or submitting reports.
- Game discovery now includes Steam search, batch Steam App ID lookup, normalized title matching, artwork selection changes, age ratings, and separate handheld/PC report sections on game pages.
- Device and emulator pages include additional metadata, including RetroCatalog hardware specs where available.
- Compatibility report browsing now includes updated labels, active filter summaries, clear-all controls, page-size controls, loading and empty states, mobile filter changes, and a new `/v2/listings` view.
- Report detail pages include clickable system/device/emulator badges, pinned comments, updated edit/report/verify actions, responsive layout changes, and safer markdown rendering.
- Notes, comments, and emulator descriptions now offer translation when non-English text is detected with enough confidence.
- Report forms include emulator-specific config importers and field handling for Eden, Azahar, and GameNative.
- PC reports now share more behavior with handheld reports, including reports, approvals, votes, filters, comments, verification, PC specs display, and FreeBSD/Other OS options.
- Added or expanded emulator support and assets for GameNative, ARMSX2, Kenji-NX, Sumi, Eden, Azahar, and Dolphin MMJR.
- Updated mobile search, notifications, footer links, support buttons, app screenshots, and responsive layouts across the site.

## Moderators and admins

- Added admin areas for API access, audit logs, Android app entitlements, releases, vote investigation, title ID tools, and database/cache monitoring.
- API access management supports user and system keys, quotas, expiration, revocation, secret display, and a developer-facing access page.
- Release and entitlement tooling manages Android app access through Play, Patreon, and manual grants, with download tracking and eligible-user notifications.
- User management includes active ban state, follower/following counts, author risk signals, report history, and common ban reasons.
- Approval and report queues include PC report parity, bulk approval confirmations, author risk warnings, direct user links, image previews, and custom field review sections.
- Vote moderation can inspect suspicious voting patterns and nullify or restore votes across handheld reports, PC reports, and comments while keeping trust adjustments consistent.
- Spam detection and author risk profiling were added to help identify risky submissions and repeat abuse.
- Custom field management supports categories, drag-and-drop ordering, JSON export, default value indicators, template application, and expanded seeded field sets for supported emulators.
- Title ID tools support Switch and 3DS lookup workflows, including provider statistics and best-match display.
- Audit logging and permission logs cover more moderation, role, permission, and system changes.
- Admin tables and workflows include shared layouts, updated column defaults, direct user links, image indicators, quick edit buttons, open-in-tabs actions, and empty states.

## Developers and contributors

- Switched the project from npm to pnpm 11, including CI, Docker, docs, lockfile handling, and workspace configuration changes.
- PR checks now run lint/type-check, unit tests, production build, and E2E tests as separate GitHub Actions jobs.
- Updated Next, Clerk, tRPC, React Query, Axios, DOMPurify, markdown-it, PostCSS, and related Next packages for the security-floor upgrade, without crossing into Next 16 or Clerk 7.
- Updated Sentry to the v10 Next.js setup and aligned the configuration with Next 15.5/Turbopack build behavior.
- Prisma now uses TypedSQL for selected contributor, author-risk, and trending-device queries, with generated SQL files included for deployment.
- The data model gained API keys, usage windows, audit logs, custom field categories, Android entitlements/releases/downloads, external accounts, social relationships, bookmarks, game follows, vote nullification, and extracted user settings.
- The server layer added or expanded repositories and services for API keys, audit logs, social features, bookmarks, game follows, entitlements, releases, vote investigation, vote nullification, author risk, spam detection, report stats, Patreon, Google Play orders, RetroCatalog, and notification enrichment.
- The mobile/catalog API expanded with compatibility scoring, cached device data, driver-version lookup, release metadata, API reference pages, and refreshed OpenAPI output.
- E2E and unit tests now cover seeded fixtures, external-service mocks, deterministic users, auth setup, report ownership, vote moderation, notification enrichment, Playwright/Vitest runtime settings, and CI database setup.
- Markdown sanitization now uses a DOMPurify/jsdom server path with tests for unsafe HTML, links, images, data URIs, and parser edge cases.
- CORS, origin validation, CSP, service-worker caching, image handling, and deployment tracing were updated as part of the security and production-readiness work.
- README, development setup, Docker docs, E2E docs, and GitHub issue templates were shortened to reduce stale project documentation.

---

# 🚀 EmuReady Release Notes - 25 August 2025 (v0.10.0)

## 🎮 Enhanced Game Discovery

**🔍 IGDB Integration for Game Search (BETA)**

- **Comprehensive Game Database**: Search millions of games through IGDB's extensive catalog
- **Smart Search**: Intelligent game matching with fuzzy search and relevance scoring
- **Rich Game Data**: Access detailed game information including descriptions, genres, and metadata
- **High-Quality Cover Art**: Beautiful game artwork from IGDB's curated image database
- **Seamless Integration**: Works alongside existing TheGamesDB and RAWG sources

## 📊 Admin Activity Dashboard

**🎯 Real-Time Platform Insights**

- **Live Activity Monitoring**: Track platform activity as it happens
- **Role-Based Access**: MODERATOR+ can view comprehensive activity metrics
- **Platform Statistics**: Monitor handheld and PC listing submissions in real-time
- **User Engagement Metrics**: Track comments, votes, and user interactions
- **Critical Actions Panel**: Prioritized view of items needing immediate attention
- **Time Range Controls**: Analyze activity patterns over different periods

**📈 Enhanced Analytics**

- **Moderation Queue**: See pending approvals and reports at a glance
- **Activity Trends**: Visual indicators showing platform growth
- **Quick Navigation**: Jump directly to areas needing attention
- **Mobile-Optimized**: Full dashboard functionality on all devices

## ⚡ Performance Improvements

**🚀 Smarter Listing Sorting**

- **Wilson Score Algorithm**: More accurate success rate calculations for listings
- **Database-Level Optimization**: Pre-calculated vote counts for 10x faster sorting
- **Improved Relevance**: Better ranking algorithm considers both votes and confidence
- **Instant Results**: No more loading delays when sorting by success rate

**📦 Service Worker Enhancements**

- **Smart Cache Management**: Intelligent cache duration based on content type
- **Auto-Cleanup**: Old service workers automatically unregistered
- **Faster Page Loads**: Improved caching strategies for static assets
- **Offline Support**: Better handling of offline scenarios

## 🐛 Critical Bug Fixes

**📝 Markdown Rendering Fix**

- **Fixed Bold Text**: **Bold text** now renders correctly instead of showing asterisks
- **Working Lists**: Numbered and bulleted lists display properly
- **Multiline Support**: Headers, blockquotes, and lists work across multiple lines
- **Universal Fix**: Applied to both listing notes and comment sections

**🔧 Platform Stability**

- **Migration Safety**: CI/CD migrations now handle edge cases gracefully
- **Driver Version Compatibility**: Fixed Eden emulator driver version parsing
- **Admin Navigation**: Corrected broken links in admin panel
- **API Documentation**: Mobile API docs now generate correctly

## 🏗️ Developer Experience

**📚 Repository Pattern Implementation**

- **13 New Repository Classes**: Cleaner data access layer with dedicated repositories
- **Service Layer Enhancement**: Better separation of business logic from data access
- **Type Safety**: Full TypeScript support in repository methods
- **Performance Utilities**: Reusable pagination and query optimization helpers
- **Consistent Patterns**: Standardized data fetching across the platform

**🧪 Comprehensive Testing**

- **91 Test Files Updated**: Massive expansion of test coverage
- **New Test Suites**: PC listings, trust system, user moderation, router coverage
- **E2E Authentication**: Improved test authentication with storage states
- **Performance Tests**: Automated Core Web Vitals monitoring

## 🎨 User Experience Refinements

**📱 Mobile Improvements**

- **Responsive Admin Dashboard**: Full admin functionality on mobile devices
- **Touch-Optimized Controls**: Better interaction patterns for touch screens
- **Improved Navigation**: Cleaner mobile menu with better organization

**🔄 Data Consistency**

- **Pagination Constants**: Standardized page sizes across the platform
- **Handheld vs PC**: Consistent terminology (mobile → handheld)
- **URL State Management**: Better handling of filters and search parameters

## 🔒 Security & Reliability

**🛡️ Enhanced Security**

- **Conditional Migrations**: Safer database migrations that handle all scenarios
- **Permission Checks**: Stricter role-based access control
- **Username Validation**: Better handling of username normalization

**📊 Error Monitoring**

- **Sentry Optimization**: Production-only error tracking for better performance
- **Structured Logging**: Improved debugging with detailed error context
- **Performance Tracing**: Monitor slow queries and API endpoints

## 🌐 API & Integration

**📡 Mobile API Improvements**

- **Better Token Verification**: Enhanced mobile authentication
- **Request Logging**: Detailed logging for debugging mobile issues
- **Schema Updates**: Cleaner API documentation generation
- **CORS Enhancements**: Better cross-origin request handling

**🔗 External Services**

- **IGDB Integration**: Full support for IGDB game database
- **CSP Updates**: Content Security Policy allows IGDB image sources
- **Eden Configuration**: Improved handling of emulator configurations

---

## 🔄 Migration Notes

**For Users:**

- The new admin dashboard provides real-time insights (MODERATOR+ only)
- IGDB search makes finding games much easier and faster
- Markdown formatting in comments and notes now works correctly
- Listing sorting by success rate is significantly faster

**For Developers:**

- Repository pattern provides cleaner data access - use repositories instead of direct Prisma calls
- Run `pnpm check` after all changes - zero warnings/errors tolerance
- Use `PAGINATION.DEFAULT_LIMIT` constant instead of magic number 20
- New test suites require proper authentication setup

**For Administrators:**

- New activity dashboard at `/admin` shows real-time platform metrics
- Enhanced moderation tools with better queue management
- Critical actions panel highlights urgent items
- All dashboards now mobile-responsive

---

## 📊 By The Numbers

- **622 files changed** with 30,672 insertions and 23,487 deletions
- **91 test files** updated or added
- **13 repository classes** implemented
- **10x performance improvement** in success rate sorting
- **3 external game databases** now integrated (IGDB, TheGamesDB, RAWG)

---

_This release focuses on platform intelligence and performance, with the new admin dashboard providing unprecedented visibility into platform activity. Combined with IGDB integration, performance optimizations, and extensive testing improvements, v0.10.0 sets the foundation for scalable growth._

**Need help or found an issue?** Report it in our support channels or GitHub repository.

🎮 **Happy Gaming!** - The EmuReady Team

---

# 🚀 EmuReady Release Notes - 8 August 2025 (v0.9.0)

## 📱 Android App Launch Support

**🎉 Complete API Support for EmuReady Mobile App**

- **Full Mobile API**: Comprehensive API endpoints powering the new Android application
- **Real-time Notifications**: Live updates and push notifications for mobile users
- **Optimized Performance**: Mobile-specific API optimizations for faster response times
- **Cross-Platform Sync**: Seamless synchronization between web and mobile platforms
- **Device Preferences**: Mobile app remembers your preferred testing devices

## 🎮 Enhanced Emulator Configuration

**⚙️ Advanced Configuration Export System**

- **Eden Emulator Support**: Export configurations in Eden's native format
- **GameNative Compatibility**: Full support for GameNative emulator settings
- **Universal Config Format**: Standardized configuration sharing across emulators
- **One-Click Export**: Download emulator settings directly from listing pages
- **Driver Version Tracking**: SELECT field type for driver versions with backward compatibility

**🔧 Configuration Management**

- **Auto-Detection**: Automatically identifies emulator type from listings
- **Custom Field Support**: Dynamic field handling for emulator-specific settings
- **Version Compatibility**: Maintains backward compatibility with existing listings

## 🛡️ Enterprise-Grade Error Monitoring

**📊 Sentry Integration**

- **Real-Time Error Tracking**: Comprehensive error monitoring across the platform
- **Performance Monitoring**: Track slow queries and optimize bottlenecks
- **User Session Replay**: Debug issues with complete user context
- **Smart Error Grouping**: Automatic categorization of similar issues
- **Proactive Alerts**: Instant notifications for critical errors

## 🧪 Professional Testing Infrastructure

**✅ Comprehensive Test Suite**

- **100+ New E2E Tests**: Full coverage of critical user journeys
- **Page Object Model**: Maintainable test architecture with reusable components
- **Performance Testing**: Automated monitoring of Core Web Vitals
- **CI/CD Integration**: Automated testing on every deployment
- **Cross-Browser Testing**: Validation across Chrome, Firefox, and Safari
- **Authentication Testing**: Robust testing of sign-up and sign-in flows

**🎯 Test Coverage Areas**

- User authentication and registration flows
- Listing creation and management
- Search and filtering functionality
- Voting and commenting systems
- Admin approval workflows
- Mobile responsiveness

## 🔒 Security & CORS Enhancements

**🌐 Advanced CORS Configuration**

- **Partner Site Support**: Eden (eden-emu.dev) can now integrate EmuReady listings
- **Granular Origin Control**: Fine-tuned CORS policies for different environments
- **Mobile App Security**: Secure API access for iOS and Android applications
- **Connection Limiting**: DDoS protection with per-IP connection limits
- **API Key Authentication**: Server-to-server authentication for trusted partners

## 🎨 User Experience Improvements

**📊 Account Management**

- **Data Export**: Download all your data in JSON format
- **Account Dashboard**: New centralized account management page
- **Privacy Controls**: Enhanced control over your personal information
- **Activity History**: View your complete platform activity

**⚡ Performance Optimizations**

- **Faster Page Loads**: Optimized bundle splitting and lazy loading
- **Improved Caching**: Smarter service worker caching strategies
- **Database Query Optimization**: Reduced query complexity for faster responses
- **Image Optimization**: Better handling of game cover images

## 🛠️ Developer Experience

**📚 Enhanced Documentation**

- **CORS Configuration Guide**: Complete guide for API integration
- **Sentry Best Practices**: Documentation for error tracking implementation
- **Testing Guidelines**: Comprehensive testing documentation

**🔧 Utility Functions**

- **Pagination Helpers**: Reusable pagination utilities with TypeScript support
- **Array Utilities**: Flexible array conversion functions
- **Error Handling**: Centralized error management with proper logging
- **Type Safety**: Enhanced TypeScript coverage throughout the codebase

## 🐛 Bug Fixes & Stability

**🔧 Critical Fixes**

- **Edit Permissions**: Fixed PC listing edit authorization checks
- **CORS Headers**: Resolved issues with cross-origin requests
- **Service Worker**: Fixed fetch handling for better offline support
- **Type Errors**: Resolved TypeScript issues in pagination utilities
- **Connection Limits**: Implemented proper SSE connection management

**⚡ Performance Fixes**

- **Layout Shift**: Reduced cumulative layout shift for better UX
- **Query Optimization**: Fixed N+1 query issues in listing fetches
- **Memory Leaks**: Resolved memory issues in real-time connections
- **Bundle Size**: Reduced JavaScript bundle size by 15%

## 🔄 Backend Improvements

**🏗️ Infrastructure Updates**

- **Rate Limiting**: Enhanced in-memory rate limiting with Redis preparation
- **Connection Pooling**: Optimized database connection management
- **Error Recovery**: Improved resilience with automatic retry mechanisms
- **Logging Enhancement**: Structured logging with Sentry integration

**📦 Dependency Updates**

- **Security Updates**: Latest versions of all critical dependencies
- **Tailwind CSS v4**: Preparing for next-generation CSS framework
- **React Query**: Optimized caching strategies
- **TypeScript 5.5**: Latest TypeScript features and improvements

---

## 🔄 Migration Notes

**For Users:**

- The Android app is now fully supported with complete API access
- Your account data can be exported at any time from the Account page
- Eden users can now display EmuReady listings on their website
- All existing functionality preserved with enhanced performance

**For Developers:**

- Sentry integration provides comprehensive error tracking
- New test suite ensures code quality and reliability
- CORS configuration allows secure third-party integrations
- Enhanced TypeScript support improves development experience

**For Partners:**

- API access available for approved partners
- CORS support for embedding EmuReady data
- Comprehensive API documentation available
- Contact us for API key access

---

_This release marks a major milestone with full mobile app support, enterprise-grade error monitoring, and comprehensive testing infrastructure. The platform is now ready for scale with improved security, performance, and developer experience._

**Download the Android app:** Coming soon to Google Play Store and APK download link on the website.

**Need help or found an issue?** Report it in our support channels or GitHub repository.

🎮 **Happy Gaming!** - The EmuReady Team

---

# 🚀 EmuReady Release Notes - 9 July 2025 (v0.8.0)

## 🎮 PC Update

**💻 Complete PC Compatibility Platform**

- **PC Listings System**: Full compatibility reports for PC games with detailed hardware specifications
- **Dynamic Hardware Database**: Comprehensive CPU and GPU database with thousands of processors and graphics cards
- **Custom Performance Fields**: Emulator-specific settings tracking (frame rate, resolution, driver versions)
- **Integrated Graphics Support**: Full support for systems without discrete GPUs
- **Advanced Filtering**: Filter by CPU, GPU, memory, emulator, and performance metrics

**🔧 Enhanced Admin Tools**

- **PC Listing Approvals**: Dedicated admin interface for reviewing PC compatibility reports
- **Hardware Management**: Complete CRUD operations for CPUs, GPUs, and system configurations
- **Bulk Operations**: Process multiple PC listings efficiently
- **Performance Analytics**: Track compatibility trends across different hardware configurations

## 🎯 New Emulator Support

**5 New Emulators Added**

- **Skyline**: Nintendo Switch emulator for Android
- **UTM**: Virtual machines for iOS and macOS
- **XBSX2**: Enhanced PlayStation 2 emulator
- **3 Xbox Console SoCs**: Support for Xbox One, Xbox One S, and Xbox One X hardware

## 🛠️ Major Platform Enhancements

**🔒 Role-Based Permission System**

- **Dynamic Permissions**: Granular permission control for all user actions
- **Enhanced Role Hierarchy**: USER → AUTHOR → DEVELOPER → MODERATOR → ADMIN → SUPER_ADMIN
- **Permission Auditing**: Complete logging of all permission changes and role assignments
- **Developer Tools**: Special privileges for verified emulator developers

**📊 User Reports & Moderation**

- **Comprehensive Reporting**: Users can report inappropriate content with categorized reasons
- **Shadow Banning**: Advanced moderation system that hides content without user notification
- **Admin Moderation Dashboard**: Full report management with status tracking and bulk actions
- **User Ban Management**: Time-based bans with automatic expiration

**🔔 Enhanced Notification System**

- **Smart Filtering**: Banned users don't receive notifications for hidden content
- **Duplicate Prevention**: Intelligent notification deduplication
- **Better UI**: Improved notification center with proper navigation

## 🌟 User Experience Improvements

**⚡ Smart Device Memory**

- **Last Used Device**: Automatically remembers your preferred device for faster listing creation
- **Quick Selection**: One-click device selection based on your history
- **Persistent Preferences**: Device and SoC preferences saved across sessions

**🎨 Mobile-First Design**

- **Responsive PC Listings**: Beautiful compatibility reports on all screen sizes
- **Mobile Optimization**: Improved touch interfaces and navigation
- **Progressive Loading**: Smooth loading states and skeleton animations

**🔍 Advanced Search & Filtering**

- **URL State Management**: Search and filter parameters persist in URLs
- **"My Listings" Filter**: Quickly view only your own compatibility reports
- **Multi-Platform Search**: Search across both mobile and PC compatibility databases

## 📱 Mobile API Expansion

**🔧 Extended Mobile API**

- **PC Listings Endpoints**: Complete API coverage for PC compatibility data
- **Hardware APIs**: Access to CPU, GPU, and SoC databases
- **Enhanced Authentication**: Improved mobile session handling
- **Performance Optimizations**: Faster API responses with better caching

## 🐛 Bug Fixes & Performance

**⚡ Performance Optimizations**

- **Efficient Database Queries**: Optimized queries for PC listings and hardware data
- **Reduced Bundle Size**: Cleaner imports and better code splitting
- **Improved Caching**: Better React Query integration across all components

**🔧 Critical Fixes**

- **Rate Limiting**: Proper API protection with dynamic rate limiting
- **Security Enhancements**: Email address protection and origin validation
- **Error Handling**: More robust error boundaries and user feedback
- **Form Validation**: Better input validation and error messages

## 🎯 Developer Experience

**🏗️ Enhanced Development Tools**

- **Automated Testing**: Better test coverage for new PC listings functionality
- **Type Safety**: Enhanced TypeScript coverage across the platform
- **Documentation**: Updated API documentation with new endpoints

---

## 🔄 Migration Notes

**For Users:**

- New PC compatibility platform is fully integrated with existing mobile listings
- All existing functionality preserved with enhanced performance
- Device preferences will be automatically remembered for future listings

**For Developers:**

- New permission system provides granular control over platform features
- Enhanced mobile API includes PC compatibility endpoints
- Shadow banning system provides better moderation capabilities

---

_This release represents EmuReady's evolution into a comprehensive compatibility platform supporting both mobile and PC gaming. The robust permission system, advanced moderation tools, and extensive hardware database make this our most feature-complete release yet._

**Need help or found an issue?** Report it in our support channels or GitHub repository.

🎮 **Happy Gaming!** - The EmuReady Team

---

# 🚀 EmuReady Release Notes - 22 June 2025 (v0.7.0)

## 🌟 What's New

**🎮 More Gaming Options**

- **50+ New Devices Added**: Find your exact device model for better compatibility matching
- **Xbox 360 Emulation**: New Xenia emulator support for testing Xbox 360 games

**🖼️ No More Broken Images**

- **Fixed Image Loading**: Game images now load reliably from all sources (including RAWG)
- **Faster Performance**: Images load quicker with better caching

**📱 Fixes**

- **Mobile design**: All the pages are now accessible on mobile devices
- **Reduced Request sizes**: Faster page loads and less data usage.

**📱 Mobile App Coming Soon**

- **New API Platform**: Backend foundation for upcoming mobile app
- **Better Performance**: Faster page loads and smoother interactions throughout the site

**Early teaser of the new mobile-first listings page**

- Early in development, but feel free to take a look at https://emuready.com/v2/listings and provide your feedback.
- This is a **Proof of Concept** and not all buttons/filters work, the focus was mainly on a better UI/UX on smaller screens.

## 📱 Mobile API Platform

**✨ Complete Mobile API Documentation System**

- **Auto-Generated Documentation**: Interactive Swagger UI at `/docs/mobile-api` with live API testing
- **26 API Endpoints**: Comprehensive mobile API covering listings, games, devices, emulators, and user management
- **OpenAPI 3.0 Specification**: Full schema definitions with proper authentication handling
- **Real-Time Updates**: Documentation automatically regenerates when API changes are made
- **Public & Protected Routes**: Clear distinction between endpoints requiring authentication

**🔧 Developer Tools**

- **CLI Documentation Generator**: `pnpm docs:generate` creates up-to-date API docs
- **Watch Mode**: `pnpm docs:watch` automatically regenerates docs when router files change
- **Static File Generation**: OpenAPI spec available at `/api/docs/api/openapi.json`

## 🐳 Docker Development Environment

**🚀 One-Command Setup**

- **Complete Docker Support**: Full development environment with `./scripts/docker-dev.sh`
- **Database Integration**: PostgreSQL with automatic migrations and seeding
- **Prisma Studio**: Built-in database admin interface at `localhost:5555`
- **Hot Reload**: Live development with file watching and automatic restarts
- **Webhook Testing**: Cloudflare tunnel integration for Clerk webhook development

**⚙️ Developer Experience**

- **Test Users**: Pre-seeded accounts for all user roles (admin, author, user)
- **Persistent Data**: Database changes survive container restarts
- **Environment Management**: Automatic `.env.docker` configuration
- **Command Integration**: Run any package script inside containers with ease

## 🖼️ Enhanced Image Handling

**🔍 Smart Image Proxy**

- **CORS Protection**: Server-side image fetching to bypass browser restrictions
- **MIME Type Detection**: Intelligent content-type detection for various image formats
- **Robust Validation**: Dual validation using both headers and file extensions
- **CDN Optimization**: Proper caching headers for improved performance
- **Error Resilience**: Graceful handling of problematic image servers (like RAWG.io)

## 📊 Analytics & Tracking Improvements

**📈 Enhanced User Analytics**

- **Filter Action Tracking**: Monitor how users interact with search and filter options
- **URL State Management**: Better query parameter handling with push state support
- **User Journey Insights**: Track content discovery patterns and filter effectiveness
- **Performance Monitoring**: Improved tracking of user engagement with platform features

**Important note regarding Analytics:**

All tracking is opt-in and will only be used better understand user behaviour to improve the platform.

- EmuReady does not track when you don't consent.
- EmuReady will never sell data
- EmuReady will only track what it needs to improve the experience.

## 🛠️ Admin Panel Enhancements

**🎨 Improved Admin Interface**

- **Standardized Admin Layout**: Consistent header and navigation across all admin pages
- **Better Button Components**: Reusable table action buttons with improved styling
- **Image Management**: Enhanced image preview and indicator components
- **Navigation Icons**: Clear visual hierarchy in admin navigation

## 🐛 Bug Fixes & Performance

**🔧 Image Loading Fixes**

- **RAWG Image Support**: Fixed issues with RAWG.io images returning incorrect MIME types
- **Content Type Detection**: Robust image validation that works across different CDNs
- **Proxy Reliability**: Better error handling for external image sources

**⚡ Performance Optimizations**

- **URL Parameter Handling**: Streamlined query management without page reloads
- **Component Optimization**: Better state management in listings and filter components
- **API Efficiency**: Optimized mobile API endpoints with proper pagination and filtering

## 🔧 Technical Improvements

**🏗️ Development Infrastructure**

- **Docker-First Development**: Complete containerized development workflow
- **API Documentation Pipeline**: Automated documentation generation and deployment
- **Enhanced TypeScript**: Better type safety across API and component layers
- **Improved Error Handling**: More robust error boundaries and user feedback

**📦 Dependency Management**

- **Cleaner Dependencies**: Removed unused packages and optimized imports
- **Security Updates**: Latest versions of core dependencies
- **Build Optimization**: Faster builds with improved Docker layer caching

---

## 🔄 Migration Notes

**For Contributors:**

- Docker development environment is now the recommended setup method
- Mobile API documentation is automatically generated - no manual updates needed
- Use `./scripts/docker-dev.sh` for fastest onboarding experience

**For Users:**

- All existing functionality preserved (+ more) with enhanced performance
- New mobile API provides programmatic access to platform features
- Image loading is now more reliable across different sources

---

_This release is the start of establising EmuReady as a true platform with comprehensive API access and streamlined development workflows. The Docker integration makes contributing easier._

_API is currenlty only used for the mobile app that is in the making but can potentially be opened up when requested. Reach out on Discord if you would like to know more._

**Need help or found an issue?** Report it in our support channels or GitHub repository.

🎮 **Happy Gaming!** - The EmuReady Team

---

# 🚀 EmuReady Release Notes - 17 June 2025 (v0.6.0)

## 🔐 Authentication & Security Enhancements

**🆕 Discord Authentication Support**

- Added Discord as a sign-up and sign-in option through Clerk
- Users can now authenticate using their Discord accounts
- Seamless integration with existing authentication flow

**🔒 Privacy-First Username System**

- **Bidirectional Username Sync**: Usernames now stay perfectly synchronized between Clerk and database
- **Privacy Protection**: Never uses first/last names for usernames - only uses Discord/Clerk usernames
- **Conflict Resolution**: Intelligent handling of username conflicts with clear error messages
- **Real-time Sync**: Profile page username changes automatically sync back to Clerk
- **Graceful Fallbacks**: System continues working even if sync temporarily fails

## 🎯 Listing Management Revolution

**✨ Auto-Approval System**

- **Author+ Auto-Approval**: Users with AUTHOR role or higher get listings automatically approved
- **Smart Processing**: Auto-approved listings are immediately visible to the community
- **Audit Trail**: System tracks who approved what for transparency
- **Time-Sensitive Editing**: Authors can edit their listings within 60 minutes of approval

**📝 Enhanced Listing Creation**

- **Improved Form UX**: Enter key no longer accidentally submits forms (except in text areas)
- **Better Text Display**: Notes now properly display line breaks instead of showing as single lines
- **Enhanced Validation**: Better form validation with clear error messages

**⏰ Time-Based Edit System**

- **60-Minute Edit Window**: Authors can fix typos and make corrections after approval
- **Real-Time Countdown**: Live timer showing remaining edit time
- **Intuitive UI**: Pencil icon with descriptive tooltips for edit actions
- **Seamless Transitions**: Clear messaging when edit time expires with option to create new listing

**🔍 Advanced Filtering**

- **"My Listings" Toggle**: Users can quickly filter to see only their own listings
- **Persistent Filters**: URL parameters maintain filter state across page refreshes
- **Clean Navigation**: Filters integrate seamlessly with existing search functionality

## 🛠️ Admin Panel Improvements

**🔍 Enhanced Search Capabilities**

- **Fuzzy Search Fix**: Device admin search now shows exact matches first instead of being too lenient
- **Prioritized Results**: Exact name matches appear before partial matches
- **Better Relevance**: Search results are more accurate and useful

**📊 Brand Management**

- **Brand Filtering**: Added brand dropdown filter to devices admin page
- **Consistent UI**: Brand filters follow the same patterns as other admin pages
- **Clear All Filters**: Easy way to reset all search and filter criteria

**🔄 Bulk Operations**

- **Bulk Approval/Rejection**: Process multiple listings at once
- **Bulk Game Processing**: Handle multiple game submissions efficiently
- **Selection Management**: Intuitive checkbox selection with "select all" functionality

## 🎮 Emulator & Game Management

**🎯 Enhanced Game Search**

- **Mobile-Optimized Search**: Small search button now hidden on mobile devices for cleaner interface
- **Responsive Design**: Better search experience across all device sizes
- **Improved Visual Hierarchy**: Cleaner layout with better button placement

**⚙️ System Improvements**

- **Better Game Processing**: Streamlined approval workflow for submitted games
- **Enhanced Performance**: Faster loading times for admin operations
- **Improved Error Handling**: More informative error messages throughout the system

## 🔔 Notification System Enhancements

**📱 Improved Notification Center**

- **"View All Notifications" Link**: Fixed missing footer link in notification popup
- **Better Visibility**: Footer now always visible even with many notifications
- **Conditional Display**: Footer only shows when there are notifications to view
- **Enhanced Styling**: Improved visual design with proper background colors

## 🐛 Critical Bug Fixes

**🔧 Form & UI Fixes**

- **Enter Key Handling**: Fixed accidental form submissions when pressing Enter
- **Line Break Display**: Notes and descriptions now properly show formatting
- **Mobile Search**: Cleaned up duplicate search buttons on mobile devices
- **Notification Footer**: Fixed missing "View all notifications" button

**⚡ Performance & Stability**

- **Username Conflicts**: Robust handling of duplicate username scenarios
- **Sync Reliability**: Improved error handling for authentication sync issues
- **Database Consistency**: Better data integrity across user operations
- **Memory Management**: Optimized component rendering and state management

## 🎨 UI/UX Improvements

**📱 Mobile Experience**

- **Responsive Search**: Better search interface on mobile devices
- **Touch-Friendly Buttons**: Improved button sizing and placement for mobile users
- **Cleaner Layouts**: Reduced visual clutter on smaller screens

**🎯 User Experience**

- **Real-Time Feedback**: Live countdowns and status updates
- **Clear Messaging**: Better error messages and user guidance
- **Intuitive Actions**: More discoverable functionality with better tooltips
- **Consistent Design**: Unified styling across all admin and user interfaces

## 🔧 Technical Improvements

**🏗️ Architecture Enhancements**

- **Type Safety**: Improved TypeScript implementation throughout the codebase
- **Error Handling**: More robust error boundaries and fallback mechanisms
- **Code Quality**: Removed unnecessary stuff and improved code clarity
- **Import Optimization**: Better import organization and type imports

**⚡ Performance Optimizations**

- **Efficient Queries**: Optimized database operations for better performance
- **Reduced Bundle Size**: Cleaner imports and dead code elimination
- **Faster Loading**: Improved component lazy loading and code splitting

**🔒 Security Improvements**

- **Privacy Protection**: Enhanced user data protection in webhook handling
- **Conflict Prevention**: Better validation to prevent data inconsistencies
- **Audit Logging**: Improved tracking of user actions and system changes

---

## 🔄 Migration Notes

**For Existing Users:**

- Username synchronization will happen automatically on next login
- Existing listings remain unchanged with new edit capabilities added
- All notification preferences are preserved with enhanced functionality

**For Administrators:**

- New bulk operation capabilities are immediately available
- Enhanced search and filtering requires no configuration
- Auto-approval settings can be configured per user role

---

_This release represents a major step forward in user experience, security, and administrative efficiency. Thank you to our community for the continued feedback that drives these improvements!_

**Need help or found an issue?** Report it in our support channels or GitHub repository.

🎮 **Happy Gaming!** - The EmuReady Team

---

# 🚀 EmuReady Release Notes - 16 June 2025 (v0.5.0)

## 🎮 New Emulator Support

**🔥 Azahar Emulator Added**
**🔥 Lime3DS Emulator Added**
**🔥 ExaGear Emulator Added**
**🔥 Horizon Emulator Added**
**🔥 Mobox Emulator Added**

- Complete emulator profile with performance tracking and compatibility ratings
- Available for creating new listings and performance reports

## 🔒 Trust System Launch

**✨ Brand New User Trust System**

- **Trust Levels**: Users earn trust through quality contributions and community engagement
- **Trust Badges**: Visual indicators showing user reliability and expertise
- **Quality Control**: Higher trust users have enhanced privileges and recognition
- **Admin Tools**: Comprehensive trust management and monitoring for administrators
- **Transparent Metrics**: Clear progression path for users to build their reputation

## 🛠️ Major Improvements & Fixes

### 🔍 Enhanced Search Experience

- **Improved SoC Search**: Much more accurate and relevant search results in admin panels
  - Prioritizes exact matches over fuzzy results
  - Requires 3+ characters for broad searching
  - Eliminates irrelevant results from overly broad matching
- **URL Persistence**: Search parameters now persist in URLs
  - Refresh the page and keep your search results
  - Share search URLs with others
  - Clean URL management without page reloads

### 📊 Admin Dashboard Enhancements

- **Stats Overview**: All admin pages now display key metrics at a glance
  - **Devices**: Total count, devices with/without listings
  - **SoCs**: Total count, SoCs with/without associated devices
  - **Brands**: Total count, brands with/without devices
  - **Systems**: Total count, systems with/without games
- **Consistent Design**: Unified stats display matching the approvals dashboard
- **Real-time Updates**: Stats automatically refresh with data changes

### 🐛 Critical Bug Fixes

- **Fixed Pagination Limits**: Resolved issue where some admin filters were capped at 100 items
- **Improved State Management**: Game addition now immediately updates UI without requiring page refresh
- **Enhanced Autocomplete**: SoC dropdown in device creation now shows all available options
- **Z-index Fixes**: Autocomplete dropdowns now properly display over modal dialogs
- **Filters**: List all devices and SoCs in the filters

### 🎨 UI/UX Improvements

- **Responsive Stats**: Beautiful stat cards with color-coded metrics
- **Loading States**: Smooth skeleton animations while data loads
- **Better Visual Hierarchy**: Consistent typography and spacing across admin pages
- **Enhanced Accessibility**: Improved keyboard navigation and screen reader support

## 🔧 Technical Improvements

- **Optimized Database Queries**: More efficient data fetching for better performance
- **Improved TypeScript**: Better type safety and developer experience
- **Cleaner Code Architecture**: Simplified URL parameter handling and state management
- **Enhanced Error Handling**: More informative error messages and graceful failures

---

_These updates represent our continued commitment to making EmuReady the best platform for retro gaming enthusiasts. Thank you to our community for the feedback and suggestions that made these improvements possible!_

**Need help or found an issue?** Report it in our support channels or GitHub repository.

🎮 **Happy Gaming!** - The EmuReady Team
