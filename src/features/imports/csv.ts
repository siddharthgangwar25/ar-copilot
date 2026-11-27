import { parse, CsvError } from "csv-parse/browser/esm/sync";
import { z } from "zod";
import { parseAmount } from "../../domain/receivables/money";

export const fileLimit = 5_000_000;
export const rowLimit = 5000;
export const columns = [
  "invoice_number",
  "customer_name",
  "customer_email",
  "issue_date",
  "due_date",
  "currency",
  "original_amount",
  "outstanding_amount",
  "external_invoice_id",
] as const;
export type Column = (typeof columns)[number];
export type Mapping = Partial<Record<Column, number>>;
export const settingsSchema = z.object({
  delimiter: z.enum([",", ";"]),
  locale: z.enum(["en", "de"]),
  dateFormat: z.enum(["YYYY-MM-DD", "DD.MM.YYYY", "DD/MM/YYYY", "MM/DD/YYYY"]),
  mapping: z.partialRecord(z.enum(columns), z.int().nonnegative()),
  source: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9_-]{0,63}$/),
  snapshot: z.iso.datetime(),
});
export type Settings = z.infer<typeof settingsSchema>;
export type Problem = { line: number; message: string };

export async function readCsv(
  file: File,
  delimiter: Settings["delimiter"],
  headerOnly = false,
): Promise<string[][]> {
  if (!file.size || file.size > fileLimit)
    throw new Error("Choose a nonempty UTF-8 CSV file of at most 5 MB.");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
  } catch {
    throw new Error("Save the CSV file with UTF-8 encoding.");
  }
  if (text.includes("\0"))
    throw new Error("The file contains a null character.");
  let records: string[][];
  try {
    records = parse(text, {
      delimiter,
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      to: headerOnly ? 1 : rowLimit + 2,
    });
  } catch (error) {
    const line = error instanceof CsvError ? error.lines : undefined;
    throw new Error(
      "Invalid CSV quoting" + (line ? " near line " + line : "") + ".",
      { cause: error },
    );
  }
  const headers = records[0];
  if (!headers?.length || headers.some((h) => !h.trim()))
    throw new Error("Every column needs a header.");
  if (!headerOnly && records.length < 2)
    throw new Error("Include at least one invoice below the header.");
  if (records.length > rowLimit + 1)
    throw new Error("The file exceeds 5,000 invoice rows.");
  return records;
}

export function defaultMapping(headers: string[]): Mapping {
  const names = headers.map((header) => header.trim().toLowerCase());
  return Object.fromEntries(
    columns.flatMap((field) => {
      const index = names.indexOf(field);
      return index >= 0 && index === names.lastIndexOf(field)
        ? [[field, index]]
        : [];
    }),
  );
}

function parseDate(raw: string, format: Settings["dateFormat"]) {
  let iso = raw;
  if (format !== "YYYY-MM-DD") {
    const parts = raw.split(format === "DD.MM.YYYY" ? "." : "/");
    const [a, b, year] = parts;
    if (parts.length !== 3) throw new Error("Use the selected date format.");
    iso = [
      year,
      format === "MM/DD/YYYY" ? a : b,
      format === "MM/DD/YYYY" ? b : a,
    ].join("-");
  }
  if (!z.iso.date().safeParse(iso).success || iso.startsWith("0000"))
    throw new Error("Invalid calendar date.");
  return iso;
}

export function normalizeRows(
  [headers, ...rows]: string[][],
  settings: Settings,
) {
  const { mapping, dateFormat, locale } = settings;
  if (
    !headers ||
    columns.some(
      (key) => key !== "external_invoice_id" && mapping[key] === undefined,
    ) ||
    Object.values(mapping).some((index) => index >= headers.length) ||
    new Set(Object.values(mapping)).size !== Object.values(mapping).length
  ) {
    throw new Error("Map each required field to a different CSV column.");
  }
  const problems: Problem[] = [];
  const records = rows.flatMap((cells, index) => {
    const line = index + 2;
    if (cells.length !== headers.length) {
      problems.push({ line, message: "Column count differs from the header." });
      return [];
    }
    const field = (key: Column) => (cells[mapping[key] ?? -1] ?? "").trim();
    const invoice_number = field("invoice_number"),
      customer_name = field("customer_name");
    const external_id =
      mapping.external_invoice_id === undefined
        ? invoice_number
        : field("external_invoice_id");
    const customer_email = field("customer_email").toLowerCase(),
      currency = field("currency").toUpperCase();
    const errors: string[] = [];
    if (!invoice_number || invoice_number.length > 160)
      errors.push("Invalid invoice number.");
    if (!external_id || external_id.length > 160)
      errors.push("Invalid invoice identifier.");
    if (!customer_name || customer_name.length > 240)
      errors.push("Invalid customer name.");
    if (
      customer_email.length > 254 ||
      !z.email().safeParse(customer_email).success
    )
      errors.push("Invalid customer email.");
    function checked(key: Column, parseValue: () => string) {
      try {
        return parseValue();
      } catch (error) {
        errors.push(
          key +
            " — " +
            (error instanceof Error ? error.message : "Invalid value."),
        );
        return "";
      }
    }
    const issue_date = checked("issue_date", () =>
      parseDate(field("issue_date"), dateFormat),
    );
    const due_date = checked("due_date", () =>
      parseDate(field("due_date"), dateFormat),
    );
    const original_minor = checked("original_amount", () =>
      parseAmount(field("original_amount"), currency, locale),
    );
    const outstanding_minor = checked("outstanding_amount", () =>
      parseAmount(field("outstanding_amount"), currency, locale),
    );
    if (issue_date && due_date && due_date < issue_date)
      errors.push("Due date precedes issue date.");
    if (
      original_minor &&
      outstanding_minor &&
      BigInt(outstanding_minor) > BigInt(original_minor)
    )
      errors.push("Outstanding amount exceeds the original.");
    if (errors.length) {
      problems.push({ line, message: errors.join(" ") });
      return [];
    }
    return [
      {
        line,
        external_id,
        invoice_number,
        customer_name,
        customer_email,
        issue_date,
        due_date,
        currency,
        original_minor,
        outstanding_minor,
      },
    ];
  });
  return { records, problems };
}
