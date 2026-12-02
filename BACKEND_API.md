# Lost In backend contract

Local backend implementation, 23 November 2026. Firebase callable Functions v2, region `asia-southeast1`, deployment runtime Node 22. Firebase Authentication is mandatory. Production callable exports enforce App Check. The Functions emulator disables attestation checking explicitly; local tests do not prove production attestation.

No live project, billing, deployment, Places request, real push delivery or phone AI execution is implied by this contract.

## Portable HTTP host (30 November 2026)

The free hosting path exposes the same 36 callable names at `POST /<name>` using Firebase's callable protocol. Use `FirebaseFunctions.getInstance(backendOrigin)`; Auth and App Check remain mandatory online. Only local demo emulator fixtures bypass attestation. `GET /healthz` returns a minimal liveness response. See [deployment instructions](ONLINE_DEPLOYMENT.md).

Processed files use `GET /media/<tripId>/<uploadId>` with `Authorization: Bearer <Firebase ID token>` and `X-Firebase-AppCheck: <App Check token>`. Membership, trip status, account deletion and upload readiness are checked before and after fetching bytes. Photo access requires active trip membership; repayment proof access is restricted to its sender and current recorded payer. Responses are private/no-store. There is no direct raw-object, public URL or signed URL endpoint. Supabase server credentials stay on the host.

Ingress permits at most eight active HTTP requests and one upload at a time; excess work returns 429 for retry with the same operation ID. Upload JSON bodies are capped at 12 MB, other callable bodies at 128 kB; the existing decoded-file and per-user quotas also apply. Android uses a 120-second callable timeout to allow a cold start.

Uploads process synchronously. Cleanup, notification retries and queued account deletion run as bounded maintenance while the host is awake; Free hosting sleep can delay them. Resource expiry and revocation still deny reads independently of deletion. Without a configured Places key, attraction operations return `unavailable`. No Cloud Functions trigger, Scheduler or Firebase Storage deployment is required for this host.

## Requests, retries and errors

Use the Firebase Functions SDK. Trip-scoped requests include `tripId` and a unique `operationId` (prefer a UUID; 8–128 safe identifier characters). Retain the **same ID and body** for a network retry. A changed body under the same ID is rejected. Membership and trip closure are checked before cached responses; revoked access remains revoked on retries. A changed version requires a refreshed request and new ID.

Mutation receipts are retained for at most seven days. Read receipts retain request digests, never downloaded chat or coordinate histories. Fresh-read endpoints revalidate their data on every call. Expiring sessions and uploads still require their live underlying resource; an old successful response does not restart a stopped session or extend an upload ticket.

Unknown fields fail closed, including hidden private-document fields. This is schema/provenance enforcement, not automatic PII detection: a person can deliberately paste sensitive text into a group field. Private vault files have no backend endpoint. AI inference remains in Firebase AI Logic on Android, with separate local and cloud paths.

Errors use `unauthenticated`, `permission-denied`, `invalid-argument`, `failed-precondition`, `already-exists`, `not-found`, `aborted`, `resource-exhausted` and `unavailable`. `aborted` means refresh a version. `resource-exhausted` means wait or resolve the configured quota. Responses and operational logs must not expose source files, bank details, message bodies or coordinates in diagnostic strings.

## Core trip and planning operations

