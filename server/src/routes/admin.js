// AD Bites team endpoints (ADMIN_EMAILS, see utils/admin.js): review restaurant suggestions.
import { Router } from 'express';
import db from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../utils/admin.js';
import { priceTierFor } from '../constants.js';
import { validateRestaurantInput } from '../utils/restaurantInput.js';
import { nearestStop } from '../utils/geo.js';

const router = Router();
router.use(requireAuth, requireAdmin);

// Suggestions waiting for approval, oldest first, with who suggested them.
router.get('/restaurants/pending', async (_req, res) => {
  const rows = await db.all(
    `SELECT r.id, r.name, r.cuisine, r.lat, r.lng, r.avg_meal_price_aed, r.description, r.happy_hour_info,
            r.getting_there_note, r.created_at, s.name AS nearest_stop_name,
            u.name AS submitted_by_name, u.email AS submitted_by_email
       FROM restaurants r
       LEFT JOIN users u ON u.id = r.submitted_by
       LEFT JOIN shuttle_stops s ON s.id = r.nearest_shuttle_stop_id
      WHERE r.verified = 0
      ORDER BY r.created_at ASC`
  );
  res.json({ restaurants: rows.map((r) => ({ ...r, price_tier: priceTierFor(r.avg_meal_price_aed) })) });
});

router.post('/restaurants/:id/approve', async (req, res) => {
  const result = await db.run('UPDATE restaurants SET verified = 1 WHERE id = ? AND verified = 0', req.params.id);
  if (!result.changes) return res.status(404).json({ error: 'No pending suggestion with that id.' });
  res.json({ ok: true });
});

// Reject = delete. Only pending suggestions can be deleted here, never a live restaurant.
router.delete('/restaurants/:id', async (req, res) => {
  const result = await db.run('DELETE FROM restaurants WHERE id = ? AND verified = 0', req.params.id);
  if (!result.changes) return res.status(404).json({ error: 'No pending suggestion with that id.' });
  res.json({ ok: true });
});

// Edit any restaurant (live or pending). Same rules as a student suggestion. The shuttle stop is
// either one picked explicitly (nearest_shuttle_stop_id) or, when null/"auto", the nearest one.
router.put('/restaurants/:id', async (req, res) => {
  const existing = await db.get('SELECT id FROM restaurants WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Restaurant not found.' });

  const checked = await validateRestaurantInput(req.body, { excludeId: existing.id });
  if (checked.error) return res.status(checked.status ?? 400).json({ error: checked.error });
  const v = checked.value;

  const stops = await db.all('SELECT * FROM shuttle_stops');
  const requestedStop = req.body?.nearest_shuttle_stop_id;
  let stopId;
  if (requestedStop === null || requestedStop === undefined || requestedStop === '' || requestedStop === 'auto') {
    stopId = stops.length ? nearestStop(v.lat, v.lng, stops)?.id ?? null : null;
  } else {
    stopId = stops.find((s) => s.id === Number(requestedStop))?.id;
    if (!stopId) return res.status(400).json({ error: 'That shuttle stop doesn’t exist.' });
  }

  await db.run(
    `UPDATE restaurants
        SET name = ?, cuisine = ?, lat = ?, lng = ?, avg_meal_price_aed = ?, description = ?,
            happy_hour_info = ?, getting_there_note = ?, nearest_shuttle_stop_id = ?
      WHERE id = ?`,
    v.name, v.cuisine, v.lat, v.lng, v.avg_meal_price_aed, v.description,
    v.happy_hour_info, v.getting_there_note, stopId, existing.id
  );
  res.json({ ok: true });
});

// Remove a restaurant for good (e.g. it closed) together with its dishes, likes and tips. Foreign-key
// cascades aren't relied on (they're off on the Turso connection), so children are deleted explicitly.
router.delete('/restaurants/:id/remove', async (req, res) => {
  const existing = await db.get('SELECT id FROM restaurants WHERE id = ?', req.params.id);
  if (!existing) return res.status(404).json({ error: 'Restaurant not found.' });
  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM dish_likes WHERE dish_id IN (SELECT id FROM dishes WHERE restaurant_id = ?)', existing.id);
    await tx.run('DELETE FROM dishes WHERE restaurant_id = ?', existing.id);
    await tx.run('DELETE FROM reviews WHERE restaurant_id = ?', existing.id);
    await tx.run('DELETE FROM restaurants WHERE id = ?', existing.id);
  });
  res.json({ ok: true });
});

export default router;
