/**
 * API service for communicating with the backend
 * Handles all HTTP requests to the FastAPI backend
 */

import {
  type FeedAnalysisResult,
  type CO2CalculationResponse,
  type APIResponse,
  type CO2CalculationRequest
} from '@/types/api';

const API_BASE_URL = 'http://localhost:8000';

/**
 * Analyze feed image to determine feed type and amount
 */
export async function analyzeFeed(
  image: File,
  totalShrimps: number
): Promise<APIResponse<FeedAnalysisResult>> {
  try {
    const formData = new FormData();
    formData.append('image', image);
    formData.append('total_shrimps', totalShrimps.toString());

    const response = await fetch(`${API_BASE_URL}/analyze-feed`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || `HTTP error! status: ${response.status}`
      };
    }

    const data = await response.json();
    return {
      success: true,
      data
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to analyze feed image'
    };
  }
}

/**
 * Calculate CO2 emissions for shrimp farm
 */
export async function calculateCO2(
  request: CO2CalculationRequest
): Promise<APIResponse<CO2CalculationResponse>> {
  try {
    const formData = new FormData();
    formData.append('image', request.image);
    formData.append('total_shrimps', request.total_shrimps.toString());
    formData.append('farm_size_km2', request.farm_size_km2.toString());
    formData.append('stocking_density', request.stocking_density.toString());
    formData.append('culture_days', request.culture_days.toString());

    const response = await fetch(`${API_BASE_URL}/calculate-co2`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || `HTTP error! status: ${response.status}`
      };
    }

    const data = await response.json();
    return {
      success: true,
      data
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to calculate CO2 emissions'
    };
  }
}

/**
 * Check if the backend API is available
 */
export async function checkBackendHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
    });
    return response.ok;
  } catch {
    return false;
  }
}
