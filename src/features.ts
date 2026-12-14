/**
 * Features kept in the code but hidden in this version, to come back later.
 * Set one to true to show it again.
 */
export const FEATURES = {
  /** Paste-from-spreadsheet import (button and page-wide paste). */
  pasteImport: false,
  /** Metric strip above the table (All respondents, Metric 1–3); the table takes its height. */
  metricStrip: false,
  /** AI filtering in the search field (Enter, "Filter with AI", example descriptions); the field only searches. */
  aiSearch: false,
  /**
   * Row numbers in their own first column, styled like the header row, as in a spreadsheet; the row
   * checkboxes move into it. Set to false for the other version: the number sits in the Respondent
   * cell, in the checkbox's place.
   */
  rowNumberColumn: true,
} as const
