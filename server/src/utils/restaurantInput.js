// Validation shared by student suggestions (POST /api/restaurants) and admin edits
// (PUT /api/admin/restaurants/:id), so both follow the same rules.
import db from '../db/index.js';

// Generous box around Abu Dhabi emirate — catches swapped lat/lng and pins in the sea off Africa.
const ABU_DHABI_BOUNDS = { minLat: 22.5, maxLat: 25.5, minLng: 51.0, maxLng: 56.5 };

export function cleanText(value, max) {
  const s = String(value ?? '').trim().replace(/\s+/g, ' ');
  return s ? s.slice(0, max) : null;
}

/**
 * Returns { error } or { value } with the cleaned fields. `excludeId` skips the restaurant being
 * edited in the duplicate-name check.
 */
export async function validateRestaurantInput(body = {}, { excludeId = null } = {}) {
  const name = cleanText(body.name, 80);
  const cuisine = cleanText(body.cuisine, 50);
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const price = Number(body.avg_meal_price_aed);

  if (!name || !cuisine) return { error: 'Name and cuisine are required.' };
  if (
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    lat < ABU_DHABI_BOUNDS.minLat || lat > ABU_DHABI_BOUNDS.maxLat ||
    lng < ABU_DHABI_BOUNDS.minLng || lng > ABU_DHABI_BOUNDS.maxLng
  ) {
    return { error: 'Pick the restaurant’s location on the map (it must be in Abu Dhabi).' };
  }
  if (!Number.isFinite(price) || price <= 0 || price > 1000) {
    return { error: 'Average price per person must be between 1 and 1000 AED.' };
  }

  const duplicate = await db.get(
    'SELECT id, verified FROM restaurants WHERE lower(name) = lower(?) AND id IS NOT ?',
    name,
    excludeId
  );
  if (duplicate) {
    return {
      error: duplicate.verified
        ? 'A restaurant with that name is already on AD Bites.'
        : 'Someone already suggested a restaurant with that name — it’s waiting for approval.',
      status: 409,
    };
  }

  return {
    value: {
      name,
      cuisine,
      lat,
      lng,
      avg_meal_price_aed: price,
      description: cleanText(body.description, 300),
      happy_hour_info: cleanText(body.happy_hour_info, 120),
      getting_there_note: cleanText(body.getting_there_note, 120),
    },
  };
}
