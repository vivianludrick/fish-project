/**
 * TypeScript types for backend API responses
 * These types match the Pydantic models defined in the backend
 */

export type FeedAnalysisResult = {
  feed_name: string;
  feed_amount_kg: number;
  feeding_frequency: string;
  confidence_score?: number;
};

export type ShrimpFarmData = {
  total_shrimps: number;
  farm_size_km2: number;
  stocking_density: number;
  culture_days: number;
};

export type CO2CalculationResponse = {
  total_shrimps: number;
  feed_analysis: FeedAnalysisResult;
  estimated_daily_feed_kg: number;
  estimated_total_feed_kg: number;
  co2_emissions_kg?: number;
};

export type APIError = {
  detail: string;
};

// Form data interface for CO2 calculation
export type CO2CalculationRequest = {
  image: File;
  total_shrimps: number;
  farm_size_km2: number;
  stocking_density: number;
  culture_days: number;
};

// Response wrapper for API calls
export type APIResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};