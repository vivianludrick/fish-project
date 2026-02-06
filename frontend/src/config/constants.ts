/**
 * Configuration constants for shrimp farm CO2 calculations
 * These values are based on industry standards and research data
 */

export const ESTIMATION_CONSTANTS = {
  // Farm density calculations
  stockingDensityPerM2: 40, // shrimp per m² (semi-intensive default)
  stockingDensityPerKm2: 40_000_000, // 40 shrimp/m² × 1,000,000 m²/km²
  
  // Growth and harvest parameters
  avgHarvestWeightG: 22, // grams per shrimp at harvest
  fcr: 1.5, // Feed Conversion Ratio (kg feed per kg biomass)
  cultureDays: 120, // Standard culture cycle duration
  
  // Aeration and equipment
  aerationHoursPerDay: 14, // Average aeration runtime
  hpPerKgBiomass: 450, // 1 HP required per 450 kg shrimp biomass
  hpToKw: 0.75, // Conversion factor from HP to kW
  
  // System overhead and losses
  electricityOverhead: 0.15, // 15% overhead for transmission losses
  
  // CO2 emission factors (kg CO2 per unit)
  CO2_FACTORS: {
    electricityGrid: 0.5, // kg CO2 per kWh (grid electricity)
    diesel: 2.68, // kg CO2 per liter of diesel
    gasoline: 2.31, // kg CO2 per liter of gasoline
    
    // Feed production emissions
    feedProduction: 1.5, // kg CO2 per kg of feed produced
    
    // Transport emissions (average)
    transportPerKm: 0.12, // kg CO2 per km for feed transport
  },
  
  // Performance thresholds
  PERFORMANCE_THRESHOLDS: {
    maxFarmSizeKm2: 10, // Maximum reasonable farm size
    minStockingDensity: 10, // Minimum viable stocking density
    maxStockingDensity: 100, // Maximum sustainable stocking density
    maxCultureDays: 180, // Maximum practical culture period
    minCultureDays: 60, // Minimum viable culture period
  },
  
  // UI Configuration
  UI_CONFIG: {
    debounceDelayMs: 500, // Debounce delay for form saves
    maxFileSizeMB: 5, // Maximum file upload size
    supportedImageFormats: ['image/jpeg', 'image/png', 'image/webp'],
    maxFeedItems: 10, // Maximum number of feed items allowed
  },
  
  // Calculation precision
  PRECISION: {
    decimals: 2, // Decimal places for calculations
    rounding: 'round', // Rounding method: 'round', 'floor', 'ceil'
  }
} as const;

export type EstimationConstants = typeof ESTIMATION_CONSTANTS;