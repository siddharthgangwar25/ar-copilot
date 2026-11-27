import Link from "next/link";
import { pageSize } from "@/services/receivables";

export function PageLinks({
  page,
  total,
  path,
}: {
  page: number;
  total: number;
  path: string;
}) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  const href = (n: number) =>
    path + (path.includes("?") ? "&" : "?") + "page=" + n;
  return (
    <nav
      className="mt-5 flex flex-wrap items-center gap-5 text-sm"
      aria-label="Pagination"
    >
      <span>
        {total} rows · Page {page} of {last}
      </span>
      {page > 1 && (
        <Link className="text-link" href={href(Math.min(page - 1, last))}>
          Previous
        </Link>
      )}
      {page < last && (
        <Link className="text-link" href={href(page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}
