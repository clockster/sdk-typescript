# Changelog

## 1.2.0

### Changed in this package

- New: `Clockster.userRequests.create`
- New: `Clockster.userRequests.approve`
- New: `Clockster.userRequests.cancel`
- New: `Clockster.userRequests.reject`
- New: `LeaveRequestInput`
- New: `PostCompanyV3UserRequestsByIdApproveData`
- New: `PostCompanyV3UserRequestsByIdApproveError`
- New: `PostCompanyV3UserRequestsByIdApproveErrors`
- New: `PostCompanyV3UserRequestsByIdApproveResponse`
- New: `PostCompanyV3UserRequestsByIdApproveResponses`
- New: `PostCompanyV3UserRequestsByIdCancelData`
- New: `PostCompanyV3UserRequestsByIdCancelError`
- New: `PostCompanyV3UserRequestsByIdCancelErrors`
- New: `PostCompanyV3UserRequestsByIdCancelResponse`
- New: `PostCompanyV3UserRequestsByIdCancelResponses`
- New: `PostCompanyV3UserRequestsByIdRejectData`
- New: `PostCompanyV3UserRequestsByIdRejectError`
- New: `PostCompanyV3UserRequestsByIdRejectErrors`
- New: `PostCompanyV3UserRequestsByIdRejectResponse`
- New: `PostCompanyV3UserRequestsByIdRejectResponses`
- New: `PostCompanyV3UserRequestsData`
- New: `PostCompanyV3UserRequestsError`
- New: `PostCompanyV3UserRequestsErrors`
- New: `PostCompanyV3UserRequestsResponse`
- New: `PostCompanyV3UserRequestsResponses`
- New: `UserRequest.awaiting_signature`
- New: `WebhooksEvent` value "user_request.created"
- New: `WebhooksEvent` value "user_request.approved"
- New: `WebhooksEvent` value "user_request.rejected"
- New: `WebhooksEvent` value "user_request.cancelled"

### Changed in the API

Reaches you whether or not you update this package.

