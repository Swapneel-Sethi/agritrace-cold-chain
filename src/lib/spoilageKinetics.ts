/**
 * Perishable Crop Spoilage Kinetics Engine
 * Uses the Arrhenius Food Quality Degradation Model & Q10 temperature coefficient
 * to estimate real-time shelf life decay during reefer transit.
 */

export interface CropProfile {
  crop: string;
  optimalTempMin: number; // Celsius
  optimalTempMax: number;
  criticalTemp: number;   // Temperature where decay accelerates rapidly
  baseShelfLifeHours: number; // Shelf life at optimal 4°C
  q10Factor: number;      // Acceleration factor for every 10°C rise (typically 2.0 to 3.5 for fresh vegetables)
  standardPricePerKg: number; // INR
}

export const CROP_PROFILES: Record<string, CropProfile> = {
  "Tomatoes": {
    crop: "Tomatoes",
    optimalTempMin: 4.0,
    optimalTempMax: 7.0,
    criticalTemp: 12.0,
    baseShelfLifeHours: 168, // 7 days
    q10Factor: 2.5,
    standardPricePerKg: 38
  },
  "Alphonso Mangoes": {
    crop: "Alphonso Mangoes",
    optimalTempMin: 10.0,
    optimalTempMax: 13.0,
    criticalTemp: 18.0,
    baseShelfLifeHours: 240, // 10 days
    q10Factor: 2.8,
    standardPricePerKg: 180
  },
  "Strawberries": {
    crop: "Strawberries",
    optimalTempMin: 0.5,
    optimalTempMax: 2.5,
    criticalTemp: 6.0,
    baseShelfLifeHours: 96,  // 4 days
    q10Factor: 3.2,
    standardPricePerKg: 220
  },
  "Spinach & Leafy Greens": {
    crop: "Spinach & Leafy Greens",
    optimalTempMin: 1.0,
    optimalTempMax: 4.0,
    criticalTemp: 8.0,
    baseShelfLifeHours: 72,  // 3 days
    q10Factor: 3.4,
    standardPricePerKg: 45
  },
  "Bell Peppers / Capsicum": {
    crop: "Bell Peppers / Capsicum",
    optimalTempMin: 7.0,
    optimalTempMax: 10.0,
    criticalTemp: 14.0,
    baseShelfLifeHours: 192, // 8 days
    q10Factor: 2.2,
    standardPricePerKg: 65
  }
};

/**
 * Calculates the instantaneous decay rate relative to optimal temperature.
 * Relative Decay Rate = Q10 ^ ((CurrentTemp - OptimalTemp) / 10)
 */
export function calculateDecayMultiplier(cropName: string, currentTemp: number): number {
  const profile = CROP_PROFILES[cropName] || CROP_PROFILES["Tomatoes"];
  const avgOptimal = (profile.optimalTempMin + profile.optimalTempMax) / 2;
  
  if (currentTemp <= avgOptimal) {
    return 1.0;
  }
  
  const tempDiff = currentTemp - avgOptimal;
  return Math.pow(profile.q10Factor, tempDiff / 10);
}

/**
 * Calculates remaining shelf life in hours based on temperature history
 */
export function calculateRemainingShelfLife(
  cropName: string,
  hoursElapsed: number,
  currentTemp: number
): {
  remainingHours: number;
  initialHours: number;
  decayMultiplier: number;
  healthPercent: number;
  urgencyStatus: 'NOMINAL' | 'ELEVATED' | 'CRITICAL_SPOILAGE';
} {
  const profile = CROP_PROFILES[cropName] || CROP_PROFILES["Tomatoes"];
  const initialHours = profile.baseShelfLifeHours;
  const decayMultiplier = calculateDecayMultiplier(cropName, currentTemp);
  
  // Accelerated consumption of shelf life
  const effectiveHoursUsed = hoursElapsed * decayMultiplier;
  const rawRemaining = initialHours - effectiveHoursUsed;
  const remainingHours = Math.max(0, parseFloat((rawRemaining / decayMultiplier).toFixed(1)));
  
  const healthPercent = Math.max(0, Math.min(100, Math.round((remainingHours / initialHours) * 100)));
  
  let urgencyStatus: 'NOMINAL' | 'ELEVATED' | 'CRITICAL_SPOILAGE' = 'NOMINAL';
  if (currentTemp > profile.criticalTemp || healthPercent < 30 || remainingHours < 12) {
    urgencyStatus = 'CRITICAL_SPOILAGE';
  } else if (currentTemp > profile.optimalTempMax || healthPercent < 60) {
    urgencyStatus = 'ELEVATED';
  }

  return {
    remainingHours,
    initialHours,
    decayMultiplier: parseFloat(decayMultiplier.toFixed(2)),
    healthPercent,
    urgencyStatus
  };
}
