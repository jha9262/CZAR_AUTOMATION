import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { EmptyState, ErrorBanner, Pagination } from './Primitives';
import {
  paginateTableRows,
  resolveColumnStyle,
  sortTableRows,
  togglePageSelection,
  toggleRowSelection,
  toggleSortState,
  type ColumnWidthPreset,
  type DataTableSortDirection,
  type DataTableSortState,
  type SortablePrimitive,
} from './dataTableUtils';

export type { DataTableSortDirection, DataTableSortState, ColumnWidthPreset };

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  render: (row: T, index: number) => React.ReactNode;
  align?: 'left' | 'center' | 'right';
  numeric?: boolean;
  nowrap?: boolean;
  preset?: ColumnWidthPreset;
  width?: number | string;
  minWidth?: number | string;
  maxWidth?: number | string;
  sortable?: boolean;
  sortValue?: (row: T) => SortablePrimitive;
  defaultSortDirection?: DataTableSortDirection;
  headerClassName?: string;
  cellClassName?: string | ((row: T) => string);
  /** Stop row click propagation for interactive cells (e.g. action buttons, inline selects). */
  stopRowClick?: boolean;
}

export interface DataTableSearchConfig {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

export interface DataTableSelectionConfig<T> {
  selectedKeys: string[];
  onChange: (nextKeys: string[]) => void;
  getAriaLabel?: (row: T) => string;
  selectAllAriaLabel?: string;
}

export interface DataTablePaginationConfig {
  page: number;
  perPage: number;
  totalItems?: number;
  onChange: (nextPage: number) => void;
  label?: string;
  /** If true, data passed in is already pre-sliced for the current page. */
  manual?: boolean;
}

export interface DataTableProps<T> {
  data: readonly T[];
  columns: ReadonlyArray<DataTableColumn<T>>;
  getRowKey: (row: T, index: number) => string;
  /** Optional card header (title/subtitle/right action) above toolbar */
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerRight?: React.ReactNode;
  /** Standardized search & filter bar */
  search?: DataTableSearchConfig;
  filters?: React.ReactNode;
  toolbarRight?: React.ReactNode;
  /** Optional secondary row inside toolbar (e.g., segmented tabs or formula banner) */
  subToolbar?: React.ReactNode;
  /** Optional footer bar below table (e.g., shift status summary) */
  summaryBar?: React.ReactNode;
  /** Optional native <tfoot> row(s) */
  footerRow?: React.ReactNode;
  /** Controlled or uncontrolled sorting */
  sort?: DataTableSortState | null;
  defaultSort?: DataTableSortState | null;
  onSortChange?: (next: DataTableSortState | null) => void;
  /** Optional row selection checkbox column */
  selection?: DataTableSelectionConfig<T>;
  /** Controlled pagination or simple automatic pageSize */
  pagination?: DataTablePaginationConfig;
  pageSize?: number;
  paginationLabel?: string;
  /** Row interaction & styling */
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T, index: number) => string;
  /** Layout & visual options */
  stickyHeader?: boolean;
  maxHeight?: number | string;
  tableLayout?: 'auto' | 'fixed';
  density?: 'default' | 'compact';
  embedded?: boolean;
  /** States */
  loading?: boolean;
  loadingRows?: number;
  error?: { title?: string; message: string; onRetry?: () => void } | null;
  empty?: { title: string; description: string; action?: React.ReactNode };
  /** Custom <tbody> renderer ONLY for specialized multi-row grouped layouts (e.g. rowSpan groups) */
  customBody?: React.ReactNode;
  tableTestId?: string;
  containerClassName?: string;
}

/** Accessible truncated text cell that preserves full value via title tooltip. */
export function CellText({
  text,
  maxWidthClass = 'max-w-[180px]',
  className = '',
}: {
  text: string;
  maxWidthClass?: string;
  className?: string;
}) {
  return (
    <span className={`block truncate ${maxWidthClass} ${className}`} title={text}>
      {text}
    </span>
  );
}

