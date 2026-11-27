# Invoice imports

## File and mapping

Upload a UTF-8 CSV of at most 5,000,000 bytes and 5,000 data records. The parser accepts a UTF-8 BOM, comma or semicolon delimiters, quoted fields, escaped quotes and quoted newlines. It skips empty lines. Row numbers count CSV records with the header as row 1.

Map the invoice number, customer name and email, issue and due dates, currency, original amount and outstanding amount. Canonical headers are mapped automatically. An optional external invoice ID defaults to the invoice number when its column is unmapped. Keep the same source identifier and external ID across exports.

Select the file's date format and number format before previewing. English and German thousands and decimal separators are supported. Use an uppercase ISO currency code supported by the runtime. Amounts must fit a nonnegative PostgreSQL bigint after conversion to the currency's minor units. Extra fractional digits, invalid dates and outstanding amounts above the original amount are reported by row.

## Preview and commit

The balance snapshot time is the time of the source export. The form interprets it in the browser's local time zone. A snapshot must be in the past. The server reads and validates the file using the selected settings. File errors must be corrected before a preview is saved.

The preview shows new, updated, reverified, unchanged and flagged rows. Only a workspace member who created the preview can commit it. Every row must be ready. Fix ambiguous matches in the source or resolve the existing records before previewing again. A saved preview retains the normalized rows and results.

- The invoice key combines organization, source and external invoice ID. Duplicate identifiers, a number already assigned to another identity, currency changes and conflicting customer associations require review.
- Customers are matched inside the organization using normalized names and email addresses. Multiple candidates and inconsistent names or emails require review. New customers are created on commit.
- A changed balance requires a snapshot later than both the existing source timestamp and the most recent verification. A newer identical observation refreshes the verification time. An older identical observation leaves the invoice unchanged.
- Missing records keep their balances. A zero balance in an accepted row marks that invoice paid. A positive balance below the original marks it partially paid. Existing workflow status is preserved.
- Commit checks the preview against current customer matches, invoice versions and identities. A conflict blocks the entire batch and requires a fresh preview. Retrying a completed commit returns its receipt.

## Reporting

Overview groups verified open and partially paid balances by currency. Age is calculated by subtracting the due date from today's calendar date in the organization's time zone. An invoice due today is current. Aging bands are current, 1–30, 31–60, 61–90 and over 90 days. Paid and void invoices contribute zero. Unknown or unverified balances are counted separately. The latest balance snapshot is the most recent stored verification time.

PostgreSQL aggregates the full register before the application reads the results. The invoice list and import receipts page through 50 rows at a time. Exact financial labels use integer arithmetic. The chart scales its bars to the largest band in each currency.

The parser uses the CSV Parse browser and synchronous APIs. The dashboard renders its aging chart with Recharts. [CSV Parse](https://csv.js.org/parse/api/sync/) · [Recharts](https://recharts.github.io/en-US/api/BarChart/)
