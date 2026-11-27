import { describe, expect, it } from "vitest";
import {
  readCsv,
  normalizeRows,
  defaultMapping,
  columns,
  type Settings,
} from "../../src/features/imports/csv";
import { parseAmount, money } from "../../src/domain/receivables/money";

const header = columns.slice(0, 8);
const settings: Settings = {
  delimiter: ",",
  locale: "en",
  dateFormat: "YYYY-MM-DD",
  source: "csv",
  snapshot: "2026-01-01T00:00:00Z",
  mapping: defaultMapping(header),
};
const row = [
  "I-1",
  "Example Studio",
  "ar@studio.example",
  "2024-02-29",
  "2024-03-31",
  "EUR",
  "1234.56",
  "123.45",
];

describe("invoice import", () => {
  it("parses UTF-8 BOM, alternate headers, quoted semicolons, escaped quotes and German dates and amounts", async () => {
    const headings = [
      "No",
      "Name",
      "Email",
      "Issued",
      "Due",
      "ISO",
      "Original",
      "Open",
    ];
    const file = new File(
      [
        "\uFEFF" +
          headings.join(";") +
          '\r\n42;"Werk; ""Grün""";hello@werk.example;29.02.2024;01.03.2024;EUR;1.234,56;0,05\r\n',
      ],
      "file.csv",
    );
    const parsed = await readCsv(file, ";");
    const result = normalizeRows(parsed, {
      ...settings,
      delimiter: ";",
      locale: "de",
      dateFormat: "DD.MM.YYYY",
      mapping: Object.fromEntries(header.map((h, i) => [h, i])),
    });
    expect(result.problems).toEqual([]);
    expect(result.records[0]).toMatchObject({
      line: 2,
      external_id: "42",
      customer_name: 'Werk; "Grün"',
      issue_date: "2024-02-29",
      original_minor: "123456",
      outstanding_minor: "5",
    });
  });
  it("identifies invalid rows and columns with record numbers", () => {
    const values = [...row];
    values[2] = "invalid";
    values[3] = "2023-02-29";
    values[7] = "1234.57";
    const result = normalizeRows([header, row, values, ["short"]], settings);
    expect(result.records).toHaveLength(1);
    expect(result.problems.map((p) => p.line)).toEqual([3, 4]);
    expect(result.problems[0]?.message).toMatch(/email.*issue_date.*exceeds/i);
  });
  it("rejects incomplete or reused mappings", () => {
    expect(() =>
      normalizeRows([header, row], { ...settings, mapping: {} }),
    ).toThrow(/Map/);
    expect(defaultMapping(["currency", "Currency"])).toEqual({});
    expect(() =>
      normalizeRows([header, row], {
        ...settings,
        mapping: { ...settings.mapping, customer_name: 0 },
      }),
    ).toThrow(/Map/);
  });
  it("enforces UTF-8, quoting and file and row limits", async () => {
    await expect(
      readCsv(new File([new Uint8Array([255])], "bad"), ","),
    ).rejects.toThrow(/UTF-8/);
    await expect(
      readCsv(new File(['a\n"unfinished'], "bad"), ","),
    ).rejects.toThrow(/quoting/);
    await expect(
      readCsv(new File([new Uint8Array(5000001)], "big"), ","),
    ).rejects.toThrow(/5 MB/);
    const csv = (n: number) => new File(["x\n" + "a\n".repeat(n)], "rows");
    expect(await readCsv(csv(5000), ",")).toHaveLength(5001);
    await expect(readCsv(csv(5001), ",")).rejects.toThrow(/5,000/);
  });
  it.each([
    ["JPY", "100", "100"],
    ["KWD", "12.345", "12345"],
    ["EUR", "90071992547409.93", "9007199254740993"],
  ])("uses exact minor units for %s", (currency, major, minor) => {
    expect(parseAmount(major, currency, "en")).toBe(minor);
    expect(money(minor, currency).replaceAll(",", "")).toBe(
      currency + " " + major,
    );
  });
  it.each(["0.001", "-1", "1,23.45", "1e3", "92233720368547758.08"])(
    "rejects invalid EUR amount %s",
    (v) => expect(() => parseAmount(v, "EUR", "en")).toThrow(),
  );
});
