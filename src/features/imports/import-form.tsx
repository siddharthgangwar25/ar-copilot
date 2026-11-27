"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  columns,
  defaultMapping,
  readCsv,
  type Mapping,
  type Settings,
  type Problem,
} from "./csv";
import { previewImport } from "@/app/workspaces/[organizationId]/imports/actions";

export function ImportForm({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [delimiter, setDelimiter] = useState<Settings["delimiter"]>(",");
  const [headers, setHeaders] = useState<string[]>([]),
    [mapping, setMapping] = useState<Mapping>({});
  const [problems, setProblems] = useState<Problem[]>([]),
    [limit, setLimit] = useState(25);
  const [pending, start] = useTransition();
  useEffect(() => {
    let current = true;
    if (file)
      readCsv(file, delimiter, true)
        .then(([head]) => {
          if (current && head) {
            setHeaders(head);
            setMapping(defaultMapping(head));
          }
        })
        .catch((error: Error) => {
          if (current) setProblems([{ line: 0, message: error.message }]);
        });
    return () => {
      current = false;
    };
  }, [file, delimiter]);
  function reset() {
    setHeaders([]);
    setMapping({});
    setProblems([]);
    setLimit(25);
  }
  return (
    <form
      className="mt-6 max-w-3xl"
      onSubmit={(e) => {
        e.preventDefault();
        if (!file) return;
        const fields = new FormData(e.currentTarget);
        const upload = new FormData();
        upload.set("file", file);
        const snapshot = new Date(String(fields.get("snapshot")));
        if (!Number.isFinite(snapshot.getTime())) {
          setProblems([
            { line: 0, message: "Enter the export snapshot time." },
          ]);
          return;
        }
        start(async () => {
          const result = await previewImport(organizationId, upload, {
            mapping,
            delimiter,
            locale: fields.get("locale"),
            dateFormat: fields.get("dateFormat"),
            source: fields.get("source"),
            snapshot: snapshot.toISOString(),
          });
          if ("batchId" in result)
            router.push(
              "/workspaces/" + organizationId + "/imports/" + result.batchId,
            );
          else {
            setProblems(result.problems);
            setLimit(25);
          }
        });
      }}
    >
      <fieldset disabled={pending} className="space-y-5">
        <label className="field">
          CSV file
          <input
            required
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              reset();
              setFile(e.target.files?.[0] ?? null);
            }}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="field">
            Delimiter
            <select
              value={delimiter}
              onChange={(e) => {
                reset();
                setDelimiter(e.target.value as Settings["delimiter"]);
              }}
            >
              <option value=",">Comma</option>
              <option value=";">Semicolon</option>
            </select>
          </label>
          <label className="field">
            Number format
            <select name="locale">
              <option value="en">1,234.56</option>
              <option value="de">1.234,56</option>
            </select>
          </label>
          <label className="field">
            Date format
            <select name="dateFormat">
              {["YYYY-MM-DD", "DD.MM.YYYY", "DD/MM/YYYY", "MM/DD/YYYY"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="field">
            Source identifier
            <input
              name="source"
              defaultValue="csv"
              required
              pattern="[a-z0-9][a-z0-9_\-]{0,63}"
              maxLength={64}
            />
          </label>
          <label className="field">
            Balance snapshot time
            <input name="snapshot" type="datetime-local" step="1" required />
          </label>
        </div>
        <p className="text-sm text-slate-600">
          Reuse the source identifier for exports from the same system. Enter
          the time the balances were reported in your local time zone.
        </p>
        {headers.length > 0 && (
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-lg font-semibold">
              Column mapping
            </legend>
            {columns.map((key) => (
              <label className="field" key={key}>
                {key}
                {key === "external_invoice_id" ? " (optional)" : ""}
                <select
                  required={key !== "external_invoice_id"}
                  value={mapping[key] ?? ""}
                  onChange={(e) => {
                    const next = { ...mapping };
                    if (e.target.value === "") delete next[key];
                    else next[key] = Number(e.target.value);
                    setMapping(next);
                  }}
                >
                  <option value="">
                    {key === "external_invoice_id"
                      ? "Use invoice number"
                      : "Choose column"}
                  </option>
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>
        )}
        <button className="primary" disabled={!headers.length || pending}>
          {pending ? "Preparing preview…" : "Preview import"}
        </button>
      </fieldset>
      {problems.length > 0 && (
        <section
          className="mt-6 rounded-md border border-amber-300 p-4"
          aria-label="Validation issues"
          aria-live="polite"
        >
          <h2 className="font-semibold">Correct the file or mapping</h2>
          <ul className="mt-2 space-y-1">
            {problems.slice(0, limit).map((p) => (
              <li key={p.line}>
                {p.line ? "Row " + p.line + " — " : ""}
                {p.message}
              </li>
            ))}
          </ul>
          {limit < problems.length && (
            <button
              type="button"
              className="text-link mt-3"
              onClick={() => setLimit(limit + 25)}
            >
              Show more issues ({problems.length - limit} remaining)
            </button>
          )}
        </section>
      )}
    </form>
  );
}
