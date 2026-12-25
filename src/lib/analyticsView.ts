// Shared by the analytics page (server) and dashboard (client): which tab
// names exist and where the last chosen view is remembered.

export const ANALYTICS_TABS = ["overview", "traffic", "content", "conversions", "visitors", "search", "ga4", "settings"] as const;
export type AnalyticsTab = (typeof ANALYTICS_TABS)[number];

/** Query-string of the last view (range, tab, test), set by the dashboard. */
export const ANALYTICS_VIEW_COOKIE = "im_analytics_view";
