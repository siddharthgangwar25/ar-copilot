# Working the action queue

Open **Action queue** inside a workspace. Follow-ups and human review have separate tabs. Waiting shows the date an invoice can next be considered. Closed includes paid, void and zero-balance invoices. Search matches a customer name or invoice number within the selected tab. Open an invoice to see its recommendation, make a change and inspect its activity history.

## How an invoice gets its recommendation

The engine uses one calendar day in the workspace time zone for each request. An invoice becomes overdue the day after its due date. A snapshot remains fresh through the seventh calendar day after verification. Unknown, unverified and stale balances require review. A missing or ambiguous contact also requires review. The dashboard includes the number of actionable invoices, the top five actions and confirmed promises due today or within the following six days.

A member records an explicit, full-balance promise on its invoice. It holds reminders through the promised date. The next day it becomes missed if a verified balance remains outstanding. Partial or ambiguous commitments need clarification. A payment claim creates a verification issue and preserves the recorded balance. To resolve it, reconcile a later balance snapshot or independently verify full settlement and enter a payment reference. Verified settlement through CSV or manual confirmation fulfills the open promise and closes holds. A void cancels the promise.

Record disputes, pending replies, missing purchase orders and invoice copy requests as issues. Describe the issue and enter a resolution note when closing it. Multiple issues can coexist. The highest-priority open issue determines the review recommendation, and the invoice displays every open issue. A snooze holds follow-up until its resume date. Logging an externally sent follow-up starts a seven-calendar-day cooldown. The latest applicable hold controls the next eligible date. Business issues remain visible during a hold.

## Priority rules

Eligible follow-ups receive up to 100 points. The invoice and queue show the reasons contributing to its score.

| Factor                             | Points                                                                                                           |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Days overdue                       | One per day, up to 30                                                                                            |
| Outstanding balance                | One per EUR 500, GBP 500, USD 500, CHF 500 or JPY 75,000, up to 20. Other currencies receive zero amount points. |
| Missed confirmed promise           | 30                                                                                                               |
| Days since next eligible follow-up | One per day, up to 10                                                                                            |
| Unanswered follow-ups              | Two each, up to 10                                                                                               |

Human-review items use fixed priorities from 84 to 95. Disputes and claimed payments come first within the review tab. Ties are sorted by due date and invoice ID. Settlement, review and waiting rules run before follow-up scoring. Amount weights use exact integer minor units.

## Data and concurrency

The mutation checks organization membership, locks the invoice and checks its version. A successful request updates the workflow, activity and audit log together. Retrying the same request returns its original success. If another member or import has updated the invoice, reload it before making a new decision.

The queue reads all organization invoices in ordered pages, then ranks them on the server. This is intended for the pilot workload. Dates and scores update when a page is loaded. The application does not schedule or send a reminder. Human-entered workflow events and verified balance changes populate the timeline. Invoices created before this milestone start with a register entry.