- `POST /files`: the endpoint scheme security `companyToken: [user-requests:write]` was added to the API
- `GET /user-requests`: added the required property `data/items/awaiting_signature` to the response with the `200` status
- `POST /user-requests`: endpoint added
- `GET /user-requests/{id}`: added the required property `data/awaiting_signature` to the response with the `200` status
- `POST /user-requests/{id}/approve`: endpoint added
- `POST /user-requests/{id}/cancel`: endpoint added
- `POST /user-requests/{id}/reject`: endpoint added
- `POST /webhooks`: added the new `user_request.approved` enum value to the request property `events/items/`
- `POST /webhooks`: added the new `user_request.cancelled` enum value to the request property `events/items/`
- `POST /webhooks`: added the new `user_request.created` enum value to the request property `events/items/`
- `POST /webhooks`: added the new `user_request.rejected` enum value to the request property `events/items/`
- `GET /webhooks/deliveries`: for the `query` request parameter `events`, the maxItems was increased from `31` to `35`
- `GET /webhooks/deliveries`: added the enum value `user_request.approved` to the property `items/` of the `query` request parameter `events`
- `GET /webhooks/deliveries`: added the enum value `user_request.cancelled` to the property `items/` of the `query` request parameter `events`
- `GET /webhooks/deliveries`: added the enum value `user_request.created` to the property `items/` of the `query` request parameter `events`
- `GET /webhooks/deliveries`: added the enum value `user_request.rejected` to the property `items/` of the `query` request parameter `events`
- `PUT /webhooks/{id}`: added the new `user_request.approved` enum value to the request property `events/items/`
- `PUT /webhooks/{id}`: added the new `user_request.cancelled` enum value to the request property `events/items/`
- `PUT /webhooks/{id}`: added the new `user_request.created` enum value to the request property `events/items/`
- `PUT /webhooks/{id}`: added the new `user_request.rejected` enum value to the request property `events/items/`
- The description of `info` now says: **Where there is no such key, send an `Idempotency-Key`.** Seven writes create something with nothing to match a second attempt against — a rota, a leave request, a one-off payroll adjustment, an uploaded file, a webhook endpoint, a rotated secret, a delivery sent again. Creating checklists takes one too, so a retry is answered `created` as the first attempt was, not `exists`; so do approving, rejecting and cancelling a request, so a retry is answered as the first attempt was rather than with `409`.
- The description of `tags` now says: Leave requests are also filed, decided and cancelled here, on the approval round the apps run.
- The description of `tags` now says: **What `data` holds** is the subject of the event, with the field names its own endpoint answers: | Events | `data` | | --- | --- | | `user.*` | `id`, `external_id`, `code`, `first_name`, `middle_name`, `last_name`, `photo`, `position_id`, `department_id`, `location_id`, `archived_at` | | `location.*`, `department.*`, `position.*` | `id`, `external_id`, `title` | | `task.*` | `id`, `external_id`, `title`, `status`, `user_id`, `location_id`, `department_id`, `position_id`, `due_date`, `started_at`, `finished_at`, `kpi_plan`, `kpi_fact` | | `checklist.*` | `id`, `external_id`, `title`, `type`, `status`, `template_id`, `locations`, `departments`, `positions`, `user_filters`, `date_start`, `date_end`, `req_approve`, `min_score`, `score_percent`, `started_at`, `completed_at` | | `document.*` | `id`, `external_id`, `user_id`, `author_id`, `party`, `type`, `name`, `parent_document_id`, `signature`, `revoked_at` | | `payslip.*` | `id`, `user`, `period`, `status`, `currency`, `take_home`, `ctc`, `updated_at` | | `user_request.*` | `id`, `type`, `subtype`, `status`, `awaiting_signature`, `user_id`, `author_id`, `period`, `created_at`, `updated_at` | A `*.deleted` event carries the row as it was. `user_request.*` covers requests of every kind, however they were filed. `created` is the moment one waits for a decision; `approved` and `rejected` are the round's outcome, not each approver's turn; `cancelled` is a withdrawal, a statement left unsigned or refused, or the employee's dismissal. **A key reaches the endpoints and deliveries whose events it can read**: `user.*` needs `users:read`; `location.*`, `department.*` and `position.*` need `structure:read`; `task.*` needs `tasks:read`; `checklist.*` needs `checklists:read`; `document.*` needs `documents:read`; `payslip.*` needs `payroll:read`; `user_request.*` needs `user-requests:read`.
- The description of `POST /files` now says: That id is what `POST /company/v3/documents/upsert` takes as `file_id` and `POST /company/v3/user-requests` takes in `file_ids`; until one of them claims it the file belongs to nothing. A key may upload under `documents:write` or under `user-requests:write`.
- The description of `GET /user-requests` now says: `awaiting_signature` is true while the employee has yet to sign the statement the request produced: nobody can decide until they do, and it is cancelled once a week passes unsigned. **Leave requests are written here too**: `POST /company/v3/user-requests` files one, and `approve`, `reject` and `cancel` move it. Every other kind is read only.

## 1.1.0

### Changed in this package

- New: `GetCompanyV3DocumentsData.query.types[]` value "asset_transfer_act"
- New: `PostCompanyV3DocumentsUpsertData.body.documents[].type` value "asset_transfer_act"

### Changed in the API

Reaches you whether or not you update this package.

- Documents take a new type, `asset_transfer_act`: `POST /documents/upsert` accepts it in `documents[].type`, and `GET /documents` filters by it in `types`, which now takes up to 50 values.

## 1.0.0