| Callable | Additional input | Behaviour |
|---|---|---|
| createTrip | title, timezone, operationId | Atomic owner membership and personal trip index; retry-safe. Does not take tripId. |
| createInvitation | none | Owner-only, opaque hashed single-use code, 24-hour lifetime, one new invitation/minute/trip. |
| redeemInvitation | code, operationId | Atomic membership/index update; no caller-selected role. Does not take tripId. |
| removeMember | memberUid | Owner removes a non-owner; positions/session revoked immediately. |
| leaveTrip | none | Self leaves; an owner must transfer or close first. |
| transferOwnership | memberUid | Transfers to an active member and demotes the former owner atomically. |
| closeTrip | confirm:true | Owner closes access immediately; deletion scheduled after 24 hours. |
| sendMessage | text, allowCloud:boolean | Immutable own-authored text, max 4,000 characters, retry-safe ID, generic notification event. |
| retractMessage | messageId | Author clears text and revokes cloud consent. |
| preparePlanningContext | messageIds[], consent:true | Owner selects 1–30 author-approved messages, max 10,000 characters; returns reviewed text/context ID, ten-minute expiry. |
| savePlanDraft | contextId, entries[], expectedVersion | Rechecks source hashes/consent/expiry and stores a draft without publishing. |
| publishDraft | draftId, expectedVersion | Owner publishes an immutable confirmed version. |
| publishPlan | entries[], expectedVersion | Owner publishes a manually reviewed plan. |
| getTripSnapshot | none | Version/time/entries, active members, coarse readiness and latest 100 messages; intended for explicit local download. |
| setReadiness | status | Own `ready`, `needs-review` or `not-confirmed`, labelled self-reported. No original document or findings. |

Entries contain only `title`, `date` (`YYYY-MM-DD`), `time` (`HH:mm` or empty), `place`, `notes`. A plan has 1–100 entries. Cloud responses are suggestions and pass the same schema. The caller reviews context before invoking Firebase AI Logic; the backend does not call another model provider or automatically publish model output.

New trip/member creation maintains `users/{uid}/trips/{tripId}`. The older preview's four core operations accept missing IDs for compatibility; its current adapter supplies IDs. New clients should always supply them. Removed members cannot use a fresh invitation to restore their old membership.

## Shared photos and repayment files

1. `reserveUpload` with `purpose`, `contentType`, and operation ID.
2. `ingestUpload` with `tripId`, `uploadId`, `bytesBase64`. This endpoint uses the reservation for retry identity and does **not** take operationId.
3. Observe own upload document until `ready` or `rejected`; `processing` can be returned while the storage worker holds its lease.
4. Read the returned processed Storage path using authenticated SDK byte/file access. No permanent download URL is generated.

Photo reservations also require `day`, `activity` (may be empty) and `caption` (may be empty). Repayment reservations require `billId` and accept no album fields. Photo source limit 8 MB; repayment source limit 5 MB. Types: JPEG/PNG/WebP; repayment additionally supports PDF. Maximum 50 reservations per member/day.

Raw bytes are accepted only by the authenticated callable, stored by the Admin SDK in a read-denied incoming namespace and processed on the server. Storage SDK writes are denied, even for a valid reservation. This avoids relying on an uploader to sanitise media or attaching a public download token to a raw file. Client-side compression is still recommended for memory, bandwidth and callable payload size.

Images are decoded with a 24-million-pixel limit, animated/nonmatching inputs are rejected, orientation is applied and a metadata-free JPEG derivative (max 2048 px) is created. Input is deleted after processing. Output metadata has no Firebase download token. File writes and publication handle duplicate storage events, and maintenance resumes expired processing leases. Caller should retry a transport failure with identical bytes; changed bytes require a new reservation.

PDF evidence is parsed, limited to 20 pages and bounded object complexity; encrypted documents and detected active actions/embedded attachments are rejected. It is delivered as an attachment. This is structural inspection, not an antivirus guarantee. All evidence stays sender/payer scoped; it is never fed to cloud AI by these endpoints.

| Callable | Additional input |
|---|---|
| listPhotos | optional day/activity, limit 1–50 (default 24), cursor from nextCursor |
| updatePhoto | photoId, expectedVersion, day, activity, caption; author only |
| deletePhoto | photoId; author or organiser; immediate read-denying tombstone, then file cleanup |
| reactPhoto | photoId, liked:boolean; one reaction per active member, retry-safe count |

Album replies include `photoId`, author, day/activity/caption, path, version, reactionCount and creation time. Query `status == ready` when accessing Firestore directly. Photos and their reactions are group-visible; upload reservations are uploader-visible, or sender/payer for repayment. Closed trips and removed members lose server access. Already downloaded files cannot be remotely recalled.

## Expenses and repayment