export function DataTable<T>({
  data,
  columns,
  getRowKey,
  title,
  subtitle,
  headerRight,
  search,
  filters,
  toolbarRight,
  subToolbar,
  summaryBar,
  footerRow,
  sort,
  defaultSort = null,
  onSortChange,
  selection,
  pagination,
  pageSize,
  paginationLabel = 'records',
  onRowClick,
  rowClassName,
  stickyHeader = false,
  maxHeight,
  tableLayout = 'auto',
  density = 'default',
  embedded = false,
  loading = false,
  loadingRows = 5,
  error = null,
  empty,
  customBody,
  tableTestId,
  containerClassName = '',
}: DataTableProps<T>) {
  const [internalSort, setInternalSort] = useState<DataTableSortState | null>(defaultSort);
  const [internalPage, setInternalPage] = useState<number>(1);

  const activeSort = sort !== undefined ? sort : internalSort;

  const handleSortClick = (col: DataTableColumn<T>) => {
    if (!col.sortable) return;
    const next = toggleSortState(activeSort, col.key, col.defaultSortDirection || 'asc');
    if (onSortChange) {
      onSortChange(next);
    } else {
      setInternalSort(next);
    }
    if (pagination) {
      pagination.onChange(1);
    } else {
      setInternalPage(1);
    }
  };

  const sortedData = useMemo(() => {
    if (!activeSort) return data;
    const col = columns.find((c) => c.key === activeSort.key);
    if (!col || !col.sortValue) return data;
    return sortTableRows(data, activeSort, (row) => col.sortValue!(row));
  }, [activeSort, columns, data]);

  // Pagination calculation
  const isControlledPaginated = Boolean(pagination);
  const isAutoPaginated = !pagination && Boolean(pageSize && pageSize > 0);

  const paginatedInfo = useMemo(() => {
    if (pagination) {
      if (pagination.manual) {
        return {
          items: sortedData,
          page: pagination.page,
          totalItems: pagination.totalItems ?? sortedData.length,
          perPage: pagination.perPage,
          onChange: pagination.onChange,
          label: pagination.label ?? paginationLabel,
        };
      }
      const res = paginateTableRows(sortedData, pagination.page, pagination.perPage);
      return {
        items: res.items,
        page: res.page,
        totalItems: pagination.totalItems ?? sortedData.length,
        perPage: pagination.perPage,
        onChange: pagination.onChange,
        label: pagination.label ?? paginationLabel,
      };
    }
    if (isAutoPaginated && pageSize) {
      const res = paginateTableRows(sortedData, internalPage, pageSize);
      return {
        items: res.items,
        page: res.page,
        totalItems: sortedData.length,
        perPage: pageSize,
        onChange: setInternalPage,
        label: paginationLabel,
      };
    }
    return null;
  }, [internalPage, isAutoPaginated, pageSize, pagination, paginationLabel, sortedData]);

  const visibleRows = paginatedInfo ? paginatedInfo.items : sortedData;

  const visibleKeys = useMemo(
    () => visibleRows.map((r, i) => getRowKey(r, i)),
    [getRowKey, visibleRows]
  );

  const allVisibleSelected =
    Boolean(selection) &&
    visibleKeys.length > 0 &&
    visibleKeys.every((k) => selection!.selectedKeys.includes(k));

  const someVisibleSelected =
    Boolean(selection) &&
    visibleKeys.some((k) => selection!.selectedKeys.includes(k)) &&
    !allVisibleSelected;

  const hasCardHeader = Boolean(title || subtitle || headerRight);
  const hasToolbar = Boolean(search || filters || toolbarRight);

  const rowPadY = density === 'compact' ? 'py-2' : 'py-2.5';
  const totalColCount = columns.length + (selection ? 1 : 0);

  const shellClasses = embedded
    ? `bg-white border border-gray-200 rounded-xl overflow-hidden ${containerClassName}`
    : `bg-white border border-gray-200/90 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${containerClassName}`;

  const getHorizontalPadding = (colIdx: number, totalCols: number, hasLeadingCheckbox: boolean) => {
    const isFirst = !hasLeadingCheckbox && colIdx === 0;
    const isLast = colIdx === totalCols - 1;
    if (density === 'compact') {
      if (isFirst && isLast) return 'px-3.5';
      if (isFirst) return 'pl-3.5 pr-2';
      if (isLast) return 'pl-2 pr-3.5';
      return 'px-2';
    }
    if (isFirst && isLast) return 'px-4';
    if (isFirst) return 'pl-4 pr-3';
    if (isLast) return 'pl-3 pr-4';
    return 'px-3';
  };

  return (
    <div className={shellClasses}>
      {/* Optional Section Header */}
      {hasCardHeader && (
        <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {title &&
              (typeof title === 'string' ? (
                <h2 className="text-sm font-semibold text-gray-900 leading-snug">{title}</h2>
              ) : (
                title
              ))}
            {subtitle &&
              (typeof subtitle === 'string' ? (
                <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
              ) : (
                subtitle
              ))}
          </div>
          {headerRight && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">{headerRight}</div>
          )}
        </div>
      )}

      {/* Standardized Search & Filter Toolbar */}
      {hasToolbar && (
        <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            {search && (
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="h-3.5 w-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search.value}
                  onChange={(e) => {
                    search.onChange(e.target.value);
                    if (!pagination) setInternalPage(1);
                  }}
                  placeholder={search.placeholder || 'Search...'}
                  aria-label={search.ariaLabel || search.placeholder || 'Search table'}
                  className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-gray-200 bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-[#6246EA]"
                />
              </div>
            )}
            {filters && <div className="flex items-center gap-2 flex-wrap">{filters}</div>}
          </div>
          {toolbarRight && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">{toolbarRight}</div>
          )}
        </div>
      )}

      {/* Optional Secondary Toolbar / Formula Bar / Segmented Status Tabs */}
      {subToolbar}

      {/* Error State */}
      {error && (
        <div className="p-4">
          <ErrorBanner
            title={error.title || 'Unable to load records'}
            message={error.message}
            onRetry={error.onRetry}
          />
        </div>
      )}

      {/* Table Scroll Container */}
      {!error && (
        <div
          className="overflow-x-auto w-full"
          style={
            maxHeight
              ? { maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight, overflowY: 'auto' }
              : undefined
          }
        >
          <table
            data-testid={tableTestId}
            className={`w-full text-left border-collapse ${
              tableLayout === 'fixed' ? 'table-fixed' : 'table-auto'
            }`}
          >
            <thead className={stickyHeader ? 'sticky top-0 z-10' : undefined}>
              <tr className="bg-[#F9FAFB] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                {selection && (
                  <th
                    className="py-2.5 pl-4 pr-2 w-[44px] min-w-[44px] whitespace-nowrap"
                    style={{ width: '44px', minWidth: '44px' }}
                  >
                    <input
                      type="checkbox"
                      aria-label={selection.selectAllAriaLabel || 'Select all rows on page'}
                      checked={allVisibleSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someVisibleSelected;
                      }}
                      onChange={(e) => {
                        selection.onChange(
                          togglePageSelection(selection.selectedKeys, visibleKeys, e.target.checked)
                        );
                      }}
                      className="h-3.5 w-3.5 rounded accent-[#6246EA] cursor-pointer align-middle"
                    />
                  </th>
                )}
                {columns.map((col, idx) => {
                  const align = col.align ?? (col.numeric ? 'right' : 'left');
                  const alignCls =
                    align === 'right'
                      ? 'text-right'
                      : align === 'center'
                      ? 'text-center'
                      : 'text-left';
                  const padX = getHorizontalPadding(idx, columns.length, Boolean(selection));
                  const sizing = resolveColumnStyle({
                    preset: col.preset,
                    width: col.width,
                    minWidth: col.minWidth,
                    maxWidth: col.maxWidth,
                  });
                  const isSorted = activeSort?.key === col.key;
                  const ariaSort = col.sortable
                    ? isSorted
                      ? activeSort?.direction === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                    : undefined;

                  return (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={ariaSort}
                      style={sizing}
                      className={`py-2.5 ${padX} ${alignCls} whitespace-nowrap select-none ${
                        col.headerClassName || ''
                      }`}
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSortClick(col)}
                          className={`inline-flex items-center ${
                            density === 'compact' ? 'gap-0.5' : 'gap-1'
                          } uppercase tracking-wider font-semibold transition-colors cursor-pointer ${
                            isSorted ? 'text-[#6246EA]' : 'text-gray-500 hover:text-gray-900'
                          } ${align === 'right' ? 'flex-row-reverse' : ''}`}
                        >
                          <span>{col.header}</span>
                          {isSorted ? (
                            activeSort?.direction === 'asc' ? (
                              <ArrowUp className="h-3 w-3 shrink-0" />
                            ) : (
                              <ArrowDown className="h-3 w-3 shrink-0" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 shrink-0 opacity-60" />
                          )}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>

            {/* Loading Skeleton Rows */}
            {loading ? (
              <tbody className="divide-y divide-gray-100">
                {Array.from({ length: loadingRows }).map((_, rIdx) => (
                  <tr key={`sk-${rIdx}`}>
                    {Array.from({ length: totalColCount }).map((__, cIdx) => (
                      <td key={`sk-${rIdx}-${cIdx}`} className={`${rowPadY} px-3`}>
                        <div className="h-3.5 bg-gray-100 rounded animate-pulse w-full" />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ) : customBody ? (
              customBody
            ) : visibleRows.length > 0 ? (
              <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                {visibleRows.map((row, rIdx) => {
                  const rowKey = getRowKey(row, rIdx);
                  const isSelected = Boolean(selection?.selectedKeys.includes(rowKey));
                  const extraRowCls = rowClassName ? rowClassName(row, rIdx) : '';
                  const interactiveCls = onRowClick ? 'cursor-pointer' : '';
                  const selectedCls = isSelected ? 'bg-[#F8F7FF]' : '';

                  return (
                    <tr
                      key={rowKey}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={`hover:bg-gray-50/85 transition-colors ${interactiveCls} ${selectedCls} ${extraRowCls}`}
                    >
                      {selection && (
                        <td
                          className={`${rowPadY} pl-4 pr-2 align-middle`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            aria-label={
                              selection.getAriaLabel
                                ? selection.getAriaLabel(row)
                                : `Select row ${rowKey}`
                            }
                            onChange={() => {
                              selection.onChange(toggleRowSelection(selection.selectedKeys, rowKey));
                            }}
                            className="h-3.5 w-3.5 rounded accent-[#6246EA] cursor-pointer align-middle"
                          />
                        </td>
                      )}
                      {columns.map((col, cIdx) => {
                        const align = col.align ?? (col.numeric ? 'right' : 'left');
                        const alignCls =
                          align === 'right'
                            ? 'text-right'
                            : align === 'center'
                            ? 'text-center'
                            : 'text-left';
                        const numericCls = col.numeric ? 'font-mono tabular-nums' : '';
                        const nowrapCls =
                          col.nowrap || col.numeric || col.preset === 'status' || col.preset === 'actions'
                            ? 'whitespace-nowrap'
                            : '';
                        const padX = getHorizontalPadding(cIdx, columns.length, Boolean(selection));
                        const dynamicCellCls =
                          typeof col.cellClassName === 'function'
                            ? col.cellClassName(row)
                            : col.cellClassName || '';
                        const shouldStop = col.stopRowClick || col.preset === 'actions';

                        return (
                          <td
                            key={col.key}
                            onClick={shouldStop ? (e) => e.stopPropagation() : undefined}
                            className={`${rowPadY} ${padX} ${alignCls} ${numericCls} ${nowrapCls} align-middle ${dynamicCellCls}`}
                          >
                            {col.render(row, rIdx)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            ) : null}

            {/* Optional Table Footer Totals */}
            {!loading && visibleRows.length > 0 && footerRow && <tfoot>{footerRow}</tfoot>}
          </table>
        </div>
      )}

      {/* Empty State */}
      {!error && !loading && sortedData.length === 0 && empty && (
        <EmptyState title={empty.title} description={empty.description} action={empty.action} />
      )}

      {/* Optional Summary Footer Bar */}
      {!error && !loading && sortedData.length > 0 && summaryBar}

      {/* Standardized Pagination Footer */}
      {!error && !loading && paginatedInfo && (isControlledPaginated || paginatedInfo.totalItems > paginatedInfo.perPage) && sortedData.length > 0 && (
        <Pagination
          page={paginatedInfo.page}
          totalItems={paginatedInfo.totalItems}
          perPage={paginatedInfo.perPage}
          onChange={paginatedInfo.onChange}
          label={paginatedInfo.label}
        />
      )}
    </div>
  );
}