The first stable release: from here on this package follows semantic versioning, as
[Compatibility](README.md#compatibility) sets out.

### Changed in this package

- 1.0.0 and a compatibility policy: within 1.x nothing you call or name is removed and no type
  narrows, and a type renamed in a later 1.x keeps its old name as a deprecated alias until 2.0.
  Requests are still not retried unless you pass a retrying `fetch`.
- No exported name is renamed or removed: everything 0.16.1 exports is still exported under the
  same name, so there is no deprecated alias to list.
- `tasks.delete({ path: { id } })` deletes a task.
- `WebhooksEvent` types an event name: one of the names this version knows, which autocomplete
  and narrow in a `switch`, or any other string, so an event the API adds later still type-checks
  and passes through as sent. It types `events` on `webhooks.create`, `webhooks.update` and
  `webhooks.deliveries.list`, `WebhookEndpoint.events`, `WebhookDelivery.event`, the answer of
  `webhooks.events.list`, and `event` on what `verifyWebhook` returns. `events` used to take only
  the names this version knew; a `string` now compiles there too.
- A type for each shape the API now names, exported beside the operation types:
  `AttendanceRecord` and `AttendanceOutcome`; `Company`; `EmployeeRef` and `DismissalReason`;
  `DocumentSignature` and `UploadedFile`; `Payslip`, `PayslipPeriod` and `PayslipSalary`;
  `TimesheetDay`, `TimesheetPlan`, `TimesheetPlanShift`, `TimesheetActual`,
  `TimesheetActualShift`, `TimesheetVariance` and `TimesheetPageMeta`; `UserRequestPeriod` and
  `UserRequestApprover`; `WebhookAuth`. Write `Payslip` rather than
  `GetCompanyV3PayrollPayslipsResponse['data'][number]`, which still resolves to it.
- The new parameters and fields are typed: `updated_since` on `attendance.list` and a mark's
  `created_at`, the `Idempotency-Key` header of `checklists.create` and `files.upload`, and
  `include: ['approvers']` with `approvers` on `userRequests.list` and `userRequests.get`.
- May break your build (types only): a field the API can answer as null reads as `T | null`, so
  code that hands it on as a `string` or `number` no longer compiles until it handles the null:
  - `Employee`: `last_name`, `email`, `gender`, `national_id`, `employment`, `timezone`,
    `date_birth` and `date_hire`; `EmployeeMeta`: `birth_place` and `marital_status`;
    `last_name` on `EmployeeShort`, `EmployeeIdentity` and `ChecklistManager`.
  - `Document`: `user_id`, `author_id`, `name` and `updated_at`; `LaborContract.established_post`.
  - `Task`: `due_date`, `time_start`, `time_end` and `timezone`; `TaskItem.order`.
  - `ScheduleShift`: `start` and `end`.
  - `Payslip`: `author_id`, `take_home`, `ctc`, `updated_at` and `period.month`.
  - `TimesheetPlan`: `timezone`, `start` and `end`; `TimesheetPlanShift`: `start` and `end`;
    `TimesheetActualShift`: `in` and `out`.
  - `created_at` and `updated_at` of `Location`, `Department` and `Position`.
  - An attendance row's `user`, which may be `null` as well as absent.
- May break your build (types only): `UserRequest.id` is a `number`, not a `string`.
  `UserRequest.content` and `WebhookDelivery.payload` are `{ [key: string]: unknown }`, where
  `content.type`, `clockins`, `amount` and `currency_id` were typed: narrow a value before using
  it, as `typeof content.type === 'string'`.

### Changed in the API

Reaches you whether or not you update this package.

- `updated_since` keeps its offset on every listing: `2026-12-01T10:00:00+05:00` now matches from 05:00 UTC,
  where the offset used to be dropped. Users, locations, departments, positions and user filters now include the
  rows changed in the very second you send, as the other listings already did.
- `GET /attendance` takes `updated_since` and answers each mark's `created_at`, which is null for marks made
  before 13 December 2026. Polling does not see a deleted manual mark.
- `DELETE /tasks/{id}` deletes a task and sends `task.deleted`. A task that a request or a checklist issue owns
  answers 409 `task_flow_owned`. A key with `tasks:write` may delete tasks.
- `POST /checklists` and `POST /files` take an `Idempotency-Key`. Sending the same key with other fields, or with
  another file, answers 409 `idempotency_key_reused`, as on the other writes that take the header.
- `GET /user-requests` and `GET /user-requests/{id}` take `include=approvers`: who decides on the request, in
  order, with each decision's `status` and `decided_at`.
- Fields the API can answer as null are typed as nullable: the optional fields of an employee and their meta, a
  document's person, author and name, a task's dates and times, a payslip's totals, a timesheet's times, and the
  timestamps of locations, departments and positions. `UserRequest.id` is an integer. `UserRequest.content` and
  `WebhookDelivery.payload` are objects with any keys.
- `Employee.location` is null, not an object of nulls, for someone with no location, and an attendance row's
  `user` is null for a dismissed employee.

## 0.16.1

No type or method changes: the documentation this package carries says what the API now does.

### Changed in the API

Reaches you whether or not you update this package.

- `GET /webhooks` and `GET /webhooks/{id}` answer an endpoint's `secret` in full only to a key
  that may also replace it, `webhooks:write` or `full`; any other key gets `****` and its last
  four characters, enough to tell which secret is current. `POST /webhooks` and
  `POST /webhooks/{id}/secret` still answer it in full: keep it from there, or read it with such
  a key.
- `POST /users/upsert` needs `access:write` beside `users:write` (`full` covers both) to move an
  admin to another `location_id`, which adds it to what they manage, or to give an admin a new
  `date_leave`, which dismisses them the night after it passes. Neither needs it for an employee,
  and resending the location and leaving date a person already has, or clearing `date_leave`,
  never does. Without it the call answers `403` `insufficient_scope` naming the field, and nothing
  of the batch is written.
- `POST /users/dismiss` naming an admin needs `access:write` too; without it the call answers
  `403` `insufficient_scope` and nobody of the batch is dismissed.
- `DELETE /departments/{id}` removes the auto-schedulers configured for the department; the
  shifts they already built stay in the schedule.
- Every key expires, at most a year after it is issued, and its company is mailed 30 and 7 days
  before. A key issued without an expiry is given one a year ahead. An expired key answers `401`.

## 0.16.0

### May break your build (types only)

- `meta.path` of a listing is optional: every listing answers the one `PageMeta`, and those of
  tasks, checklists and payslips do not carry `path`.
- `schedules.get`: `start`, `end` and `timezone` are `string | null`, as a leave has none.
- `userRequests.get`: `content` and its `clockins` are optional, and `period.date_start` and
  `period.date_end` are `string | null`, as for some request types they are.
- `webhooks.deliveries.get`: `processed_at` is `string | null` while a delivery is pending, and
  `payload` is optional.
- `webhooks.list`, `get`, `create`, `update` and `rotateSecret`: `title` and `contact_email` are
  `string | null`, as an endpoint may be saved without them. `webhooks.deliveries.list` and `get`:
  `webhook_id` is `number | null` once the endpoint is deleted, and so is `response_status` before
  the first attempt and when the endpoint gave no answer.

No type is renamed or removed.

### Changed in this package

- `userAgent` no longer replaces this package's User-Agent: a request carries yours followed by
  `clockster-typescript/<version>`, as `acme-hr/1.4 clockster-typescript/0.16.0`. A blank one is
  ignored. Nothing to change in your code; our request log now names both.

### Changed in the API

Reaches you whether or not you update this package.

- Nothing the API answers changes; the document describes it anew. Each shape answered in several
  places — 38 in all, from `Location` to `WebhookDelivery` — is named once in `components` and
  referred to wherever it stands, through `oneOf` with `null` where the field may be null. A client
  generated from it gets one type per entity rather than one per place.
- The document now says what the API already answered: payslip amounts (`ctc`, `loan_repaid` and a
  line's `value`) and a task's `kpi_plan` and `kpi_fact` are decimals; a leave's `start`, `end` and
  `timezone` are `null` on `GET /schedules/{id}`, as on `POST /schedules`; and `period.date_start`
  and `period.date_end` may be `null` on `GET /user-requests/{id}`, as on `GET /user-requests`.
- So it does for webhooks: an endpoint saved without a `title` or `contact_email` answers `null`
  for it; a delivery's `processed_at` is `null` while it is pending, its `response_status` before
  the first attempt and when the endpoint gave no answer, and its `webhook_id` once the endpoint is
  deleted.
- A card and its listing share one shape, which admits what either answers: `meta.path` is
  optional, as the listings of tasks, checklists and payslips answer none; on
  `GET /user-requests/{id}`, `content` and its `clockins` are optional, and the listing's `user`,
  `author`, `content.amount` and `content.currency_id` are described; and `payload` is optional on
  `GET /webhooks/deliveries/{id}`.
- A location, department or user filter inside another answer is described by its own shape, whose
  `managers` is optional: absent there, as it always was.

### New

- A type for each of those shapes, exported beside the operation types: `Employee`,
  `EmployeeMeta` and `EmployeeIdentity`; `Location`, `Department`, `Position`, `UserFilter`,
  `PermissionTemplate` and `EntityRef`; `Document`, `DocumentSigner`, `LaborContract` and
  `Attachment`; `Task` and `TaskItem`; `Checklist`, `ChecklistItem`, `ChecklistManager`,
  `ChecklistIssue` and `ChecklistComment`; `Schedule` and `ScheduleShift`; `SingleAdjustment` and
  `PayslipLine`; `UserRequest`; `WebhookEndpoint`, `WebhookHealth` and `WebhookDelivery`. Write
  `Location` rather than `GetCompanyV3LocationsByIdResponse['data']`.
- `managers`, optional, on every `Location`, `Department` and `UserFilter`; it is filled where
  `include=managers` is asked for, on their own listings and cards.
- The listing's `user`, `author`, `content.amount` and `content.currency_id`, optional, on
  `userRequests.get`.

## 0.15.0

### May break your build (types only)

- `user_id` and `author_id` on tasks and requests are `number | null`. A task's or request's
  `user` and `author`, a user's `department`, `position`, `location`, `dismissal` and `meta`, and an
  attendance row's `location` may be `null` as well as absent. The values are what the API already
  sent; code that hands them on as present no longer compiles.

### Changed in the API

Reaches you whether or not you update this package.

- `POST /users/upsert` names a person by `id`, the one this API issued, or by `external_id`; an
  item naming neither always creates. Send both to give your key to somebody added in the web
  application. `first_name` and `location_id` are the minimum only on an item that may create, and
  `role` may be left out: a new person is an `employee`. A dismissed person's `id` is refused with
  `422`.
- The same call sets what a person may do: `permission_template_id`, and `managed_locations`,
  `managed_departments` and `managed_user_filters` for an admin. A template sets the role, and a
  managed list replaces what the person holds. An item changing any of them needs `access:write`
  beside `users:write` (`full` covers both); resending the role a person already holds needs
  nothing more.
- A demoted admin loses their managed scope, and a request still waiting on them to approve skips
  their turn. It is cancelled only when they were the last approver left to decide.
- `GET /users` and `GET /users/{id}` answer `permission_template`, `managed_locations`,
  `managed_departments` and `managed_user_filters` when `include` names them, with `access:read`.
- Webhooks announce checklists, documents and payslips: `checklist.created`, `checklist.completed`,
  `checklist.approved`, `checklist.rejected`, `checklist.deleted`, `document.signed`,
  `document.rejected`, `document.revoked`, `document.annulled`, `payslip.approved` and
  `payslip.deleted`. Subscribe to them in `events` of `POST /webhooks` and `PUT /webhooks/{id}`;
  `GET /webhooks/events` lists them, and the `events` filter of `GET /webhooks/deliveries` takes
  them, now up to 31. Each needs its section's read scope: `checklists:read`, `documents:read` or
  `payroll:read`.
- Documents answer `revoked_at`: when one stopped counting — withdrawn before everyone signed,
  closed with the request it was issued for, replaced by a re-issued order, or annulled after it
  was signed. `signature` keeps describing the signing, so check `revoked_at` before relying on a
  signed one.
- `include=author` on `GET /user-requests` answers whoever filed the request, as `author_id` names;
  before, it answered the request's user. `include=user` there answers `external_id`, `code` and
  `middle_name` as held, where it answered `null`.
- The document now says `null` where the API already answered it: a user's `department`,
  `position`, `location`, `dismissal` and `meta`, an attendance row's `location`, a task's `user`,
  `author`, `user_id` and `author_id` once that person is dismissed or deleted, and a request's once
  deleted.

### New

- `clockster.permissionTemplates`: `list` and `get` over `/permission-templates` — the company's
  permission templates, each with the `role` it sets; `is_default` marks the one a new employee
  gets. They need `access:read`.
- `users.upsert` takes `id`, `permission_template_id`, `managed_locations`, `managed_departments`
  and `managed_user_filters`; `first_name`, `role` and `location_id` are optional.
- `users.list` and `users.get` take the four new `include` values, and type what they answer.
- A document's `revoked_at`.

## 0.14.0

### May break your build (types only)

Nothing. The value is additive.

### Changed in the API

Reaches you whether or not you update this package.

- Webhooks announce `task.reopened`: a `completed` or `incompleted` task reopened in the app, which
  makes it `started` again. Subscribe to it in `events` of `POST /webhooks` and `PUT /webhooks/{id}`;
  `GET /webhooks/events` lists it, and the `events` filter of `GET /webhooks/deliveries` takes it,
  now up to 20.
- `POST /users/dismiss`: a request still waiting on someone dismissed to approve skips their turn
  and moves on to the next approver. It is cancelled only when they were the last approver left to
  decide, and approvals they already gave stand. Before, every such request was cancelled.
- `DELETE /checklists/{id}`: files on the checklist itself no longer keep it from being deleted,
  whoever uploaded them, and go with it. A file on an item still does.

## 0.13.0

### May break your build (types only)

Nothing. Four operations are new.

### New

- `clockster.checklists`: `list`, `get`, `create` and `delete` over `/checklists` — the checklists
  your company issues, one row shared by everyone a checklist is aimed at. `create` files up to 100
  of today's checklists, each once under your `external_id`: a key already on file answers `exists`,
  so a resend after a timeout is safe. `delete` takes back one nobody has worked on yet; after that
  it answers `409` with `checklist_locked`. Each enumerated field and filter is the union of its
  values.
- These calls need `checklists:read` and `checklists:write` on the API key, unless it is `full`.

## 0.12.0

### May break your build (types only)

Nothing. The value is additive.

### Changed in the API

Reaches you whether or not you update this package.

- A single adjustment's `type` also takes `withholding` — in the `types` filter, which now takes up
  to seven, and in `POST /payroll/single-adjustments`. It comes off the take-home pay alone, as a
  loan repayment does, and leaves the company's cost as it is, where `single_deduction_post_tax`
  lowers both.
- `DELETE /documents/{id}` refuses a document sent to a counterparty, by e-mail or a copied signing
  link: `409` with `document_sent_to_counterparty`. It is withdrawn in the app instead.

## 0.11.0

### May break your build (types only)

Nothing. The seventeen values are additive.

### Changed in the API

Reaches you whether or not you update this package.

- A company may hold up to ten API keys, each with full access or read or write access per
  section, and every operation names the scope it needs. A call outside the key's scopes answers
  `403` with `insufficient_scope`. A key issued before scopes has full access.
- The limit of 100 requests a minute is counted against the company and shared by all of its keys.
- A document's `type` also takes `srts`, `vaccination`, `social_id`, `disability_certificate`,
  `large_family_certificate`, `asp_certificate`, `tech_passport`, `pension`, `rk_passport`,
  `student_card`, `vnzh`, `pcr_certificate`, `lbg_card`, `insurance_policy`, `hunter`, `oralman`
  and `attorney` — in the `types` filter, which now takes up to 49, and in
  `POST /documents/upsert`.
- The API is also served to AI agents as an MCP server at `https://api.clockster.com/company/mcp`;
  the document's introduction says how to connect one.

## 0.10.0

### May break your build (types only)

Nothing. Three operations are new.

### Changed in the API

Reaches you whether or not you update this package.

- `GET /payroll/payslips` answers the `external_id` of a dismissed employee. It was `null` on their
  payslips.

### New

- `clockster.payroll.singleAdjustments`: `list`, `create` and `delete` over
  `/payroll/single-adjustments` — one-off additions and deductions that the next calculation of a
  payslip takes in. `create` files up to 100 at a time, all or nothing; send an `Idempotency-Key` in
  `headers` so a retry does not file them twice. `type` is the union of the six types.

## 0.9.0

### May break your build (types only)

Nothing. The five values are additive.

### Changed in the API

Reaches you whether or not you update this package.

- A document's `type` also takes `driver_license`, `birth_certificate`, `marriage_certificate`,
  `divorce_certificate` and `change_fio_certificate` — in the `types` filter and in
  `POST /documents/upsert`.

## 0.8.0

### May break your build (types only)

Nothing changes on the wire. Defer with `@ts-expect-error` if you need to.

- `priority` was typed `'0' | '1'` and is now `0 | 1`. Send the number.
- `radius` no longer accepts `null`.
- The `employment` filter is the union of the ten terms rather than `string`.

### Changed in the API

Reaches you whether or not you update this package.

- A location's `radius` must be between 50 and 700. A value outside that is refused.
- `radius` cannot be cleared. Leave the key out to keep what is stored.
- `?employment=` takes only the ten terms of the set. An unknown one is refused rather than
  answering an empty page.

### New

- Every request body field carries a JSDoc comment, so the fields of a write are described where
  they are written.
