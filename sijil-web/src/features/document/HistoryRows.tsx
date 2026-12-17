import { Fragment, type Key, type ReactNode } from "react";
import { Table, Td, Th } from "@/shared/ui";

export interface HistoryColumn<T> {
  header: string;
  cell: (item: T) => ReactNode;
}

export function HistoryRows<T>({
  label,
  columns,
  items,
  rowKey,
  compact,
}: {
  label: string;
  columns: HistoryColumn<T>[];
  items: T[];
  rowKey: (item: T) => Key;
  compact: boolean;
}) {
  if (compact) {
    return (
      <ul
        aria-label={label}
        className="flex flex-col divide-y divide-gray-200 rounded-md border border-gray-200"
      >
        {items.map((item) => (
          <li key={rowKey(item)} className="px-3 py-2">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
              {columns.map((column) => (
                <Fragment key={column.header}>
                  <dt className="text-gray-600">{column.header}</dt>
                  <dd className="min-w-0 break-words">{column.cell(item)}</dd>
                </Fragment>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <Table aria-label={label}>
      <thead>
        <tr>
          {columns.map((column) => (
            <Th key={column.header} scope="col">
              {column.header}
            </Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={rowKey(item)}>
            {columns.map((column) => (
              <Td key={column.header}>{column.cell(item)}</Td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
