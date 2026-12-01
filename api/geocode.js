// Admin-only Google proxy (used by admin tools). Not open to the public, so nobody can run up the Maps bill.
//   /api/geocode?address=...                         -> Geocoding
//   /api/geocode?nearby=1&lat=..&lng=..&radius=..&type=..  -> Places nearby search (Discover Local tool)
//   /api/geocode?search=taco+truck+fresno[&pagetoken=..]   -> Places text search (Google truck finder)
//   /api/geocode?find=Tacos+El+Nene+Fresno                  -> best matching place for a truck name
//   /api/geocode?details=PLACE_ID                            -> hours, location, phone for one place
const { isAdmin, ownerFromRequest } = require('./_lib/admin-auth');

// Signed-in vendors (owners) may use plain address lookup only, for setting their usual spot.
module.exports = async (req, res) => {
  const admin = isAdmin(req);
  if (!admin) {
    const onlyAddress = req.query.address && !req.query.nearby && !req.query.find && !req.query.details && !req.query.search && !req.query.pagetoken;
    if (!onlyAddress || !((await ownerFromRequest(req)).length)) return res.status(401).json({ error: 'Not signed in' });
  }
  const key = process.env.GOOGLE_MAPS_API_KEY;
  try {
    if (req.query.nearby) {
      const { lat, lng, radius, type } = req.query;
      const la = Number(lat), ln = Number(lng), rad = Math.min(Number(radius) || 5000, 50000);
      if (!Number.isFinite(la) || !Number.isFinite(ln)) return res.status(400).json({ error: 'lat and lng are required' });
      const t = /^[a-z_]+$/.test(type || '') ? type : 'restaurant';
      const r = await fetch(`https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${la},${ln}&radius=${rad}&type=${t}&key=${key}`);
      return res.status(200).json(await r.json());
    }
    if (req.query.find) {
      const q = String(req.query.find).slice(0, 160);
      const r = await fetch(`https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${encodeURIComponent(q)}&inputtype=textquery&fields=place_id,name,formatted_address&locationbias=circle:60000@36.78,-119.75&key=${key}`);
      return res.status(200).json(await r.json());
    }
    if (req.query.details) {
      const id = String(req.query.details);
      if (!/^[A-Za-z0-9_-]{10,300}$/.test(id)) return res.status(400).json({ error: 'Bad place id' });
      const r = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?place_id=${id}&fields=place_id,name,formatted_address,geometry/location,opening_hours/periods,business_status,formatted_phone_number&key=${key}`);
      return res.status(200).json(await r.json());
    }
    if (req.query.search || req.query.pagetoken) {
      const q = String(req.query.search || '').slice(0, 120);
      const tok = String(req.query.pagetoken || '');
      const url = tok
        ? `https://maps.googleapis.com/maps/api/place/textsearch/json?pagetoken=${encodeURIComponent(tok)}&key=${key}`
        : `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(q)}&location=36.78,-119.75&radius=40000&key=${key}`;
      const r = await fetch(url);
      return res.status(200).json(await r.json());
    }
    const { address } = req.query;
    if (!address) return res.status(400).json({ error: 'address is required' });
    const r = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${key}`);
    return res.status(200).json(await r.json());
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
