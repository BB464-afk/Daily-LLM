export interface SourceRef {
  newsId: string;
  url: string;
  title: string;
  sourceType: string;
  publishedAt: string;
  verifiedAt: string;
  notes: string;
}

export interface Edition {
  editionId: string;
  editionDateIst: string; // YYYY-MM-DD
  windowStartIso: string;
  windowEndIso: string;
  title: string;
  executiveSummary: string;
  fullReportUrl: string;
  publicationStatus: string;
  publishedAtIso: string;
}

export type ExampleKind = "hypothetical" | "documented" | "general";

export interface NewsItem {
  newsId: string;
  editionId: string;
  announcementDateIst: string; // YYYY-MM-DD
  provider: string;
  productOrModel: string;
  category: string;
  headline: string;
  quickSummary: string;
  detailedAnalysis: string;
  businessRelevance: string;
  availabilityStatus: string;
  pricingAccess: string;
  primarySourceUrl: string;
  sourcePublishedAtIso: string;
  audienceTags: string[];
  topicTags: string[];
  priority: string;
  verificationStatus: string;
  publicationStatus: string;
  updatedAtIso: string;
  relatedNewsIds: string[];
  example: string;
  exampleKind: ExampleKind;
  clientApplication: string;
  /** Column X: "What is the tool / model?" (optional for backward compatibility) */
  whatIsIt: string;
  /** Column Y: "What's new?" (optional for backward compatibility) */
  whatsNew: string;
  /** Column Z: "Competitive comparison" (optional for backward compatibility) */
  competitiveComparison: string;
  sources: SourceRef[];
  estimatedMinutes: number;
}

export type DataSourceMode = "sheets" | "demo" | "unconfigured";

export interface RepositoryMeta {
  mode: DataSourceMode;
  fetchedAtIso: string;
  cacheTtlSeconds: number;
  isStale: boolean;
  warnings: string[];
  errorMessage?: string;
}

export interface RepositorySnapshot {
  editions: Edition[]; // Only Published, newest first
  news: NewsItem[]; // Only Verified + Published + belonging to Published edition, newest first
  latestEdition: Edition | null;
  meta: RepositoryMeta;
}

export type SearchMatchField =
  | "headline"
  | "provider"
  | "productOrModel"
  | "quickSummary"
  | "whatIsIt"
  | "whatsNew"
  | "competitiveComparison"
  | "example"
  | "clientApplication"
  | "businessRelevance"
  | "detailedAnalysis"
  | "category"
  | "topicTags"
  | "audienceTags";

export interface SearchMatchSnippet {
  field: SearchMatchField;
  label: string;
  text: string;
}

export interface SearchResult {
  item: NewsItem;
  score: number;
  snippet: SearchMatchSnippet | null;
  matchedFields: SearchMatchField[];
}

export interface NewsFilters {
  query?: string;
  provider?: string;
  category?: string;
  topic?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface AvailableFacets {
  providers: string[];
  categories: string[];
  topics: string[];
}
