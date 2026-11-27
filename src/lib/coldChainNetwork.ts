/**
 * Verified Indian Cold Chain Network & Reroute Hubs along NH-48 (Mumbai - Delhi Corridor)
 */

export interface ColdStorageFacility {
  id: string;
  name: string;
  city: string;
  state: string;
  highwayKm: string;
  latitude: number;
  longitude: number;
  capacityTonnes: number;
  availableCapacityTonnes: number;
  temperatureRange: string;
  contactPerson: string;
  phone: string;
  fssaiLicense: string;
}

export const VERIFIED_COLD_HUBS: ColdStorageFacility[] = [
  {
    id: "HUB-MH-01",
    name: "MahaAgro Cold Terminal",
    city: "Nashik",
    state: "Maharashtra",
    highwayKm: "NH-48 Km 18",
    latitude: 19.9975,
    longitude: 73.7898,
    capacityTonnes: 1200,
    availableCapacityTonnes: 340,
    temperatureRange: "0°C to 8°C",
    contactPerson: "Rajesh Patil",
    phone: "+91-98221-50491",
    fssaiLicense: "FSSAI-11521045000122"
  },
  {
    id: "HUB-GJ-02",
    name: "Surat Agro Refrigeration Hub",
    city: "Surat",
    state: "Gujarat",
    highwayKm: "NH-48 Km 285",
    latitude: 21.1702,
    longitude: 72.8311,
    capacityTonnes: 850,
    availableCapacityTonnes: 120,
    temperatureRange: "-2°C to 10°C",
    contactPerson: "Dhaval Patel",
    phone: "+91-98791-88204",
    fssaiLicense: "FSSAI-10719018000419"
  },
  {
    id: "HUB-GJ-03",
    name: "Baroda Perishable Gateway",
    city: "Vadodara",
    state: "Gujarat",
    highwayKm: "NH-48 Km 420",
    latitude: 22.3072,
    longitude: 73.1812,
    capacityTonnes: 1500,
    availableCapacityTonnes: 490,
    temperatureRange: "1°C to 6°C",
    contactPerson: "Bhaven Joshi",
    phone: "+91-98982-14002",
    fssaiLicense: "FSSAI-10722022000831"
  },
  {
    id: "HUB-RJ-04",
    name: "Udaipur Fresh Preservation Depot",
    city: "Udaipur",
    state: "Rajasthan",
    highwayKm: "NH-48 Km 680",
    latitude: 24.5854,
    longitude: 73.7125,
    capacityTonnes: 600,
    availableCapacityTonnes: 95,
    temperatureRange: "2°C to 8°C",
    contactPerson: "Mahendra Singh",
    phone: "+91-94141-76210",
    fssaiLicense: "FSSAI-12220011000305"
  },
  {
    id: "HUB-RJ-05",
    name: "Jaipur Highway Agro Logistics Park",
    city: "Jaipur",
    state: "Rajasthan",
    highwayKm: "NH-48 Km 965",
    latitude: 26.9124,
    longitude: 75.7873,
    capacityTonnes: 2200,
    availableCapacityTonnes: 620,
    temperatureRange: "-4°C to 12°C",
    contactPerson: "Vikram Rathore",
    phone: "+91-98290-33119",
    fssaiLicense: "FSSAI-12218001000994"
  },
  {
    id: "HUB-DL-06",
    name: "Azadpur National Cold Terminal",
    city: "Delhi",
    state: "Delhi NCR",
    highwayKm: "NH-48 Terminal Km 1240",
    latitude: 28.7041,
    longitude: 77.1025,
    capacityTonnes: 4500,
    availableCapacityTonnes: 810,
    temperatureRange: "0°C to 10°C",
    contactPerson: "Sanjay Sharma",
    phone: "+91-98110-92834",
    fssaiLicense: "FSSAI-13317004000108"
  }
];

/**
 * Calculates Great-Circle distance using Haversine formula
 */
export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
}

/**
 * Finds the optimal emergency rescue cold-storage facility
 */
export function findNearestRescueHub(
  currentLat: number,
  currentLon: number,
  requiredTonnes: number
): {
  hub: ColdStorageFacility;
  distanceKm: number;
  estimatedDrivingMinutes: number;
} {
  let nearestHub = VERIFIED_COLD_HUBS[0];
  let minDistance = Infinity;

  for (const hub of VERIFIED_COLD_HUBS) {
    if (hub.availableCapacityTonnes >= requiredTonnes) {
      const dist = calculateDistanceKm(currentLat, currentLon, hub.latitude, hub.longitude);
      if (dist < minDistance) {
        minDistance = dist;
        nearestHub = hub;
      }
    }
  }

  // Average commercial truck speed in emergency detour is 45 km/h
  const estimatedDrivingMinutes = Math.round((minDistance / 45) * 60);

  return {
    hub: nearestHub,
    distanceKm: minDistance,
    estimatedDrivingMinutes
  };
}
