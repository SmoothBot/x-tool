/**
 * Represents metrics extracted from an X (Twitter) post.
 * All numeric fields can be null if the value couldn't be extracted.
 */
export type XPostMetrics = {
  url: string;
  likes: number | null;
  reposts: number | null;
  quotes: number | null;
  replies: number | null;
  views: number | null;
};

/**
 * Request body for the /api/scrape endpoint
 * Accepts either a single URL or an array of URLs
 */
export type ScrapeRequest = {
  url?: string;
  urls?: string[];
};

/**
 * Response for multiple URLs with aggregated totals
 */
export type BulkScrapeResponse = {
  posts: XPostMetrics[];
  totals: {
    views: number;
    likes: number;
    reposts: number;
    quotes: number;
    replies: number;
  };
  summary: {
    total: number;
    successful: number;
    failed: number;
  };
};

/**
 * Error response from the API
 */
export type ErrorResponse = {
  error: string;
};
