/* Indian cities and states for ad and tournament reach (1.15.0).
   An academy's place is free text ("Kharghar, Navi Mumbai"); placeOf() finds the city, state and a rough centre point.
   Coordinates are approximate city centres, good enough for "within 25 km". */
'use strict';
const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
// [city, state, lat, lng, aliases (localities that belong to the city)]
const CITIES = [
  ['Mumbai', 'Maharashtra', 19.076, 72.8777, ['bombay', 'andheri', 'bandra', 'borivali', 'dadar', 'goregaon', 'malad', 'kandivali', 'powai', 'chembur', 'ghatkopar', 'mulund', 'kurla', 'santacruz', 'juhu', 'worli', 'colaba', 'vile parle', 'bhandup', 'vikhroli', 'dahisar', 'lower parel', 'matunga', 'sion', 'wadala']],
  ['Navi Mumbai', 'Maharashtra', 19.033, 73.0297, ['vashi', 'nerul', 'seawoods', 'belapur', 'cbd belapur', 'kharghar', 'kamothe', 'kalamboli', 'ulwe', 'sanpada', 'airoli', 'ghansoli', 'koparkhairane', 'kopar khairane', 'turbhe', 'juinagar', 'taloja', 'rabale', 'dronagiri']],
  ['Thane', 'Maharashtra', 19.2183, 72.9781, ['ghodbunder', 'majiwada', 'kalwa', 'mumbra', 'kasarvadavali', 'manpada', 'hiranandani estate', 'wagle estate', 'kolshet']],
  ['Panvel', 'Maharashtra', 18.9894, 73.1175, ['new panvel', 'karanjade', 'khanda colony']],
  ['Kalyan', 'Maharashtra', 19.2437, 73.1355, ['kalyan west', 'kalyan east']], ['Dombivli', 'Maharashtra', 19.2183, 73.0868, []], ['Bhiwandi', 'Maharashtra', 19.2813, 73.0483, []], ['Ulhasnagar', 'Maharashtra', 19.2215, 73.1645, []], ['Badlapur', 'Maharashtra', 19.1551, 73.2646, []], ['Ambernath', 'Maharashtra', 19.2094, 73.186, []],
  ['Vasai-Virar', 'Maharashtra', 19.391, 72.8397, ['vasai', 'virar', 'nalasopara']], ['Mira-Bhayandar', 'Maharashtra', 19.2952, 72.8544, ['mira road', 'bhayandar']], ['Palghar', 'Maharashtra', 19.6967, 72.7699, []], ['Alibag', 'Maharashtra', 18.6414, 72.8722, []], ['Lonavala', 'Maharashtra', 18.7546, 73.4062, []],
  ['Pune', 'Maharashtra', 18.5204, 73.8567, ['pimpri', 'chinchwad', 'hinjewadi', 'wakad', 'baner', 'aundh', 'kothrud', 'hadapsar', 'kharadi', 'viman nagar', 'wagholi', 'pcmc']], ['Nashik', 'Maharashtra', 19.9975, 73.7898, []], ['Nagpur', 'Maharashtra', 21.1458, 79.0882, []], ['Aurangabad', 'Maharashtra', 19.8762, 75.3433, ['chhatrapati sambhajinagar']], ['Kolhapur', 'Maharashtra', 16.705, 74.2433, []], ['Solapur', 'Maharashtra', 17.6599, 75.9064, []], ['Satara', 'Maharashtra', 17.6805, 74.0183, []], ['Sangli', 'Maharashtra', 16.8524, 74.5815, []], ['Amravati', 'Maharashtra', 20.9374, 77.7796, []], ['Ratnagiri', 'Maharashtra', 16.9902, 73.312, []],
  ['Delhi', 'Delhi', 28.6139, 77.209, ['new delhi', 'dwarka', 'rohini', 'saket', 'janakpuri', 'pitampura', 'vasant kunj', 'lajpat nagar']], ['Gurugram', 'Haryana', 28.4595, 77.0266, ['gurgaon']], ['Noida', 'Uttar Pradesh', 28.5355, 77.391, ['greater noida']], ['Ghaziabad', 'Uttar Pradesh', 28.6692, 77.4538, []], ['Faridabad', 'Haryana', 28.4089, 77.3178, []],
  ['Bengaluru', 'Karnataka', 12.9716, 77.5946, ['bangalore', 'whitefield', 'koramangala', 'indiranagar', 'jayanagar', 'hsr layout', 'electronic city', 'yelahanka', 'marathahalli', 'jp nagar']], ['Mysuru', 'Karnataka', 12.2958, 76.6394, ['mysore']], ['Mangaluru', 'Karnataka', 12.9141, 74.856, ['mangalore']], ['Hubballi', 'Karnataka', 15.3647, 75.124, ['hubli', 'dharwad']], ['Belagavi', 'Karnataka', 15.8497, 74.4977, ['belgaum']],
  ['Chennai', 'Tamil Nadu', 13.0827, 80.2707, ['madras', 'adyar', 'anna nagar', 'velachery', 'tambaram', 'omr']], ['Coimbatore', 'Tamil Nadu', 11.0168, 76.9558, []], ['Madurai', 'Tamil Nadu', 9.9252, 78.1198, []], ['Tiruchirappalli', 'Tamil Nadu', 10.7905, 78.7047, ['trichy']], ['Salem', 'Tamil Nadu', 11.6643, 78.146, []],
  ['Hyderabad', 'Telangana', 17.385, 78.4867, ['secunderabad', 'gachibowli', 'hitech city', 'kondapur', 'madhapur', 'kukatpally', 'banjara hills']], ['Warangal', 'Telangana', 17.9689, 79.5941, []],
  ['Visakhapatnam', 'Andhra Pradesh', 17.6868, 83.2185, ['vizag']], ['Vijayawada', 'Andhra Pradesh', 16.5062, 80.648, []], ['Guntur', 'Andhra Pradesh', 16.3067, 80.4365, []], ['Tirupati', 'Andhra Pradesh', 13.6288, 79.4192, []],
  ['Kolkata', 'West Bengal', 22.5726, 88.3639, ['calcutta', 'salt lake', 'howrah', 'new town', 'rajarhat']], ['Siliguri', 'West Bengal', 26.7271, 88.3953, []], ['Durgapur', 'West Bengal', 23.5204, 87.3119, []],
  ['Ahmedabad', 'Gujarat', 23.0225, 72.5714, ['gandhinagar']], ['Surat', 'Gujarat', 21.1702, 72.8311, []], ['Vadodara', 'Gujarat', 22.3072, 73.1812, ['baroda']], ['Rajkot', 'Gujarat', 22.3039, 70.8022, []], ['Bhavnagar', 'Gujarat', 21.7645, 72.1519, []],
  ['Jaipur', 'Rajasthan', 26.9124, 75.7873, []], ['Jodhpur', 'Rajasthan', 26.2389, 73.0243, []], ['Udaipur', 'Rajasthan', 24.5854, 73.7125, []], ['Kota', 'Rajasthan', 25.2138, 75.8648, []], ['Ajmer', 'Rajasthan', 26.4499, 74.6399, []],
  ['Lucknow', 'Uttar Pradesh', 26.8467, 80.9462, []], ['Kanpur', 'Uttar Pradesh', 26.4499, 80.3319, []], ['Varanasi', 'Uttar Pradesh', 25.3176, 82.9739, []], ['Agra', 'Uttar Pradesh', 27.1767, 78.0081, []], ['Prayagraj', 'Uttar Pradesh', 25.4358, 81.8463, ['allahabad']], ['Meerut', 'Uttar Pradesh', 28.9845, 77.7064, []],
  ['Chandigarh', 'Chandigarh', 30.7333, 76.7794, ['mohali', 'panchkula']], ['Ludhiana', 'Punjab', 30.901, 75.8573, []], ['Amritsar', 'Punjab', 31.634, 74.8723, []], ['Jalandhar', 'Punjab', 31.326, 75.5762, []], ['Patiala', 'Punjab', 30.3398, 76.3869, []],
  ['Dehradun', 'Uttarakhand', 30.3165, 78.0322, []], ['Shimla', 'Himachal Pradesh', 31.1048, 77.1734, []], ['Jammu', 'Jammu and Kashmir', 32.7266, 74.857, []], ['Srinagar', 'Jammu and Kashmir', 34.0837, 74.7973, []],
  ['Bhopal', 'Madhya Pradesh', 23.2599, 77.4126, []], ['Indore', 'Madhya Pradesh', 22.7196, 75.8577, []], ['Gwalior', 'Madhya Pradesh', 26.2183, 78.1828, []], ['Jabalpur', 'Madhya Pradesh', 23.1815, 79.9864, []],
  ['Raipur', 'Chhattisgarh', 21.2514, 81.6296, []], ['Patna', 'Bihar', 25.5941, 85.1376, []], ['Ranchi', 'Jharkhand', 23.3441, 85.3096, []], ['Jamshedpur', 'Jharkhand', 22.8046, 86.2029, []], ['Bhubaneswar', 'Odisha', 20.2961, 85.8245, []], ['Cuttack', 'Odisha', 20.4625, 85.8828, []],
  ['Guwahati', 'Assam', 26.1445, 91.7362, []], ['Shillong', 'Meghalaya', 25.5788, 91.8933, []], ['Imphal', 'Manipur', 24.817, 93.9368, []], ['Aizawl', 'Mizoram', 23.7271, 92.7176, []], ['Agartala', 'Tripura', 23.8315, 91.2868, []], ['Gangtok', 'Sikkim', 27.3389, 88.6065, []],
  ['Kochi', 'Kerala', 9.9312, 76.2673, ['cochin', 'ernakulam']], ['Thiruvananthapuram', 'Kerala', 8.5241, 76.9366, ['trivandrum']], ['Kozhikode', 'Kerala', 11.2588, 75.7804, ['calicut']], ['Thrissur', 'Kerala', 10.5276, 76.2144, []],
  ['Panaji', 'Goa', 15.4909, 73.8278, ['margao', 'vasco', 'mapusa', 'goa']], ['Puducherry', 'Puducherry', 11.9416, 79.8083, ['pondicherry']]
];
const norm = s => String(s || '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
const BY = Object.create(null); CITIES.forEach(c => { BY[norm(c[0])] = c; });
const cityList = () => CITIES.map(c => ({ city: c[0], state: c[1] }));
const cityOf = name => BY[norm(name)] || null;
// free text -> { city, state, lat, lng } (longest name or locality that appears in the text wins)
function placeOf(text) {
  const t = ' ' + norm(text) + ' '; if (t.trim() === '') return null; let best = null, len = 0;
  CITIES.forEach(c => [c[0]].concat(c[4]).forEach(n => { const k = norm(n); if (k.length > len && t.includes(' ' + k + ' ')) { best = c; len = k.length; } }));
  if (!best) { const st = STATES.find(s => t.includes(' ' + norm(s) + ' ')); return st ? { city: '', state: st, lat: null, lng: null } : null; }
  return { city: best[0], state: best[1], lat: best[2], lng: best[3] };
}
const km = (a, b) => { if (!a || !b || a.lat == null || b.lat == null) return null; const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lng - a.lng);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return Math.round(2 * R * Math.asin(Math.sqrt(h))); };
module.exports = { STATES, CITIES, cityList, cityOf, placeOf, km };