`createBill`: title, three-letter currency, serviceMinor, items[]. An item has `id`, `name`, `totalMinor` (whole item's amount) and `quantity`. All money uses integer minor units. Limits: 100 items, quantity 1–1,000, bill total ≤1,000,000,000 minor units.

`updateBill`: billId, expectedVersion and replacement bill fields. Payer-only, open bills only. Editing the receipt resets all claims so changed items cannot inherit old approvals.

`claimBillItems`: billId, expectedVersion, quantities object keyed by item ID. Replaces only the caller's quantities; zero/omitted quantities release a claim. The transaction rejects total overclaims and stale versions.

`finaliseBill`: billId, expectedVersion, payer-only. Every item must be fully claimed. Exact shares and service allocation are calculated with deterministic integer rounding, and the bill becomes immutable.

`submitRepayment`: billId, uploadId, amountMinor. Requires sender-owned ready evidence for that bill, a finalised exact outstanding share and a single active submission. Status is `submitted`.

`confirmRepayment`: billId, repaymentId, accept:boolean. Only the original payer can set `received` or `rejected`. A rejected submission can be replaced using new evidence; uploading never confirms a bank transfer. Proof records and bytes are readable only by sender/payer while they remain active trip members.

## Locations, discovery and notifications

`startLocationSharing`: durationSeconds 60–14,400; returns sessionId/expiresAt and clears an old pin. `updateLocation`: sessionId, latitude, longitude, accuracy, observedAt (epoch ms). Only own live sessions, observations within 60 seconds (max 15 seconds future), accuracy ≤100 m, increasing timestamps and at least five seconds between accepted updates. `stopLocationSharing` deletes the session and pin.

`getGroupLocations` returns only active-member pins observed within the last minute and before expiry, without private session identifiers. Repeated reads cannot replay stopped positions. Direct location reads are per-document and expiry-gated; lists are denied. The client must also stop rendering cached pins at expiry and label last-seen time.

`nearbyAttractions`: tripId, consent:true; **no operationId**. Requires a fresh accurate live sharing position. Queries Google Places within 1 km, max 20 tourist-attraction/museum results with projected fields and attribution. `publishAttractionEvent`: tripId, operationId, placeId, consent:true. Uses a fresh server-side place lookup, checks distance ≤200 m and accuracy ≤50 m, then deduplicates the place for the group in a six-hour window. Event expires in one hour. Device GPS can be spoofed; this is freshness/consistency checking, not physical-presence attestation.

Discovery is limited to one paid lookup per member/30 seconds and 200 per trip/day, checked before external calls. Places requires a server secret `PLACES_API_KEY` and its own API/billing configuration. No model receives these locations. Places content is returned for display, not written into an attraction catalogue; only exempt place IDs enter events. Show Google Maps and returned attributions as required. No exhaustive coverage promise or offline basemap is made.

`registerDevice`: deviceId, token; at most five installations/user. `unregisterDevice`: deviceId. Neither takes tripId/operationId. Event workers recheck active recipients; repayment events target a single recipient. In-app inbox documents and FCM data contain generic kind/trip/event IDs, never message bodies, coordinates, amounts or document text. Delivery retries have leases and an attempt bound. FCM is at-least-once: deduplicate by eventId in Android. Emulator sends remain pending because FCM has no emulator; no success is invented.

## Removal and operations

`requestAccountDeletion`: confirm:true; no tripId/operationId. Requires authentication within the preceding five minutes and ownership handoff/closure first. Immediately revokes indexed memberships and locations; a worker removes personal cloud files, text and device records before deleting Auth identity. A private tombstone blocks old ID tokens. Financial group records may retain pseudonymous accounting history; local device copies need Android cleanup separately.

`maintainTrips` runs every five minutes in deployment: expires records, resumes uploads, deletes tombstoned files/closed trips, retries notifications and continues account deletions. Work is bounded per tick and repeated until complete. Scheduler/Eventarc/IAM wiring remains a deployment check. The tests directly exercise worker bodies; emulator execution does not prove Cloud Scheduler operation.

Deploy the checked-in `firestore.indexes.json` alongside restrictive Rules before clients rely on filtered album or cleanup queries. Index provisioning is asynchronous. CI runs local tests only and never deploys. Operational limits are safeguards, not a hard billing cap; configure budgets/quotas and inspect actual usage after deployment approval.
