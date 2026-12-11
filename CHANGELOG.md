# Changelog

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
