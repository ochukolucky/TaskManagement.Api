type PaginationProps = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled?: boolean; // true while the next page is loading
};

const buttonClasses =
  "rounded border border-gray-500 px-3 py-1 text-sm hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40";

export function Pagination({ page, totalPages, onPageChange, disabled = false }: PaginationProps) {
  const lastPage = Math.max(totalPages, 1);

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
      <button
        onClick={() => onPageChange(page - 1)}
        disabled={disabled || page <= 1}
        className={buttonClasses}
      >
        Previous
      </button>

      <span className="text-sm text-gray-400">
        Page {page} of {lastPage}
      </span>

      <button
        onClick={() => onPageChange(page + 1)}
        disabled={disabled || page >= lastPage}
        className={buttonClasses}
      >
        Next
      </button>
    </nav>
  );
}