/* Veyra Academy — shared business logic.
   Runs on the server (Node) and in the browser demo. Every change to an academy goes through C.act(),
   every screen is drawn from C.boot(). That is what keeps the admin, manager, coach and parent apps in step. */
(function (root) {
'use strict';
const C = {};
const DAY = 864e5, IST = 19800000;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const DOWL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const pad = n => String(n).padStart(2, '0');

/* ---------- time (India) ---------- */
const T = C.T = {
  date: t => new Date((t == null ? Date.now() : t) + IST).toISOString().slice(0, 10),
  clock: t => { const d = new Date((t == null ? Date.now() : t) + IST); let h = d.getUTCHours(); const m = d.getUTCMinutes(), ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${pad(m)} ${ap}`; },
  dow: iso => new Date(iso + 'T00:00:00Z').getUTCDay(),
  add: (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10),
  addMonth: (m, n) => { let [y, mo] = m.split('-').map(Number); mo += n; while (mo > 12) { mo -= 12; y++; } while (mo < 1) { mo += 12; y--; } return `${y}-${pad(mo)}`; },
  short: iso => { const [, m, d] = iso.split('-'); return `${+d} ${MON[+m - 1]}`; },
  dayShort: iso => `${DOW[T.dow(iso)]} ${T.short(iso)}`,
  long: iso => { const [, m, d] = iso.split('-'); return `${DOWL[T.dow(iso)]}, ${+d} ${MONL[+m - 1]}`; },
  full: iso => { const [y, m, d] = iso.split('-'); return `${+d} ${MON[+m - 1]} ${y}`; },
  monthName: m => { const [y, mo] = m.split('-'); return `${MONL[+mo - 1]} ${y}`; },
  monthShort: m => MON[+m.split('-')[1] - 1],
  monthOnly: m => MONL[+m.split('-')[1] - 1],
  days: m => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).getUTCDate(); },
  t12: hhmm => { if (!hhmm) return ''; let [h, m] = hhmm.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${pad(m)} ${ap}`; },
  ago: (t, now) => { const s = Math.max(0, (now - t) / 1000); if (s < 60) return 'Just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (T.date(t) === T.date(now)) return 'Today, ' + T.clock(t); if (T.date(t) === T.add(T.date(now), -1)) return 'Yesterday, ' + T.clock(t); return T.short(T.date(t)); }
};
C.MON = MON; C.DOW = DOW;
C.daysText = days => { const s = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); if (s.join() === '1,2,3,4,5') return 'Mon to Fri'; if (s.join() === '1,2,3,4,5,6') return 'Mon to Sat'; return s.map(d => DOW[d]).join(' · '); };
C.id = p => p + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7);

C.SKILLS = ['Passing', 'Dribbling', 'Shooting', 'First touch', 'Fitness', 'Teamwork'];
C.DOCS = [['birth', 'Birth certificate'], ['photo', 'Photo'], ['medical', 'Medical form'], ['consent', 'Parent consent']];
/* details a family still has to give the academy (1.18.0). Imports and quick adds often leave these empty. */
C.MISS = [['parent', 'Parent name'], ['email', 'Parent email'], ['phone', 'Parent WhatsApp number'], ['dob', 'Date of birth'], ['emerg', 'Emergency contact']];
C.missingOf = p => { const m = [], n = String(p.parentName || '').trim(), md = p.med || {};
  const adult = p.dob && (Date.now() - Date.parse(p.dob)) / (365.25 * 864e5) >= 18; /* 1.20.2: adult players don't need a parent name */
  if (!adult && (!n || /^(parent|guardian|-|na|n\/a)$/i.test(n))) m.push('parent'); if (!p.parentEmail) m.push('email'); if (!String(p.parentPhone || '').replace(/\D/g, '')) m.push('phone');
  if (!p.dob) m.push('dob'); if (!md.ename || !md.ephone) m.push('emerg'); return m; };
C.MISS_SHORT = { parent: 'parent name', email: 'parent email', phone: 'WhatsApp number', dob: 'date of birth', emerg: 'emergency contact' };
C.missText = keys => { const l = keys.map(k => C.MISS_SHORT[k] || k); return l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || ''; };
C.missAllMsg = (acName, link) => `Hi, this is ${acName}. We are missing a few details for some players, like the emergency contact or date of birth.\n\nPlease check here (1 minute, no login needed). Type your WhatsApp number and your child's first name, and fill in only what is asked:\n${link}\n\nThank you!`;
C.missMsg = (acName, p, link) => `Hi${C.missingOf(p).includes('parent') ? '' : ' ' + String(p.parentName).split(' ')[0]}, this is ${acName}. We are missing a few details for ${p.name}: ${C.missText(C.missingOf(p))}.\n\nPlease fill them here (1 minute, no login needed):\n${link}\n\nThank you!`;
C.TINTS = ['blue', 'green', 'red', 'lime', 'slate'];
C.DRILLS = [
  ['Dynamic warm-up', 'Warm-up', 10], ['Rondo 4 v 1', 'Passing', 12], ['Cone dribble slalom', 'Dribbling', 10], ['1 v 1 to small goals', 'Attacking', 15],
  ['Finishing from cut-backs', 'Shooting', 15], ['Shadow defending', 'Defending', 10], ['Small-sided game 5 v 5', 'Game', 25], ['Agility ladder', 'Fitness', 8],
  ['Rondo 5 v 2 transition', 'Passing', 15], ['Passing gates in pairs', 'Passing', 10], ['Headers and volleys', 'Shooting', 10], ['Goalkeeper handling', 'Goalkeeping', 15]
];

/* ---------- new academy ---------- */
/* ---------- sports: each academy picks one; skills, drills and kit words follow it ---------- */
const D_ = (...a) => a;
C.SPORTS = {
  football: { name: 'Football', skills: ['Passing', 'Dribbling', 'Shooting', 'First touch', 'Fitness', 'Teamwork'], drills: C.DRILLS, ball: 'Footballs, size 4' },
  cricket: { name: 'Cricket', skills: ['Batting', 'Bowling', 'Fielding', 'Catching', 'Fitness', 'Teamwork'], ball: 'Cricket balls', drills: [D_('Dynamic warm-up', 'Warm-up', 10), D_('Throwdowns: front-foot drives', 'Batting', 15), D_('Net session', 'Batting', 25), D_('Spot bowling to cones', 'Bowling', 15), D_('Run-up and action work', 'Bowling', 10), D_('High catches', 'Fielding', 10), D_('Ground fielding and throw', 'Fielding', 12), D_('Running between wickets', 'Batting', 8), D_('Slip catching', 'Fielding', 10), D_('Wicket-keeping basics', 'Keeping', 12), D_('Match simulation', 'Game', 30), D_('Agility ladder', 'Fitness', 8)] },
  badminton: { name: 'Badminton', skills: ['Footwork', 'Serve', 'Smash', 'Net play', 'Fitness', 'Game sense'], ball: 'Shuttlecocks', drills: [D_('Skipping warm-up', 'Warm-up', 8), D_('Six-corner footwork', 'Footwork', 12), D_('Short and long serves', 'Serve', 10), D_('Clear and drop rally', 'Strokes', 15), D_('Smash and defend', 'Smash', 12), D_('Net kills and lifts', 'Net play', 10), D_('Multi-shuttle feeding', 'Strokes', 15), D_('Doubles rotation', 'Game', 15), D_('Singles practice game', 'Game', 20), D_('Agility ladder', 'Fitness', 8)] },
  tennis: { name: 'Tennis', skills: ['Forehand', 'Backhand', 'Serve', 'Volley', 'Footwork', 'Fitness'], ball: 'Tennis balls', drills: [D_('Mini tennis warm-up', 'Warm-up', 10), D_('Cross-court forehands', 'Forehand', 15), D_('Down-the-line backhands', 'Backhand', 15), D_('Serve targets', 'Serve', 12), D_('Volley at the net', 'Volley', 10), D_('Split-step footwork', 'Footwork', 8), D_('Approach and finish', 'Game', 15), D_('Practice sets', 'Game', 30)] },
  basketball: { name: 'Basketball', skills: ['Dribbling', 'Shooting', 'Passing', 'Defence', 'Fitness', 'Teamwork'], ball: 'Basketballs, size 6', drills: [D_('Dynamic warm-up', 'Warm-up', 10), D_('Two-ball dribbling', 'Dribbling', 10), D_('Form shooting', 'Shooting', 12), D_('Layup lines', 'Shooting', 10), D_('Chest and bounce passes', 'Passing', 8), D_('Defensive slides', 'Defence', 10), D_('3 v 3 half court', 'Game', 20), D_('Free throws', 'Shooting', 10)] },
  swimming: { name: 'Swimming', skills: ['Freestyle', 'Backstroke', 'Breaststroke', 'Butterfly', 'Starts and turns', 'Endurance'], ball: 'Kickboards', drills: [D_('Easy warm-up swim', 'Warm-up', 10), D_('Kick with board', 'Kick', 10), D_('Catch-up freestyle', 'Freestyle', 12), D_('Backstroke rotation', 'Backstroke', 10), D_('Breaststroke timing', 'Breaststroke', 12), D_('Butterfly kick', 'Butterfly', 8), D_('Dive starts', 'Starts', 10), D_('Flip turns', 'Turns', 10), D_('Interval sets', 'Endurance', 20), D_('Cool-down swim', 'Cool-down', 5)] },
  skating: { name: 'Skating', skills: ['Balance', 'Stride', 'Turns', 'Stopping', 'Speed', 'Confidence'], ball: 'Cones', drills: [D_('Stretch and balance', 'Warm-up', 8), D_('Duck walk and glide', 'Stride', 10), D_('T-stop and plough stop', 'Stopping', 10), D_('Crossovers on the circle', 'Turns', 12), D_('Cone slalom', 'Turns', 10), D_('Speed laps', 'Speed', 12), D_('Relay game', 'Game', 15)] },
  athletics: { name: 'Athletics', skills: ['Sprint start', 'Speed', 'Endurance', 'Jumps', 'Throws', 'Technique'], ball: 'Hurdles', drills: [D_('Dynamic warm-up', 'Warm-up', 10), D_('A-skips and B-skips', 'Technique', 8), D_('Block starts', 'Sprint', 12), D_('Flying 30 m', 'Speed', 10), D_('Hurdle mobility', 'Technique', 10), D_('Long jump approach', 'Jumps', 15), D_('Shot put basics', 'Throws', 12), D_('Tempo runs', 'Endurance', 20)] },
  martial: { name: 'Karate / martial arts', skills: ['Technique', 'Forms', 'Sparring', 'Flexibility', 'Fitness', 'Discipline'], ball: 'Kick pads', drills: [D_('Warm-up and stretching', 'Warm-up', 10), D_('Basic stances and blocks', 'Technique', 12), D_('Kicks on pads', 'Technique', 12), D_('Forms practice', 'Forms', 15), D_('Controlled sparring', 'Sparring', 15), D_('Flexibility routine', 'Flexibility', 10), D_('Conditioning circuit', 'Fitness', 10)] },
  tabletennis: { name: 'Table tennis', skills: ['Forehand', 'Backhand', 'Serve', 'Footwork', 'Spin', 'Game sense'], ball: 'Table tennis balls', drills: [D_('Shadow footwork warm-up', 'Warm-up', 8), D_('Forehand counter-hit', 'Forehand', 12), D_('Backhand push', 'Backhand', 10), D_('Serve and receive', 'Serve', 12), D_('Topspin against block', 'Spin', 15), D_('Falkenberg footwork', 'Footwork', 12), D_('Multiball feeding', 'Strokes', 15), D_('Practice games to 11', 'Game', 20)] },
  volleyball: { name: 'Volleyball', skills: ['Serve', 'Passing', 'Setting', 'Spiking', 'Blocking', 'Teamwork'], ball: 'Volleyballs', drills: [D_('Dynamic warm-up', 'Warm-up', 10), D_('Forearm passing in pairs', 'Passing', 12), D_('Overhead setting', 'Setting', 10), D_('Serve to zones', 'Serve', 12), D_('Approach and spike', 'Spiking', 15), D_('Block footwork at the net', 'Blocking', 10), D_('Serve receive 3 v 3', 'Game', 15), D_('6 v 6 practice game', 'Game', 25)] },
  hockey: { name: 'Hockey', skills: ['Dribbling', 'Passing', 'Push and hit', 'Tackling', 'Fitness', 'Teamwork'], ball: 'Hockey balls', drills: [D_('Dynamic warm-up', 'Warm-up', 10), D_('Indian dribble through cones', 'Dribbling', 10), D_('Push pass in pairs', 'Passing', 10), D_('Hit and receive', 'Passing', 12), D_('Jab and block tackle', 'Tackling', 10), D_('Penalty corner routine', 'Set pieces', 15), D_('Small-sided game 4 v 4', 'Game', 20), D_('Goalkeeper drills', 'Goalkeeping', 12)] },
  kabaddi: { name: 'Kabaddi', skills: ['Raiding', 'Tackling', 'Footwork', 'Breath hold', 'Fitness', 'Teamwork'], ball: 'Kabaddi mats', drills: [D_('Warm-up and stretching', 'Warm-up', 10), D_('Raider footwork ladder', 'Footwork', 10), D_('Toe touch and bonus line', 'Raiding', 12), D_('Ankle hold tackle', 'Tackling', 12), D_('Chain tackle in pairs', 'Tackling', 12), D_('Cant and breath practice', 'Breath hold', 8), D_('Strength circuit', 'Fitness', 12), D_('Practice match', 'Game', 20)] },
  khokho: { name: 'Kho-kho', skills: ['Chasing', 'Dodging', 'Pole dive', 'Speed', 'Fitness', 'Teamwork'], ball: 'Kho-kho poles', drills: [D_('Warm-up runs', 'Warm-up', 10), D_('Sit, rise and give kho', 'Chasing', 10), D_('Zig-zag dodging', 'Dodging', 12), D_('Pole turn and dive', 'Pole dive', 10), D_('Chain running', 'Dodging', 12), D_('Sprint relays', 'Speed', 10), D_('Practice match', 'Game', 20)] },
  gymnastics: { name: 'Gymnastics', skills: ['Flexibility', 'Strength', 'Balance', 'Tumbling', 'Apparatus', 'Form'], ball: 'Gym mats', drills: [D_('Warm-up and stretch', 'Warm-up', 10), D_('Forward and backward rolls', 'Tumbling', 10), D_('Cartwheel and round-off', 'Tumbling', 12), D_('Handstand holds', 'Strength', 10), D_('Balance beam walks', 'Balance', 12), D_('Vault run-up', 'Apparatus', 12), D_('Bar swings', 'Apparatus', 12), D_('Routine practice', 'Performance', 15)] },
  taekwondo: { name: 'Taekwondo', skills: ['Kicks', 'Poomsae', 'Sparring', 'Flexibility', 'Fitness', 'Discipline'], ball: 'Kick targets', drills: [D_('Warm-up and stretching', 'Warm-up', 10), D_('Front and round kicks on targets', 'Kicks', 12), D_('Back and spinning kicks', 'Kicks', 12), D_('Poomsae practice', 'Poomsae', 15), D_('Step sparring', 'Sparring', 12), D_('Flexibility routine', 'Flexibility', 10), D_('Conditioning circuit', 'Fitness', 10)] },
  boxing: { name: 'Boxing', skills: ['Stance', 'Jab and cross', 'Defence', 'Footwork', 'Fitness', 'Ring sense'], ball: 'Boxing gloves', drills: [D_('Skipping warm-up', 'Warm-up', 8), D_('Shadow boxing', 'Technique', 8), D_('Pad work combinations', 'Technique', 15), D_('Heavy bag rounds', 'Power', 12), D_('Slip and roll', 'Defence', 10), D_('Footwork ladder', 'Footwork', 8), D_('Controlled sparring', 'Sparring', 12), D_('Core circuit', 'Fitness', 10)] },
  wrestling: { name: 'Wrestling', skills: ['Stance', 'Takedowns', 'Defence', 'Mat work', 'Strength', 'Fitness'], ball: 'Wrestling mats', drills: [D_('Warm-up and rolls', 'Warm-up', 10), D_('Stance and motion', 'Technique', 10), D_('Single and double leg takedowns', 'Takedowns', 15), D_('Sprawl defence', 'Defence', 10), D_('Bottom escapes', 'Mat work', 12), D_('Gut wrench and turns', 'Mat work', 12), D_('Live wrestling', 'Sparring', 15), D_('Rope climb and strength', 'Strength', 10)] },
  archery: { name: 'Archery', skills: ['Stance', 'Draw', 'Anchor', 'Release', 'Aim', 'Focus'], ball: 'Target faces', drills: [D_('Band warm-up', 'Warm-up', 8), D_('Stance and posture', 'Technique', 10), D_('Blank bale shooting', 'Technique', 15), D_('Draw and anchor', 'Technique', 12), D_('Release and follow-through', 'Release', 12), D_('Ends at 10 m', 'Scoring', 20), D_('Scoring round', 'Game', 25)] },
  shooting: { name: 'Shooting', skills: ['Stance', 'Hold', 'Aim', 'Trigger control', 'Breathing', 'Focus'], ball: 'Targets and pellets', drills: [D_('Safety briefing', 'Safety', 5), D_('Dry firing', 'Technique', 15), D_('Hold and balance', 'Technique', 10), D_('Breathing routine', 'Focus', 8), D_('Trigger control', 'Technique', 12), D_('10-shot series', 'Scoring', 20), D_('Match simulation', 'Game', 30)] },
  chess: { name: 'Chess', skills: ['Openings', 'Tactics', 'Endgames', 'Calculation', 'Time use', 'Focus'], ball: 'Chess sets and clocks', drills: [D_('Puzzle warm-up', 'Warm-up', 10), D_('Opening principles', 'Openings', 15), D_('Tactics: forks and pins', 'Tactics', 20), D_('King and pawn endgames', 'Endgames', 15), D_('Mate in two puzzles', 'Tactics', 10), D_('Game review', 'Analysis', 20), D_('Rapid games with clock', 'Game', 30)] },
  futsal: { name: 'Futsal', skills: ['Sole control', 'Passing', 'Shooting', '1 v 1', 'Rotation', 'Fitness'], ball: 'Futsal balls, size 4 (low bounce)', drills: [D_('Dynamic warm-up', 'Warm-up', 10), D_('Sole roll and drag', 'Control', 10), D_('Rondo 4 v 1 in a small box', 'Passing', 12), D_('Toe-poke finishing', 'Shooting', 12), D_('1 v 1 in the channel', 'Attacking', 12), D_('3-1 rotation pattern', 'Rotation', 15), D_('Goalkeeper throw-outs', 'Goalkeeping', 10), D_('Power play 5 v 4', 'Game', 15), D_('4 v 4 + keepers', 'Game', 20)] },
  pickleball: { name: 'Pickleball', skills: ['Serve and return', 'Dinking', 'Third-shot drop', 'Volleys', 'Kitchen play', 'Doubles teamwork'], ball: 'Pickleballs and paddles', drills: [D_('Paddle-tap warm-up', 'Warm-up', 8), D_('Deep serve and return', 'Serve', 12), D_('Cross-court dinks', 'Dinking', 15), D_('Third-shot drop from the baseline', 'Drop', 15), D_('Transition zone reset', 'Volleys', 12), D_('Hands battle at the kitchen', 'Volleys', 10), D_('Stacking and switching', 'Doubles', 12), D_('Skinny singles', 'Game', 15), D_('Doubles games to 11', 'Game', 25)] },
  padel: { name: 'Padel', skills: ['Serve', 'Volley', 'Bandeja', 'Wall play', 'Lob', 'Doubles teamwork'], ball: 'Padel balls and rackets', drills: [D_('Mini-padel warm-up', 'Warm-up', 8), D_('Underarm serve to the T', 'Serve', 10), D_('Back-wall exits', 'Wall play', 15), D_('Side-wall double wall', 'Wall play', 12), D_('Bandeja from the lob', 'Overhead', 12), D_('Net volley block', 'Volley', 10), D_('Lob and take the net', 'Tactics', 12), D_('Doubles sets', 'Game', 30)] },
  squash: { name: 'Squash', skills: ['Length', 'Width', 'Volley', 'Boast', 'Movement', 'Fitness'], ball: 'Squash balls, double yellow', drills: [D_('Ball warm-up and stretch', 'Warm-up', 8), D_('Straight drives to the back box', 'Length', 12), D_('Cross-court width', 'Width', 10), D_('Boast and drive pairs', 'Pattern', 12), D_('Volley drop at the front', 'Volley', 10), D_('Ghosting six corners', 'Movement', 10), D_('Conditioned game: back half only', 'Game', 15), D_('Practice games, PAR to 11', 'Game', 25)] },
  yoga: { name: 'Yoga', skills: ['Asanas', 'Flexibility', 'Balance', 'Breathing (pranayama)', 'Strength', 'Focus'], ball: 'Yoga mats and blocks', drills: [D_('Opening chant and breath', 'Breathing', 5), D_('Surya namaskar, 6 rounds', 'Warm-up', 10), D_('Standing asanas', 'Asanas', 12), D_('Balance holds (vrikshasana, natarajasana)', 'Balance', 10), D_('Forward bends and hip openers', 'Flexibility', 12), D_('Backbends (bhujangasana to chakrasana)', 'Asanas', 12), D_('Inversions with a wall', 'Strength', 10), D_('Pranayama (anulom vilom, bhramari)', 'Breathing', 8), D_('Competition routine practice', 'Performance', 15), D_('Shavasana', 'Cool-down', 5)] },
  cycling: { name: 'Cycling', skills: ['Bike handling', 'Cadence', 'Climbing', 'Pacing', 'Group riding', 'Road safety'], ball: 'Helmets, lights and spare tubes', drills: [D_('Bike and helmet check (ABC)', 'Safety', 5), D_('Easy spin warm-up', 'Warm-up', 10), D_('Cone slalom and track stands', 'Handling', 12), D_('High-cadence intervals', 'Cadence', 12), D_('Hill repeats', 'Climbing', 20), D_('Paceline practice', 'Group riding', 15), D_('Time trial effort', 'Pacing', 20), D_('Puncture repair', 'Maintenance', 10), D_('Cool-down spin', 'Cool-down', 8)] },
  climbing: { name: 'Rock climbing', skills: ['Footwork', 'Grip and hangs', 'Route reading', 'Body position', 'Belaying', 'Safety'], ball: 'Harnesses, ropes and helmets', drills: [D_('Joint warm-up and easy traverse', 'Warm-up', 10), D_('Silent feet traverse', 'Footwork', 10), D_('Harness, knot and partner check', 'Safety', 8), D_('Top-rope laps', 'Endurance', 20), D_('Bouldering problems', 'Power', 15), D_('Route reading from the ground', 'Tactics', 8), D_('Belay practice with a back-up', 'Belaying', 15), D_('Fall practice (lead climbers)', 'Safety', 10), D_('Speed wall runs', 'Speed', 12), D_('Fingerboard (13+ only)', 'Strength', 8)] },
  golf: { name: 'Golf', skills: ['Grip and set-up', 'Full swing', 'Short game', 'Putting', 'Course management', 'Etiquette'], ball: 'Range balls and junior clubs', drills: [D_('Stretch and half swings', 'Warm-up', 8), D_('Grip, stance and alignment sticks', 'Set-up', 10), D_('Range: 7-iron to a target', 'Full swing', 15), D_('Driver tempo', 'Full swing', 12), D_('Chipping to a towel', 'Short game', 12), D_('Bunker splash', 'Short game', 10), D_('Putting gate and ladder', 'Putting', 12), D_('3-hole on-course play', 'Game', 30)] },
  horseriding: { name: 'Horse riding', skills: ['Seat and balance', 'Aids (hands and legs)', 'Rising trot', 'Canter', 'Jumping', 'Horse care'], ball: 'Riding hats, saddles and grooming kits', drills: [D_('Tack and hat check', 'Safety', 5), D_('Grooming and tacking up', 'Horse care', 15), D_('Mounting and position at walk', 'Seat', 10), D_('Rising trot on the circle', 'Trot', 12), D_('Transitions walk-trot-walk', 'Aids', 10), D_('Pole work', 'Jumping', 12), D_('Canter on the correct lead', 'Canter', 12), D_('Small grid of jumps', 'Jumping', 15), D_('Cool-down walk and wash', 'Horse care', 10)] },
  other: { name: 'Other', skills: ['Technique', 'Fitness', 'Focus', 'Teamwork', 'Discipline', 'Progress'], ball: 'Equipment', drills: [D_('Warm-up', 'Warm-up', 10), D_('Skill practice', 'Technique', 20), D_('Fitness circuit', 'Fitness', 12), D_('Game or performance', 'Game', 20), D_('Cool-down', 'Cool-down', 5)] }
};
(() => { const W = {"football": ["Goals", "⚽", "Turf 1, Sector 21", "Kick-off"], "cricket": ["Runs", "🏏", "Nets 2, Sector 21", "Start"], "badminton": ["Points", "🏸", "Court 2, Sports complex", "Start"], "tennis": ["Games", "🎾", "Court 1, Club", "Start"], "basketball": ["Points", "🏀", "Court A, Sector 21", "Tip-off"], "swimming": ["Medals", "🏅", "Pool, lanes 1–4", "Start"], "skating": ["Medals", "🏅", "Rink, Sector 21", "Start"], "athletics": ["Medals", "🏅", "Track, Sector 21", "Start"], "martial": ["Medals", "🥋", "Dojo hall 1", "Start"], "tabletennis": ["Points", "🏓", "Table 3, Sports complex", "Start"], "volleyball": ["Points", "🏐", "Court 1, Sector 21", "Start"], "hockey": ["Goals", "🏑", "Turf 2, Sector 19", "Push-back"], "kabaddi": ["Points", "🤼", "Mat court, Sector 21", "Start"], "khokho": ["Points", "🏃", "Ground 3, Sector 21", "Start"], "gymnastics": ["Medals", "🤸", "Gym hall, Sector 21", "Start"], "taekwondo": ["Medals", "🥋", "Dojang hall, Sector 21", "Start"], "boxing": ["Medals", "🥊", "Boxing ring, Sector 21", "Start"], "wrestling": ["Medals", "🤼", "Mat hall, Sector 21", "Start"], "archery": ["Points", "🏹", "Range 1, Sector 21", "Start"], "shooting": ["Points", "🎯", "Range, lanes 1 to 10", "Start"], "chess": ["Points", "♟️", "Hall 1, Sector 21", "Start"], "futsal": ["Goals", "⚽", "Futsal court, Sector 21", "Kick-off"], "pickleball": ["Points", "🏓", "Pickleball court 1, Club", "Start"], "padel": ["Games", "🎾", "Padel court 1, Club", "Start"], "squash": ["Points", "🎾", "Squash court 2, Club", "Start"], "yoga": ["Medals", "🧘", "Yoga studio, Sector 21", "Start"], "cycling": ["Medals", "🚴", "Palm Beach Road loop", "Start"], "climbing": ["Medals", "🧗", "Climbing wall, Sports complex", "Start"], "golf": ["Strokes", "⛳", "Driving range, bays 1 to 8", "Tee-off"], "horseriding": ["Medals", "🏇", "Riding arena, Kharghar", "Start"], "other": ["Points", "⭐", "Hall 1, Sector 21", "Start"]}; Object.keys(W).forEach(k => { const [pt, em, ven, start] = W[k]; Object.assign(C.SPORTS[k], { pt, em, ven, start, sub: {"football": "pitch", "cricket": "net", "badminton": "court", "tennis": "court", "basketball": "court", "swimming": "pool", "skating": "rink", "athletics": "track", "martial": "hall", "tabletennis": "table", "volleyball": "court", "hockey": "pitch", "kabaddi": "mat", "khokho": "court", "gymnastics": "mat area", "taekwondo": "hall", "boxing": "ring", "wrestling": "mat", "archery": "lane", "shooting": "lane", "chess": "board", "futsal": "court", "pickleball": "court", "padel": "court", "squash": "court", "yoga": "studio", "cycling": "route", "climbing": "wall", "golf": "bay", "horseriding": "arena", "other": "venue"}[k], subEg: {"football": "Pitch 1, Vashi turf", "cricket": "Nets 2, Vashi", "badminton": "Court 3, Nerul complex", "tennis": "Court 1, Vashi club", "basketball": "Court A, Sector 21", "swimming": "Small pool, Vashi", "skating": "Rink 2, Kharghar", "athletics": "Track B, Thane", "martial": "Hall 2, Airoli", "tabletennis": "Table 2, Vashi club", "volleyball": "Court 2, Nerul", "hockey": "Turf 1, Vashi", "kabaddi": "Mat court 1, Airoli", "khokho": "Court B, Thane", "gymnastics": "Mat area 1, Vashi", "taekwondo": "Hall 2, Airoli", "boxing": "Ring 1, Kharghar", "wrestling": "Mat 2, Panvel", "archery": "Lane 4, Kharghar range", "shooting": "Lane 6, Thane range", "chess": "Board room, Vashi", "futsal": "Court 1, Vashi futsal arena", "pickleball": "Court 2, Vashi club", "padel": "Padel court 1, Seawoods", "squash": "Court 3, Nerul club", "yoga": "Studio 1, Vashi", "cycling": "Velodrome, Pune", "climbing": "Wall 2, Kharghar", "golf": "Bay 4, Kharghar golf range", "horseriding": "Arena 1, Panvel stables", "other": "Hall 1, Sector 21"}[k], vn: {"football": "Ground", "cricket": "Ground", "badminton": "Court", "tennis": "Court", "basketball": "Court", "swimming": "Pool", "skating": "Rink", "athletics": "Track", "martial": "Hall", "tabletennis": "Hall", "volleyball": "Court", "hockey": "Ground", "kabaddi": "Court", "khokho": "Ground", "gymnastics": "Hall", "taekwondo": "Hall", "boxing": "Hall", "wrestling": "Hall", "archery": "Range", "shooting": "Range", "chess": "Hall", "futsal": "Court", "pickleball": "Court", "padel": "Court", "squash": "Court", "yoga": "Studio", "cycling": "Route", "climbing": "Wall", "golf": "Range", "horseriding": "Arena", "other": "Venue"}[k] }); }); })();
// list order (popular team sports first, 'other' last)
C.SPORT_ORDER = ['football', 'futsal', 'cricket', 'badminton', 'tennis', 'tabletennis', 'pickleball', 'padel', 'squash', 'basketball', 'volleyball', 'hockey', 'kabaddi', 'khokho', 'swimming', 'athletics', 'cycling', 'skating', 'gymnastics', 'yoga', 'martial', 'taekwondo', 'boxing', 'wrestling', 'climbing', 'archery', 'shooting', 'golf', 'horseriding', 'chess', 'other'];
C.SPORTS = Object.assign(Object.create(null), Object.fromEntries(C.SPORT_ORDER.map(k => [k, C.SPORTS[k]])));
/* 'other': the academy types its own sport name (ac.otherName, e.g. Yoga). One custom sport per academy. */
C.cleanSportName = v => String(v == null ? '' : v).replace(/[<>"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);
C.spName = (ac, k) => k === 'other' && ac && ac.otherName ? ac.otherName : (C.SPORTS[k] || C.SPORTS.other).name;
C.sp = (ac, k) => { const s = C.SPORTS[k] || C.SPORTS.football; return k === 'other' && ac && ac.otherName ? Object.assign({}, s, { name: ac.otherName }) : s; };
C.sportList = ac => C.SPORT_ORDER.map(k => [k, k === 'other' ? (ac && ac.otherName ? ac.otherName : 'Other (type your sport)') : C.SPORTS[k].name]);
C.sportOf = ac => C.sp(ac, (ac && C.SPORTS[ac.sport]) ? ac.sport : 'football');
/* multi-sport: the academy sport is the main sport; a batch can pick its own (b.sport). One plan covers every sport. */
C.mainSport = ac => (ac && C.SPORTS[ac.sport]) ? ac.sport : 'football';
C.batchSport = (ac, bid) => { const b = ac && (ac.batches || []).find(x => x.id === bid); return b && b.sport && C.SPORTS[b.sport] ? b.sport : C.mainSport(ac); };
// sports the academy really runs: one per batch sport (the main sport alone counts only when there are no batches yet)
C.sportsUsed = ac => { const bs = ((ac && ac.batches) || []).map(b => C.batchSport(ac, b.id)); return bs.length ? [...new Set(bs)] : [C.mainSport(ac)]; };
C.sportsText = ac => C.sportsUsed(ac).map(k => C.spName(ac, k)).join(', ');
C.venueSport = ac => C.sportsUsed(ac).length > 1 ? Object.assign({}, C.SPORTS.other, { name: C.sportsText(ac) }) : C.sportOf(ac);
/* extra sports: the first sport is in the plan; each extra sport adds a fee (HQ can change it in db.hq.plans.extraSport).
   A sport added mid-plan is charged with the NEXT payment, combined into one bill. Use C.planPrice for every amount
   (checkout, HQ mark paid, emails, and subscriptions). */
C.EXTRA_SPORT = { monthly: 500, yearly: 3000 };
C.extraFee = (plans, type) => { const e = (plans && plans.extraSport) || {}; const v = Number(e[type]); return e[type] != null && e[type] !== '' && v >= 0 ? Math.round(v) : (C.EXTRA_SPORT[type] || 0); };
C.planPrice = (ac, type, plans) => {
  const base = Math.round(Number((plans || {})[type])) || 0, sports = C.sportsUsed(ac).length, extra = Math.max(0, sports - 1), fee = C.extraFee(plans, type);
  return { type, base, sports, extra, fee, extraAmt: extra * fee, total: base + extra * fee, text: extra ? `₹${base.toLocaleString('en-IN')} + ${extra} extra sport${extra > 1 ? 's' : ''} × ₹${fee.toLocaleString('en-IN')}` : `₹${base.toLocaleString('en-IN')}` };
};
/* monthly auto-debit (Razorpay Subscriptions). The server keeps ac.autopay; this is what the admin and HQ see. */
C.AP_LIVE = ['authenticated', 'active', 'pending', 'paused'];
C.apOn = ac => !!(ac && ac.autopay && C.AP_LIVE.includes(ac.autopay.status));
C.apView = (ac, plans) => { const a = ac && ac.autopay; if (!a) return null; const on = C.apOn(ac), need = C.planPrice(ac, 'monthly', plans).total;
  return { on, status: a.status, amount: a.amount, chargeAt: on ? a.chargeAt || null : null, startAt: a.startAt || null, paidCount: a.paidCount || 0, since: a.activatedAt || null, offAt: a.offAt || null, offBy: a.offBy || null, need, needApprove: !!(on && a.needAmount && a.needAmount !== a.amount), needAmount: a.needAmount || null, remindDays: 3 }; };
C.tournSport = (ac, t) => t && t.batch && (ac.batches || []).some(b => b.id === t.batch) ? C.batchSport(ac, t.batch) : (t && C.SPORTS[t.sport] ? t.sport : C.mainSport(ac));
C.drillSport = (ac, d) => d.sport && C.SPORTS[d.sport] ? d.sport : (C.sportOf(ac).drills.some(x => x[0] === d.name) ? C.mainSport(ac) : '');
C.drillsForBatch = (ac, drills, bid) => { const k = C.batchSport(ac, bid); return drills.filter(d => { const s = C.drillSport(ac, d); return !s || s === k; }); };
C.addStarterDrills = (ac, sport) => { C.SPORTS[sport].drills.forEach(d => { if (!ac.drills.some(x => x.name === d[0] && C.drillSport(ac, x) === sport)) ac.drills.push({ id: C.id('d'), name: d[0], cat: d[1], mins: d[2], sport }); }); };
C.PLAN_POINTS = { monthly: ['Admin, manager, coach and parent apps', 'First sport included. Each extra sport is a small add-on', 'Attendance for players and coaches', 'UPI fee collection and receipts', 'Player breaks, coach leave and salaries', 'Tournaments, training and kit', 'Fee reminders', 'Excel / CSV player import', 'Hindi and Marathi for parents and coaches', 'Free setup call for your batches'], yearly: ['Everything in Monthly', 'Priority help by email', 'One payment for the whole year'] };
C.cleanPoints = a => (Array.isArray(a) ? a : String(a || '').split('\n')).map(x => String(x).trim().slice(0, 90)).filter(Boolean).slice(0, 12);
C.drillsFor = sport => (C.SPORTS[sport] || C.SPORTS.football).drills.map((d, i) => ({ id: 'd' + (i + 1), name: d[0], cat: d[1], mins: d[2] }));
C.newAcademy = ({ name, place, now, trialDays, sport, otherName }) => {
  sport = C.SPORTS[sport] ? sport : 'football'; otherName = sport === 'other' ? C.cleanSportName(otherName) : '';
  now = now || Date.now();
  const id = C.id('a');
  return {
    id, v: 1, name: name.trim(), place: (place || '').trim(), createdAt: now, sport, otherName,
    upi: '', payee: name.trim(), dueDay: 5, lateAfter: 10, lateFee: 100,
    settings: { google: true, rules: { before: true, due: true, after: true, weekly: true }, chan: { app: true, email: true, wa: true },
      tpl: 'Hi {parent}, {player}\'s {month} fee of {amount} is due on {due}. Pay by UPI in the Veyra Academy app and paste the transaction ID. Thank you, {academy}' },
    plan: { type: 'trial', until: now + (trialDays || 10) * DAY }, suspended: false,
    admins: [], batches: [], staff: [], players: [], grounds: [{ id: 'g1', name: C.firstVenue(sport) }], bookings: [], /* 1.20.2: 'Court 1', 'Main pool'... not 'Main ground' for every sport */
    att: {}, staffAtt: {}, queue: [], payments: [], receiptSeq: 0, notices: [], adm: [], tournaments: [],
    drills: C.drillsFor(sport), plans: {}, progress: {}, injuries: [],
    kit: [], kitGiven: {}, expenses: [], salaries: {}, feed: [], seen: {}, reminded: {}, offers: [], offerMute: {}
  };
};

/* ---------- lookups ---------- */
const batch = (ac, id) => ac.batches.find(b => b.id === id);
const staffOf = (ac, id) => ac.staff.find(s => s.id === id);
const playerOf = (ac, id) => ac.players.find(p => p.id === id && !p.left);
const active = ac => ac.players.filter(p => !p.left);
C.isOn = (b, iso) => b && (b.days || []).includes(T.dow(iso)) && !(b.off || []).includes(iso);
C.sessionsOn = (ac, iso) => ac.batches.filter(b => C.isOn(b, iso)).sort((a, b) => a.time.localeCompare(b.time));
const feeOf = (ac, p) => p.fee != null && p.fee !== '' ? +p.fee : ((batch(ac, p.batch) || {}).fee || 0);

/* ---------- breaks (player on holiday / break: no fee, not on the attendance list) ---------- */
C.breakIn = (p, m) => (p.breaks || []).find(b => b.from <= m && (!b.to || b.to >= m)) || null;
/* ---------- fees ---------- */
/* 1.24.0: previous dues. The owner types what a player owed from before (pl.old = { m, amt, at }). It is one extra bill, kept under the month
   just before their first normal bill, so paying, UPI checks, receipts and waiving all work the same. No late fee is ever added to it. */
C.oldMonth = (p, m) => !!(p.old && p.old.m === m);
/* 1.27.0: a batch can have any number of coaches: coach (main), coach2, then more: [ids]. Always ask C.coachIds / C.coaches */
C.coachIds = b => b ? [b.coach, b.coach2].concat(b.more || []).filter(Boolean) : [];
C.coachSet = ids => { const x = [...new Set(ids.filter(Boolean))]; return { coach: x[0] || '', coach2: x[1] || '', more: x.length > 2 ? x.slice(2) : undefined }; };
C.coaches = (b, sid) => !!sid && C.coachIds(b).includes(sid);
C.billName = b => b.old ? 'Previous dues' : T.monthName(b.m);
C.feeName = b => b.old ? 'previous dues' : T.monthOnly(b.m) + ' fee';
C.billFor = (ac, p, m, today) => {
  if (!C.oldMonth(p, m)) return billFor_(ac, p, m, today);
  const f = (p.fees || {})[m] || {}, due = p.old.at;
  if (f.st === 'paid') return { m, old: 1, st: 'paid', amt: f.amt, at: f.at, via: f.via, receipt: f.receipt };
  if (f.st === 'waived') return { m, old: 1, st: 'waived', amt: 0 };
  if (f.st === 'verify') return { m, old: 1, st: 'verify', amt: f.amt, utr: f.utr, shot: f.shot, due };
  return { m, old: 1, st: 'overdue', amt: p.old.amt, due, late: 0 };
};
const billFor_ = (ac, p, m, today) => {
  const f = (p.fees || {})[m] || {};
  const base = f.amt0 != null ? f.amt0 : feeOf(ac, p);
  if (f.st === 'paid') return { m, st: 'paid', amt: f.amt, at: f.at, via: f.via, receipt: f.receipt };
  if (f.st === 'waived') return { m, st: 'waived', amt: 0 };
  const br = C.breakIn(p, m); if (br) return { m, st: 'break', amt: 0, why: br.why || '' };
  let due = `${m}-${pad(Math.min(ac.dueDay, T.days(m)))}`, late = `${m}-${pad(Math.min(ac.lateAfter, T.days(m)))}`;
  // a player who joins after the due date: their first bill is due the day they join, and the late fee only starts after the same grace period
  if (p.joined && p.joined.slice(0, 7) === m && p.joined > due) { late = T.add(p.joined, Math.max(0, late < due ? 0 : (Date.parse(late) - Date.parse(due)) / 864e5)); due = p.joined; }
  const over = today > late; const lf = C.backMonth(ac, m) ? 0 : +ac.lateFee || 0; /* 1.22.0: no late fee on months before the academy joined Veyra */
  const amt = base + (over ? lf : 0);
  if (f.st === 'verify') return { m, st: 'verify', amt: f.amt || amt, utr: f.utr, shot: f.shot, due };
  return { m, st: over ? 'overdue' : 'due', amt, due, late: over ? lf : 0 };
};
/* 1.22.0: "Fees start from". Bills normally start the month the academy joined Veyra. The owner can start them earlier (up to 24 months)
   to bring in fees from before. Those older months never get a late fee and are left out of automatic reminders. */
C.startMonth = ac => (ac.createdAt ? T.date(ac.createdAt) : T.date(Date.now())).slice(0, 7);
C.feesFrom = ac => ac.feesFrom && ac.feesFrom < C.startMonth(ac) ? ac.feesFrom : C.startMonth(ac);
C.backMonth = (ac, m) => m < C.startMonth(ac);
C.feesFromOptions = ac => { const s = C.startMonth(ac); const out = []; for (let i = 0; i <= 24; i++) out.push(T.addMonth(s, -i)); return out; };
const MONTHS_ = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/* "2026-11", "Nov 2026", "November-26", "11/2026", "2026-11-05", "05/11/2026" -> "2026-11" */
C.parseMonth = v => {
  const s = String(v == null ? '' : v).trim().toLowerCase(); if (!s) return '';
  let m = s.match(/^(\d{4})[-\/.](\d{1,2})(?:[-\/.]\d{1,2})?$/); if (m && +m[2] >= 1 && +m[2] <= 12) return `${m[1]}-${pad(m[2])}`;
  m = s.match(/^\d{1,2}[-\/.](\d{1,2})[-\/.](\d{2,4})$/); if (m && +m[1] >= 1 && +m[1] <= 12) return `${m[2].length === 2 ? '20' + m[2] : m[2]}-${pad(m[1])}`;
  m = s.match(/^(\d{1,2})[-\/.](\d{4})$/); if (m && +m[1] >= 1 && +m[1] <= 12) return `${m[2]}-${pad(m[1])}`;
  m = s.match(/^([a-z]{3,9})[\s,'\-\/.]*(\d{2}|\d{4})$/) || s.match(/^(\d{2}|\d{4})[\s,'\-\/.]*([a-z]{3,9})$/);
  if (m) { const [w, y] = /^\d/.test(m[1]) ? [m[2], m[1]] : [m[1], m[2]]; const i = MONTHS_.indexOf(w.slice(0, 3)); if (i >= 0 && (w.length === 3 || 'january february march april may june july august september october november december sept'.split(' ').some(x => x.startsWith(w)))) return `${y.length === 2 ? '20' + y : y}-${pad(i + 1)}`; }
  return '';
};
C.billMonths = (ac, p, today) => {
  const cur = today.slice(0, 7); let first = (p.joined || today).slice(0, 7); const start = ac.createdAt ? C.feesFrom(ac) : first; if (start > first) first = start;
  /* 1.21.0: moving a joining date earlier never adds fees for older months. 1.22.0: unless the owner set "Fees start from" earlier */
  if (p.billFrom && p.billFrom.slice(0, 7) > first && !(ac.feesFrom && ac.feesFrom < C.startMonth(ac))) first = p.billFrom.slice(0, 7);
  const out = []; if (p.old) { out.push(p.old.m); if (first <= p.old.m) first = T.addMonth(p.old.m, 1); } /* previous dues cover every month before */
  let m = first; let guard = 0;
  while (m <= cur && guard++ < 60) { out.push(m); m = T.addMonth(m, 1); }
  if (+today.slice(8) >= 25) out.push(T.addMonth(cur, 1));
  return out;
};
C.bills = (ac, p, today) => C.billMonths(ac, p, today).map(m => C.billFor(ac, p, m, today));
C.openBills = (ac, p, today) => C.bills(ac, p, today).filter(b => b.st === 'due' || b.st === 'overdue' || b.st === 'verify');

/* ---------- attendance maths ---------- */
C.playerMonth = (ac, p, m, today) => {
  let P = 0, L = 0, A = 0; const cal = {};
  Object.keys(ac.att).forEach(d => { if (d.slice(0, 7) !== m) return; const r = ac.att[d][p.batch]; const v = r && r.marks && r.marks[p.id]; if (v) { cal[d] = v; if (v === 'P') P++; else if (v === 'L') L++; else A++; } });
  const n = P + L + A;
  return { P, L, A, n, pct: n ? Math.round((P + L) / n * 100) : null, cal };
};
C.staffMonth = (ac, s, m, today) => {
  let worked = 0, late = 0, absent = 0, expected = 0, leave = 0, paidLeave = 0; const cal = {}, list = [];
  const end = m === today.slice(0, 7) ? +today.slice(8) : T.days(m);
  for (let d = 1; d <= T.days(m); d++) { const iso = `${m}-${pad(d)}`; const r = (ac.staffAtt[iso] || {})[s.id]; if (r && r.s === 'H') { leave++; if (r.paid) paidLeave++; cal[iso] = 'H'; } }
  for (let d = 1; d <= end; d++) {
    const iso = `${m}-${pad(d)}`; const r = (ac.staffAtt[iso] || {})[s.id]; if (r && r.s === 'H') continue;
    const has = s.role === 'manager' ? T.dow(iso) !== 0 : ac.batches.some(b => C.coaches(b, s.id) && C.isOn(b, iso));
    if (has && (!r || r.s !== 'off')) expected++;
    if (r && r.s !== 'off') { cal[iso] = r.s; list.push([iso, r]); if (r.s === 'P') worked++; else if (r.s === 'L') { worked++; late++; } else absent++; }
  }
  return { worked, late, absent, leave, paidLeave, expected: Math.max(expected, worked + absent), cal, list: list.reverse() };
};
/* 1.24.0: pay by place. A place is the batch's branch, or its venue when it has no branch. s.pay = { type: 'place', amt: usual rate, rates: { place: rate } }.
   A day worked at two places pays both. The places are saved when the day is marked, so changing a batch later never changes old pay. */
C.placeOf = (ac, b) => b.branch ? 'b:' + b.branch : b.ground ? 'g:' + b.ground : '';
C.placeName = (ac, k) => k.startsWith('b:') ? k.slice(2) : ((ac.grounds || []).find(g => 'g:' + g.id === k) || {}).name || 'Old venue';
C.places = ac => [...new Set(ac.batches.map(b => C.placeOf(ac, b)).filter(Boolean))].map(k => [k, C.placeName(ac, k)]);
C.placesOn = (ac, sid, iso) => [...new Set(ac.batches.filter(b => C.coaches(b, sid) && C.isOn(b, iso)).map(b => C.placeOf(ac, b)).filter(Boolean))];
C.payByPlace = (ac, s, m) => {
  const rates = (s.pay || {}).rates || {}, usual = +(s.pay || {}).amt || 0, by = {}; let amt = 0;
  for (let d = 1; d <= T.days(m); d++) {
    const iso = `${m}-${pad(d)}`, r = (ac.staffAtt[iso] || {})[s.id]; if (!r || !(r.s === 'P' || r.s === 'L' || (r.s === 'H' && r.paid))) continue;
    const pl = r.pl && r.pl.length ? r.pl : C.placesOn(ac, s.id, iso);
    (pl.length ? pl : ['']).forEach(k => { const rate = k && rates[k] != null ? +rates[k] : usual; const x = by[k] = by[k] || { k, name: k ? C.placeName(ac, k) : 'Other days', rate, n: 0 }; x.n++; amt += rate; });
  }
  return { amt, by: Object.values(by).sort((a, b) => b.n - a.n) };
};
C.salaryFor = (ac, s, m, today) => {
  const pay = s.pay || { type: 'month', amt: 0 };
  const st = C.staffMonth(ac, s, m, today);
  if (pay.type === 'place') { const x = C.payByPlace(ac, s, m);
    return { amt: x.amt, cut: 0, by: x.by, how: x.by.length ? x.by.map(y => `${y.name} ${y.n} × ₹${y.rate.toLocaleString('en-IN')}`).join(', ') : 'Per day, by place', paid: ((ac.salaries[m] || {})[s.id]) || null, days: st.worked, of: st.expected, leave: st.leave, paidLeave: st.paidLeave }; }
  const rate = +pay.amt || 0, unpaid = st.leave - st.paidLeave;
  // per day: days worked + paid leave days. Monthly: full pay minus one day's pay for each unpaid leave day
  const cut = pay.type === 'session' ? 0 : Math.round(rate / T.days(m) * unpaid);
  const amt = pay.type === 'session' ? (st.worked + st.paidLeave) * rate : Math.max(0, rate - cut);
  const paid = ((ac.salaries[m] || {})[s.id]) || null;
  return { amt, cut, how: pay.type === 'session' ? `Per day · ₹${rate.toLocaleString('en-IN')}` : 'Monthly', paid, days: st.worked, of: st.expected, leave: st.leave, paidLeave: st.paidLeave };
};

/* ---------- feed ---------- */
function post(ac, ctx, e) {
  ac.feed.unshift({ id: C.id('f'), at: ctx.now, by: ctx.name, ico: e.ico || 'bell', title: e.title, sub: e.sub || '', href: e.href || {}, aud: e.aud || { roles: ['admin'] } });
  if (ac.feed.length > 400) ac.feed.length = 400;
}
const seesFeed = (ac, me, kids, f) => {
  const a = f.aud || {};
  if ((a.roles || []).includes(me.role)) return true;
  if (me.role === 'parent' && (a.pids || []).some(id => kids.includes(id))) return true;
  if ((me.role === 'coach' || me.role === 'manager') && (a.sids || []).includes(me.sid)) return true;
  return false;
};
/* 1.29.0: new alerts waiting for this person in this academy (shown when they are looking at another academy) */
C.unread = (ac, me) => { const kids = myKids(ac, me), seen = (ac.seen || {})[me.uid] || 0; return ac.feed.filter(f => seesFeed(ac, me, kids, f)).slice(0, 60).filter(f => f.at > seen && f.by !== me.name).length; };
const parentsOf = (ac, pids) => pids;

/* ---------- permissions ---------- */
const ALL = ['admin', 'manager', 'coach', 'parent'], STAFF = ['admin', 'manager', 'coach'], AM = ['admin', 'manager'], AD = ['admin'];
function err(msg, code) { const e = new Error(msg); e.code = code || 400; throw e; }
const need = (v, msg) => { if (v == null || v === '' || (typeof v === 'number' && isNaN(v))) err(msg); return v; };
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 200);
const num = (v, min, max) => { const n = Math.round(+String(v).replace(/[^\d.-]/g, '')); if (isNaN(n)) return null; return Math.max(min == null ? 0 : min, Math.min(max == null ? 1e9 : max, n)); };
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
const myKids = (ac, ctx) => active(ac).filter(p => p.parentUid === ctx.uid).map(p => p.id);
const coachOwns = (ac, ctx, bid) => ctx.role !== 'coach' || ac.batches.some(b => b.id === bid && C.coaches(b, ctx.sid));
/* 1.21.0: branches (a name on each batch) and "send to" targets: 'all', a batch id, or 'br:<branch name>' */
C.branchOf = (ac, bid) => ((ac.batches.find(b => b.id === bid) || {}).branch || '');
C.branches = ac => [...new Set(ac.batches.map(b => b.branch || '').filter(Boolean))].sort((a, b) => a.localeCompare(b));
C.inTarget = (ac, pl, to) => !to || to === 'all' ? true : String(to).startsWith('br:') ? C.branchOf(ac, pl.batch) === String(to).slice(3) : pl.batch === to;
C.targetName = (ac, to) => !to || to === 'all' ? 'all parents' : String(to).startsWith('br:') ? String(to).slice(3) + ' branch' : ((ac.batches.find(b => b.id === to) || {}).name || 'that batch');
const targetOk = (ac, to) => !to || to === 'all' || (String(to).startsWith('br:') ? C.branches(ac).includes(String(to).slice(3)) : !!ac.batches.find(b => b.id === to));
/* 1.21.0: passwords the owner types for staff and parents */
const WEAK = ['12345678', '123456789', '1234567890', 'password', 'password1', 'qwerty123', '11111111', '00000000', 'abcd1234', '87654321'];
const ownPw = v => { const pw = String(v == null ? '' : v).trim(); if (!pw) return ''; if (pw.length < 8) err('Use at least 8 characters for the password'); if (pw.length > 64) err('That password is too long'); if (WEAK.includes(pw.toLowerCase()) || /^(.)\1+$/.test(pw)) err('That password is too easy to guess. Add a name or a few numbers.'); return pw; };
C.planActive = (ac, now) => !ac.suspended && ac.plan && ac.plan.until > now;

/* ---------- actions ---------- */
const A = {};
const def = (name, roles, fn) => { A[name] = { roles, fn }; };

/* academy & settings */
/* academy logo (1.19.0): the app crops it to a 512 px square PNG/JPG. On the live site the server moves it to a file (/logo/<id>?v=) */
def('logo.set', AD, (ac, ctx, p) => {
  if (p.clear) { ac.logo = null; return { msg: 'Logo removed' }; }
  const d = String(p.data || ''); if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d)) err('Pick a PNG, JPG or SVG logo'); if (d.length > 700000) err('This logo is too big. Try a smaller picture.');
  ac.logo = { v: ctx.now, data: d }; if (/^#[0-9a-f]{6}$/i.test(p.color || '') && !ac.colorSet) ac.color = p.color.toLowerCase(); return { msg: 'Logo saved. It shows in every app, on receipts and in emails.' };
});
/* brand colour (1.20.0): receipts and emails use it. Picked from the logo, or set by hand in Settings */
def('brand.color', AD, (ac, ctx, p) => {
  if (p.auto) { delete ac.colorSet; ac.color = /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color.toLowerCase() : ''; return { msg: 'Colour follows your logo' }; }
  if (!/^#[0-9a-f]{6}$/i.test(p.color || '')) err('Pick a colour'); ac.color = p.color.toLowerCase(); ac.colorSet = true; return { msg: 'Colour saved. Receipts and emails use it.' };
});
def('academy.save', AD, (ac, ctx, p) => {
  if (p.name != null) ac.name = need(str(p.name, 80), 'Add the academy name');
  if (p.place != null) ac.place = str(p.place, 80);
  if (p.upi != null) { const u = str(p.upi, 60); if (u && !/^[\w.\-]{2,}@[\w]{2,}$/.test(u)) err('UPI IDs look like name@bank'); ac.upi = u; }
  if (p.payee != null) ac.payee = str(p.payee, 80);
  if (p.dueDay != null) ac.dueDay = num(p.dueDay, 1, 28);
  if (p.lateAfter != null) ac.lateAfter = num(p.lateAfter, 1, 28);
  if (p.lateFee != null) ac.lateFee = num(p.lateFee, 0, 100000);
  if (ac.lateAfter < ac.dueDay) ac.lateAfter = ac.dueDay;
  if (p.feesFrom != null) {
    const v = String(p.feesFrom || ''), s = C.startMonth(ac), nv = !v || v >= s ? '' : v;
    if (nv && !C.feesFromOptions(ac).includes(nv)) err('Fees can start up to 24 months before you joined Veyra');
    const was = C.feesFrom(ac), now = nv || s;
    if (now > was) { // moving the start later would hide older months: never hide a paid or pending one
      const hit = active(ac).find(pl => Object.entries(pl.fees || {}).some(([m, f]) => m < now && !C.oldMonth(pl, m) && (f.st === 'paid' || f.st === 'verify')));
      if (hit) { const m = Object.entries(hit.fees).filter(([m, f]) => m < now && !C.oldMonth(hit, m) && (f.st === 'paid' || f.st === 'verify')).map(([m]) => m).sort()[0]; err(`${hit.name}'s ${T.monthName(m)} fee is already paid or being checked. Pick ${T.monthName(m)} or earlier.`); }
    }
    if (nv) ac.feesFrom = nv; else delete ac.feesFrom;
  }
  if (p.google != null) ac.settings.google = !!p.google;
  if (p.selfCheckin != null) ac.selfCheckin = !!p.selfCheckin;
  if (p.coachFees != null) ac.coachFees = !!p.coachFees; /* 1.21.0: coaches see fees of their own batches (read only) */
  const onm = p.otherName != null ? C.cleanSportName(p.otherName) : null;
  if (onm && (p.sport === 'other' || C.sportsUsed(ac).includes('other') || C.mainSport(ac) === 'other')) ac.otherName = onm;
  if (p.sport != null && C.SPORTS[p.sport] && p.sport !== C.mainSport(ac)) {
    const old = C.mainSport(ac), multi = C.sportsUsed(ac).length > 1;
    // pin the old main sport's starter drills to it, so batches that keep that sport still see them
    ac.drills.forEach(d => { if (!d.sport && C.SPORTS[old].drills.some(x => x[0] === d.name)) d.sport = old; });
    // multi-sport academy: existing batches keep their sport; the main sport is only the default for new batches
    if (multi) ac.batches.forEach(b => { if (!b.sport) b.sport = old; });
    ac.sport = p.sport;
    ac.batches.forEach(b => { if (b.sport === p.sport) delete b.sport; });
    if (!C.sportsUsed(ac).includes(old)) { // nobody uses the old sport any more: drop its unused starter drills
      const used = new Set(Object.values(ac.plans).flatMap(x => x.drills || [])), starter = new Set(C.SPORTS[old].drills.map(d => d[0]));
      ac.drills = ac.drills.filter(d => d.sport !== old || used.has(d.id) || !starter.has(d.name));
    }
    C.addStarterDrills(ac, p.sport);
    return { msg: multi ? `Main sport set to ${C.spName(ac, p.sport)}. New batches start with it; your batches keep their sport.` : `Sport set to ${C.spName(ac, p.sport)}. Skills and drills now match.` };
  }
  return { msg: 'Saved' };
});
def('reminders.save', AD, (ac, ctx, p) => {
  if (p.rules) Object.keys(ac.settings.rules).forEach(k => { if (k in p.rules) ac.settings.rules[k] = !!p.rules[k]; });
  if (p.chan) Object.keys(ac.settings.chan).forEach(k => { if (k in p.chan) ac.settings.chan[k] = !!p.chan[k]; });
  if (p.tpl != null) ac.settings.tpl = str(p.tpl, 600) || ac.settings.tpl;
  return { msg: 'Saved' };
});

/* grounds */
def('ground.save', AD, (ac, ctx, p) => {
  const name = need(str(p.name, 80), 'Add the ground name');
  const map = str(p.map, 300);
  if (p.id) { const g = ac.grounds.find(x => x.id === p.id) || err('Ground not found'); g.name = name; g.map = map; }
  else ac.grounds.push({ id: C.id('g'), name, map });
  return { msg: 'Ground saved' };
});
def('ground.delete', AD, (ac, ctx, p) => {
  if (ac.batches.some(b => b.ground === p.id)) err('Move the batches here to another place first');
  ac.grounds = ac.grounds.filter(g => g.id !== p.id); ac.bookings = ac.bookings.filter(b => b.gid !== p.id);
  return { msg: 'Ground removed' };
});
def('booking.add', AM, (ac, ctx, p) => {
  const g = ac.grounds.find(x => x.id === p.gid) || err('Pick a ground');
  if (!isDate(p.date)) err('Pick a date'); if (!/^\d\d:\d\d$/.test(p.time || '')) err('Pick a time');
  const what = need(str(p.what, 80), 'Say what the booking is for');
  const clash = ac.bookings.find(b => b.gid === g.id && b.date === p.date && b.time === p.time) || ac.batches.find(b => b.ground === g.id && b.time === p.time && C.isOn(b, p.date));
  if (clash) err('That slot is taken');
  ac.bookings.push({ id: C.id('k'), gid: g.id, date: p.date, time: p.time, what, by: ctx.name });
  post(ac, ctx, { ico: 'pin', title: `${g.name} booked`, sub: `${T.dayShort(p.date)}, ${T.t12(p.time)} · ${what}`, aud: { roles: ['admin', 'manager', 'coach'] }, href: { admin: 'grounds', manager: 'grounds' } });
  return { msg: 'Slot booked' };
});
def('booking.delete', AM, (ac, ctx, p) => { ac.bookings = ac.bookings.filter(b => b.id !== p.id); return { msg: 'Booking removed' }; });

/* batches */
const coachPair = (ac, p) => { const was = p.id && batch(ac, p.id), ids = Array.isArray(p.coaches) ? p.coaches.slice(0, 30).map(String) : [p.coach, p.coach2].concat((was && was.more) || []); /* an app that was open before the update sends only two: keep the others */ return C.coachSet(ids.filter(id => ac.staff.some(s => s.id === id))); };
def('batch.save', AD, (ac, ctx, p) => {
  const name = need(str(p.name, 40), 'Add the batch name');
  const days = (p.days || []).map(Number).filter(d => d >= 0 && d <= 6); if (!days.length) err('Pick the training days');
  if (!/^\d\d:\d\d$/.test(p.time || '')) err('Pick the start time');
  const fee = num(p.fee, 0, 1000000); if (fee == null) err('Add the monthly fee');
  const g = ac.grounds.find(x => x.id === p.ground) || ac.grounds[0];
  const data = { name, age: str(p.age, 40), days: [...new Set(days)], time: p.time, mins: num(p.mins, 30, 240) || 60, ground: g ? g.id : '', ...coachPair(ac, p), branch: str(p.branch, 40).replace(/\s+/g, ' '), fee, tint: C.TINTS.includes(p.tint) ? p.tint : C.TINTS[ac.batches.length % 5] };
  if (data.branch) { const same = C.branches(ac).find(x => x.toLowerCase() === data.branch.toLowerCase()); if (same) data.branch = same; } /* 'ryan' joins the existing 'Ryan' branch */
  const before = C.sportsUsed(ac), was = p.id ? batch(ac, p.id) : null, sp = C.SPORTS[p.sport] ? p.sport : was ? C.batchSport(ac, was.id) : C.mainSport(ac);
  data.sport = sp === C.mainSport(ac) ? undefined : sp;
  if (sp === 'other') { const onm = C.cleanSportName(p.otherName); if (onm) ac.otherName = onm; else if (!ac.otherName) err('Type the name of the sport'); }
  const mn = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), s0 = mn(data.time), e0 = s0 + data.mins;
  ac.batches.filter(x => x.id !== p.id && x.days.some(d => data.days.includes(d)) && s0 < mn(x.time) + (x.mins || 60) && mn(x.time) < e0).forEach(x => {
    if (g && x.ground === g.id) err(`${x.name} is on ${g.name} at that time. Pick another ${C.venueSport(ac).vn.toLowerCase()} or time.`);
    const dup = C.coachIds(data).find(id => C.coaches(x, id)); if (dup) { const c = ac.staff.find(s => s.id === dup); err(`${c ? c.name : 'This coach'} already has ${x.name} at that time.`); }
  });
  if (was && was.branch && data.branch && was.branch !== data.branch && !ac.batches.some(x => x.id !== was.id && (x.branch === was.branch || x.branch === data.branch))) {
    const a = 'b:' + was.branch, z = 'b:' + data.branch;
    ac.staff.forEach(s => { const r = s.pay && s.pay.rates; if (r && r[a] != null) { r[z] = r[a]; delete r[a]; } });
    Object.values(ac.staffAtt).forEach(day => Object.values(day).forEach(r => { if (r.pl) r.pl = r.pl.map(k => k === a ? z : k); }));
  }
  if (p.id) { const b = Object.assign(batch(ac, p.id) || err('Batch not found'), data); if (!b.sport) delete b.sport; if (!b.more) delete b.more; }
  else { const b = { id: C.id('b'), ...data }; if (!b.sport) delete b.sport; if (!b.more) delete b.more; ac.batches.push(b); }
  C.addStarterDrills(ac, sp);
  const added = !before.includes(sp) && C.sportsUsed(ac).length > before.length;
  return { msg: (p.id ? 'Batch saved' : 'Batch added') + (added ? `. ${C.spName(ac, sp)} is an extra sport: its fee is added to your ${ac.plan.type === 'trial' ? 'plan when you buy it' : 'next plan payment'}.` : '') };
});
def('batch.delete', AD, (ac, ctx, p) => {
  if (active(ac).some(x => x.batch === p.id)) err('Move the players in this batch first');
  ac.batches = ac.batches.filter(b => b.id !== p.id); delete ac.plans[p.id];
  return { msg: 'Batch removed' };
});
def('batch.off', AM, (ac, ctx, p) => {
  const b = batch(ac, p.id) || err('Batch not found'); if (!isDate(p.date)) err('Pick a date');
  b.off = b.off || []; const on = b.off.includes(p.date);
  b.off = on ? b.off.filter(d => d !== p.date) : [...b.off, p.date].slice(-60);
  if (!on) post(ac, ctx, { ico: 'calendar', title: `No ${b.name} session on ${T.dayShort(p.date)}`, sub: str(p.why, 120) || 'Session cancelled', aud: { roles: ['admin', 'manager'], pids: active(ac).filter(x => x.batch === b.id).map(x => x.id), sids: C.coachIds(b) }, href: { parent: 'home', coach: 'home' } });
  return { msg: on ? 'Session back on' : 'Session cancelled. Parents told.' };
});

/* staff */
function cleanPay(ac, p, was) {
  const type = ['session', 'place'].includes(p.payType) ? p.payType : 'month', o = { type, amt: num(p.payAmt, 0) || 0 };
  if (type === 'place') { const ok = new Set(C.places(ac).map(x => x[0])), r = Object.assign({}, (was || {}).rates); Object.entries(p.rates || {}).slice(0, 60).forEach(([k, v]) => { if (!ok.has(k)) return; const n = v === '' || v == null ? null : num(v, 0, 1000000); if (n == null) delete r[k]; else r[k] = n; }); o.rates = r; }
  return o;
}
def('staff.add', AD, (ac, ctx, p, env) => {
  const name = need(str(p.name, 60), 'Add the name'); const email = str(p.email, 120).toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) err('Add a real email. They log in with it.');
  if (ac.staff.some(s => s.email === email)) err('This email is already on your staff');
  const role = p.role === 'manager' ? 'manager' : 'coach';
  const pw = ownPw(p.pw);
  const u = env.ensureUser({ email, name, pw: pw || undefined });
  if (pw && u.created) u.temp = pw;
  const s = { id: C.id('s'), uid: u.uid, name, email, phone: str(p.phone, 20), role, title: str(p.title, 40) || (role === 'manager' ? 'Manager' : 'Coach'), pay: cleanPay(ac, p), joined: T.date(ctx.now) };
  ac.staff.push(s); env.link(u.uid, ac.id, role, s.id);
  const login = { email, temp: u.temp };
  env.mail(email, `You are on ${ac.name} in Veyra Academy`, `Hi ${name},\n\n${ac.name} added you as ${s.title}.\nLog in: ${env.url}/#login\nEmail: ${email}\n${u.temp ? 'Password: ' + u.temp + '\n(Change it after you log in.)' : 'Use your existing Veyra Academy password or Google.'}\n`);
  return { msg: `${name} added`, data: { login, name } };
});
def('staff.update', AD, (ac, ctx, p) => {
  const s = staffOf(ac, p.id) || err('Not found');
  if (p.name != null) s.name = need(str(p.name, 60), 'Add the name');
  if (p.phone != null) s.phone = str(p.phone, 20);
  if (p.title != null) s.title = str(p.title, 40) || s.title;
  if (p.payType) s.pay = cleanPay(ac, p, s.pay);
  return { msg: 'Saved' };
});
def('staff.remove', AD, (ac, ctx, p, env) => {
  const s = staffOf(ac, p.id) || err('Not found'); const was = ac.batches.filter(b => C.coaches(b, s.id)).map(b => b.id);
  ac.batches.forEach(b => { if (C.coaches(b, s.id)) { Object.assign(b, C.coachSet(C.coachIds(b).filter(id => id !== s.id))); if (!b.more) delete b.more; } });
  ac.staff = ac.staff.filter(x => x.id !== s.id); env.unlink(s.uid, ac.id, s.role);
  ac.staffGone = [Object.assign({}, s, { goneAt: ctx.now, batches: was })].concat((ac.staffGone || []).filter(x => x.id !== s.id)).slice(0, 100);
  return { msg: `${s.name} removed. They can no longer log in to your academy.` };
});
/* 1.30.0: bring back a coach or manager removed by mistake (same login, attendance and salary history) */
def('staff.back', AD, (ac, ctx, p, env) => {
  const g = (ac.staffGone || []).find(x => x.id === p.id) || err('Not found'); if (ac.staff.some(x => x.uid && x.uid === g.uid)) err('This person is already in your staff');
  const s = Object.assign({}, g); const bs = s.batches || []; delete s.goneAt; delete s.batches; ac.staff.push(s); ac.staffGone = ac.staffGone.filter(x => x.id !== g.id);
  if (s.uid && env.link) env.link(s.uid, ac.id, s.role, s.id);
  let n = 0; bs.forEach(id => { const b = batch(ac, id); if (b && !C.coaches(b, s.id)) { Object.assign(b, C.coachSet(C.coachIds(b).concat(s.id))); n++; } });
  return { msg: `${s.name} is back${n ? ` and coaching ${n} batch${n > 1 ? 'es' : ''} again` : ''}. They can log in again.` };
});
def('staff.reset', AD, (ac, ctx, p, env) => {
  const s = staffOf(ac, p.id) || err('Not found'); const temp = env.resetPw(s.uid, ownPw(p.pw));
  env.mail(s.email, 'Your new Veyra Academy password', `Hi ${s.name},\n\nYour new password is ${temp}\nLog in: ${env.url}/#login\n`);
  return { msg: 'New password made', data: { login: { email: s.email, temp }, name: s.name } };
});
const withPlaces = (ac, r, s, d) => { if (r.s === 'P' || r.s === 'L') { const k = C.placesOn(ac, s.id, d); if (k.length) r.pl = k; } };
def('staff.mark', AM, (ac, ctx, p) => {
  const s = staffOf(ac, p.sid) || err('Not found'); const today = T.date(ctx.now);
  const d = p.d && /^\d{4}-\d\d-\d\d$/.test(p.d) ? p.d : today;
  if (d !== today && ctx.role !== 'admin') err('Only the admin can change other days');
  if (d > today) err('Pick today or an earlier day');
  if (!['P', 'L', 'A', 'off', ''].includes(p.s)) err('Bad mark');
  const day = ac.staffAtt[d] = ac.staffAtt[d] || {}; const was = day[s.id];
  if (p.s === '') { delete day[s.id]; return {}; }
  day[s.id] = { s: p.s, t: p.s === 'P' || p.s === 'L' ? (was && was.t) || (d === today ? T.clock(ctx.now) : null) : null, by: ctx.name }; withPlaces(ac, day[s.id], s, d);
  if (p.s === 'A' && d === today) post(ac, ctx, { ico: 'whistle', title: `${s.name} marked absent today`, sub: 'By ' + ctx.name, aud: { roles: ['admin', 'manager'] }, href: { admin: 'staff', manager: 'staffatt' } });
  return {};
});
def('staff.leave', AD, (ac, ctx, p) => {
  const s = staffOf(ac, p.sid) || err('Not found'); const ok = x => /^\d{4}-\d\d-\d\d$/.test(x || '');
  if (!ok(p.from)) err('Pick the first day of leave'); const to = ok(p.to) ? p.to : p.from; if (to < p.from) err('The last day is before the first day');
  const n = Math.round((Date.parse(to) - Date.parse(p.from)) / 864e5) + 1; if (n > 62) err('Leave can be at most 62 days at a time');
  for (let i = 0; i < n; i++) { const d = T.add(p.from, i); const day = ac.staffAtt[d] = ac.staffAtt[d] || {};
    if (p.clear) { if (day[s.id] && day[s.id].s === 'H') delete day[s.id]; } else day[s.id] = { s: 'H', paid: !!p.paid, why: str(p.why, 80), by: ctx.name }; }
  if (p.clear) return { msg: `Leave removed for ${s.name}` };
  post(ac, ctx, { ico: 'whistle', title: `${s.name} on leave`, sub: `${T.short(p.from)}${to !== p.from ? ' to ' + T.short(to) : ''}${p.paid ? ' · paid' : ' · unpaid'}`, aud: { roles: ['admin', 'manager'], sids: [s.id] }, href: { admin: 'staff', manager: 'staffatt' } });
  return { msg: `${s.name} on leave for ${n} day${n === 1 ? '' : 's'}${p.paid ? ' (paid)' : ' (unpaid)'}` };
});
def('coach.checkin', ['coach', 'manager'], (ac, ctx) => {
  if (!ac.selfCheckin) err('Your admin marks attendance for coaches');
  const s = staffOf(ac, ctx.sid) || err('Not found'); const d = T.date(ctx.now);
  const day = ac.staffAtt[d] = ac.staffAtt[d] || {};
  if (day[s.id] && day[s.id].t) err('You are already checked in');
  const first = C.sessionsOn(ac, d).find(b => C.coaches(b, s.id));
  let st = 'P'; if (first) { const [h, m] = first.time.split(':').map(Number); const now = new Date(ctx.now + IST); if (now.getUTCHours() * 60 + now.getUTCMinutes() > h * 60 + m) st = 'L'; }
  day[s.id] = { s: st, t: T.clock(ctx.now), by: s.name }; withPlaces(ac, day[s.id], s, d);
  post(ac, ctx, { ico: 'whistle', title: `${s.name} checked in${st === 'L' ? ' late' : ''}`, sub: `${T.clock(ctx.now)}${first ? ' · ' + first.name + ' at ' + T.t12(first.time) : ''}`, aud: { roles: ['admin', 'manager'] }, href: { admin: 'staff', manager: 'staffatt' } });
  return { msg: `Checked in at ${T.clock(ctx.now)}` };
});
def('salary.paid', AD, (ac, ctx, p) => {
  const s = staffOf(ac, p.sid) || err('Not found'); const m = p.m || T.date(ctx.now).slice(0, 7);
  const sal = C.salaryFor(ac, s, m, T.date(ctx.now));
  ac.salaries[m] = ac.salaries[m] || {}; if (ac.salaries[m][s.id]) { delete ac.salaries[m][s.id]; return { msg: 'Marked unpaid' }; }
  const amt = p.amt != null && p.amt !== '' ? num(p.amt, -1) : sal.amt; if (amt < 0) err('Enter the amount paid');
  ac.salaries[m][s.id] = { amt, at: ctx.now, note: str(p.note, 80) };
  return { msg: `${s.name}'s salary marked paid` };
});

/* players */
/* parent login for a player's parent email: makes the account, links it and emails the parent */
const whoName = pl => pl.parentName && !/^(parent|guardian)$/i.test(pl.parentName) ? pl.parentName : pl.name; /* 1.20.2: adult players log in as themselves */
function giveParentLogin(ac, pl, pe, env) {
  const u = env.ensureUser({ email: pe, name: whoName(pl) });
  if (pl.parentUid && pl.parentUid !== u.uid && !active(ac).some(x => x !== pl && x.parentUid === pl.parentUid)) env.unlink(pl.parentUid, ac.id, 'parent');
  pl.parentUid = u.uid; pl.parentEmail = pe; env.link(u.uid, ac.id, 'parent');
  const b = batch(ac, pl.batch) || { name: 'your batch' };
  env.mail(pe, `${ac.name}: your parent app`, `Hi ${whoName(pl)},\n\n${pl.name} is now in ${b.name} at ${ac.name}.\nSee attendance, pay fees by UPI and get notices in the Veyra Academy app.\nOpen: ${env.url}/#login\nEmail: ${pe}\n${u.temp ? 'Password: ' + u.temp : 'Use your existing password or Google.'}\nOn your phone, tap Add to Home Screen to install it.\n`);
  return { email: pe, temp: u.temp };
}
/* 1.21.0: change a joining date. Earlier dates never add old fees (billFrom keeps the first billed month); a later date cannot hide a month that is already paid */
function setJoined(ac, pl, d, ctx) {
  const today = T.date(ctx.now); if (!isDate(d)) err('Pick the joining date'); if (d > today) err('The joining date cannot be in the future');
  const was = pl.joined || today;
  if (d.slice(0, 7) > was.slice(0, 7)) { const paid = Object.entries(pl.fees || {}).filter(([m, f]) => f.st === 'paid' && !C.oldMonth(pl, m) && m < d.slice(0, 7)).map(([m]) => m).sort(); if (paid.length) err(`${pl.name}'s fee for ${T.monthName(paid[0])} is already paid. Pick a date in or before that month.`); }
  if (d < was && !pl.billFrom) pl.billFrom = C.billMonths(ac, pl, today).filter(m => !C.oldMonth(pl, m))[0] || was.slice(0, 7);
  pl.joined = d;
}
/* only the owner; '' or 0 removes it. Not changed once the parent has paid it or sent a payment for it */
function setOld(ac, pl, v, ctx) {
  const amt = v === '' || v == null ? 0 : num(v, 0, 10000000); if (amt == null) err('Previous pending fees must be a number');
  const f = pl.old ? (pl.fees[pl.old.m] || {}) : {};
  if (pl.old && pl.old.amt === amt) return;
  if (pl.old && f.st === 'paid') { if (!amt) return; err(`${pl.name}'s previous dues are already paid. Use Record a payment for anything else.`); }
  if (pl.old && f.st === 'verify') err(`A payment for ${pl.name}'s previous dues is being checked. Approve or reject it first.`);
  if (!amt) { if (pl.old) { delete pl.fees[pl.old.m]; delete pl.old; } return; }
  if (pl.old) { delete pl.fees[pl.old.m]; pl.old.amt = amt; return; }
  let m = T.addMonth(C.billMonths(ac, pl, T.date(ctx.now))[0] || T.date(ctx.now).slice(0, 7), -1); while (pl.fees[m]) m = T.addMonth(m, -1);
  pl.old = { m, amt, at: T.date(ctx.now), by: ctx.name };
}
function savePlayer(ac, ctx, p, env, existing) {
  const name = need(str(p.name, 60), 'Add the player name');
  const b = batch(ac, p.batch) || err('Pick a batch');
  const data = { name, batch: b.id, no: num(p.no, 0, 999) || 0, dob: isDate(p.dob) ? p.dob : '', fee: p.fee === '' || p.fee == null ? null : num(p.fee, 0) };
  let login = null;
  const pe = str(p.parentEmail, 120).toLowerCase();
  if (pe && !/^\S+@\S+\.\S+$/.test(pe)) err('Parent email does not look right');
  if (existing) { Object.assign(existing, data); if (isDate(p.joined) && p.joined !== existing.joined) setJoined(ac, existing, p.joined, ctx); }
  const pl = existing || { id: C.id('p'), ...data, joined: isDate(p.joined) ? p.joined : T.date(ctx.now), fees: {}, med: {}, docs: {} };
  pl.parentName = str(p.parentName, 60) || pl.parentName || 'Parent';
  pl.parentPhone = str(p.parentPhone, 20);
  if (p.addr !== undefined) pl.addr = str(p.addr, 200);
  if (p.old !== undefined && ctx.role === 'admin') setOld(ac, pl, p.old, ctx);
  if (pe && pe !== pl.parentEmail) login = giveParentLogin(ac, pl, pe, env);
  if (!existing) ac.players.push(pl);
  return { pl, login };
}
def('player.add', AM, (ac, ctx, p, env) => {
  const { pl, login } = savePlayer(ac, ctx, p, env, null);
  if (p.admId) { const a = ac.adm.find(x => x.id === p.admId); if (a) { a.s = 'enrolled'; a.pid = pl.id; a.at = ctx.now; } }
  const b = batch(ac, pl.batch);
  post(ac, ctx, { ico: 'players', title: `${pl.name} joined ${b.name}`, sub: 'Added by ' + ctx.name, aud: { roles: ['admin', 'manager'], sids: C.coachIds(b) }, href: { admin: 'players', coach: 'home' } });
  return { msg: `${pl.name} added`, data: { login, name: whoName(pl), pid: pl.id } };
});
def('player.import', AD, (ac, ctx, p, env) => {
  const rows = Array.isArray(p.rows) ? p.rows.slice(0, 500) : []; if (!rows.length) err('No players found in the file');
  const byName = n => { const k = String(n || '').trim().toLowerCase(); return ac.batches.find(b => b.name.toLowerCase() === k) || (!k && ac.batches.length === 1 ? ac.batches[0] : null); };
  let added = 0; const bad = []; const logins = [];
  rows.forEach((r, i) => {
    try { const b = byName(r.batch) || err(r.batch ? `No batch called "${str(r.batch, 40)}"` : 'Batch is empty');
      const { pl, login } = savePlayer(ac, ctx, Object.assign({}, r, { batch: b.id }), env, null); added++; if (login) logins.push(login.email); }
    catch (e) { bad.push({ row: i + 2, name: str(r.name, 60), why: e.message }); }
  });
  if (added) post(ac, ctx, { ico: 'players', title: `${added} players imported`, sub: 'Added by ' + ctx.name, aud: { roles: ['admin', 'manager'] }, href: { admin: 'players' } });
  return { msg: added ? `${added} player${added === 1 ? '' : 's'} added${bad.length ? `, ${bad.length} skipped` : ''}` : 'No players added', data: { added, bad, parents: logins.length } };
});
def('player.update', AD, (ac, ctx, p, env) => { const ex = playerOf(ac, p.id) || err('Player not found'); const { login } = savePlayer(ac, ctx, p, env, ex); return { msg: 'Player saved', data: login && login.temp ? { login, name: ex.parentName } : null }; });
def('player.joined', AD, (ac, ctx, p) => {
  const ids = Array.isArray(p.pids) ? p.pids.slice(0, 1000) : []; if (!ids.length) err('Pick at least one player');
  if (!isDate(p.date)) err('Pick the joining date'); if (p.date > T.date(ctx.now)) err('The joining date cannot be in the future');
  let n = 0; const skip = [];
  ids.forEach(id => { const pl = playerOf(ac, id); if (!pl) return; try { setJoined(ac, pl, p.date, ctx); n++; } catch (e) { skip.push(pl.name); } });
  if (!n && skip.length) err(`Could not change it: ${skip.slice(0, 3).join(', ')}${skip.length > 3 ? ' and others' : ''} already paid a month before that date`);
  return { msg: `Joining date set for ${n} player${n === 1 ? '' : 's'}${skip.length ? `. Skipped ${skip.length} (already paid a later month)` : ''}. ${C.feesFrom(ac) < C.startMonth(ac) ? `Fees start from ${T.monthName(C.feesFrom(ac))}, so bills from then are added.` : 'No old fees were added.'}` };
});
def('player.break', AD, (ac, ctx, p) => {
  const pl = playerOf(ac, p.id) || err('Player not found'); pl.breaks = pl.breaks || [];
  if (p.remove != null) { pl.breaks.splice(+p.remove, 1); return { msg: `Break removed. ${pl.name} is back on fees and attendance.` }; }
  const mm = x => /^\d{4}-\d\d$/.test(x || ''); if (!mm(p.from)) err('Pick the first month of the break');
  const to = mm(p.to) ? p.to : ''; if (to && to < p.from) err('The last month is before the first month');
  if (pl.breaks.some(b => b.from <= (to || '9999-12') && (!b.to || b.to >= p.from))) err('This overlaps a break already added');
  if (Object.entries(pl.fees || {}).some(([m, f]) => f.st === 'paid' && !C.oldMonth(pl, m) && m >= p.from && (!to || m <= to))) err('A month in this break is already paid. Pick other months.');
  pl.breaks.push({ from: p.from, to, why: str(p.why, 80), by: ctx.name, at: ctx.now }); pl.breaks.sort((a, b) => a.from.localeCompare(b.from));
  ac.queue = ac.queue.filter(x => !(x.pid === pl.id && !x.old && x.m >= p.from && (!to || x.m <= to)));
  Object.keys(pl.fees || {}).forEach(m => { if (pl.fees[m].st === 'verify' && !C.oldMonth(pl, m) && m >= p.from && (!to || m <= to)) delete pl.fees[m]; });
  post(ac, ctx, { ico: 'players', title: `${pl.name} is on a break`, sub: `${T.monthOnly(p.from)}${to ? (to !== p.from ? ' to ' + T.monthOnly(to) : '') : ' until further notice'} · no fee for these months`, aud: { pids: [pl.id], roles: ['admin'] }, href: { parent: 'fees', admin: 'players' } });
  return { msg: `${pl.name} is on a break. No fee for those months.` };
});
def('player.leave', AD, (ac, ctx, p, env) => {
  const pl = playerOf(ac, p.id) || err('Player not found'); pl.left = T.date(ctx.now);
  if (pl.parentUid && !active(ac).some(x => x.parentUid === pl.parentUid)) env.unlink(pl.parentUid, ac.id, 'parent');
  return { msg: `${pl.name} moved to past players` };
});
/* 1.30.0: bring back a player moved to past players by mistake */
def('player.back', AD, (ac, ctx, p, env) => {
  const pl = ac.players.find(x => x.id === p.id && x.left) || err('Player not found');
  delete pl.left; if (!batch(ac, pl.batch)) err('Their batch was removed. Make a batch first, then bring them back.');
  if (pl.parentUid && env.link) env.link(pl.parentUid, ac.id, 'parent');
  return { msg: `${pl.name} is back in ${batch(ac, pl.batch).name}. ${pl.parentUid ? 'Their parent can log in again.' : ''}`.trim() };
});
def('parent.reset', AD, (ac, ctx, p, env) => {
  const pl = playerOf(ac, p.id) || err('Player not found'); if (!pl.parentUid) err('This player has no parent email yet');
  const temp = env.resetPw(pl.parentUid, ownPw(p.pw));
  env.mail(pl.parentEmail, 'Your new Veyra Academy password', `Hi ${pl.parentName},\n\nYour new password is ${temp}\nLog in: ${env.url}/#login\n`);
  return { msg: 'New password made', data: { login: { email: pl.parentEmail, temp }, name: pl.parentName } };
});

/* attendance */
def('att.save', STAFF, (ac, ctx, p) => {
  const b = batch(ac, p.bid) || err('Batch not found');
  if (!coachOwns(ac, ctx, b.id)) err('Only the coach of this batch can mark it', 403);
  const d = isDate(p.date) && ctx.role !== 'coach' ? p.date : T.date(ctx.now);
  if (d > T.date(ctx.now)) err('You cannot mark a future session');
  if (d < T.add(T.date(ctx.now), ctx.role === 'manager' ? -30 : -62)) err(ctx.role === 'manager' ? 'Managers can change attendance up to 30 days back. Ask the owner for older days.' : 'You can change attendance up to 2 months back');
  const tell = p.notify !== false; /* 1.21.0: "Message parents" switch; off = save quietly */
  const list = active(ac).filter(x => x.batch === b.id); const marks = {};
  list.forEach(x => { const v = (p.marks || {})[x.id]; if (['P', 'L', 'A'].includes(v)) marks[x.id] = v; });
  const left = list.length - Object.keys(marks).length; if (left > 0) err(`Mark all ${list.length} players first (${left} left)`);
  const day = ac.att[d] = ac.att[d] || {}; const first = !day[b.id];
  const prev = (day[b.id] || {}).marks || {};
  const log = ((day[b.id] || {}).log || (day[b.id] ? [{ by: day[b.id].by, at: day[b.id].at }] : [])).concat([{ by: ctx.name, at: ctx.now, q: tell ? undefined : 1 }]).slice(-8);
  day[b.id] = { marks, at: ctx.now, by: ctx.name, log };
  const A_ = list.filter(x => marks[x.id] === 'A'), L_ = list.filter(x => marks[x.id] === 'L');
  const pres = list.length - A_.length;
  post(ac, ctx, { ico: 'check', title: `${b.name} ${first ? 'marked' : 'updated'}: ${pres} of ${list.length} present`, sub: `${T.dayShort(d)} · by ${ctx.name}`, aud: { roles: ['admin', 'manager'], sids: C.coachIds(b) }, href: { admin: 'attendance', manager: 'attendance' } });
  if (tell) list.forEach(x => {
    const v = marks[x.id]; if (prev[x.id] === v) return;
    if (v === 'A') post(ac, ctx, { ico: 'bell', title: `${x.name} was marked absent`, sub: `${b.name}, ${T.dayShort(d)} at ${T.t12(b.time)}`, aud: { pids: [x.id] }, href: { parent: 'attendance' } });
    else if (v === 'L') post(ac, ctx, { ico: 'clock', title: `${x.name} came late`, sub: `${b.name}, ${T.dayShort(d)}`, aud: { pids: [x.id] }, href: { parent: 'attendance' } });
    else if (prev[x.id]) post(ac, ctx, { ico: 'check', title: `${x.name} is now marked present`, sub: `${b.name}, ${T.dayShort(d)}`, aud: { pids: [x.id] }, href: { parent: 'attendance' } });
  });
  if (!tell) return { msg: 'Saved quietly. No parent was messaged.' };
  return { msg: A_.length ? `Saved. ${A_.length} parent${A_.length === 1 ? '' : 's'} told about an absence.` : 'Saved. Nobody was absent, so no parent was messaged.' };
});

/* fees */
def('fee.pay', ['parent'], (ac, ctx, p) => {
  const pl = playerOf(ac, p.pid) || err('Player not found'); if (pl.parentUid !== ctx.uid) err('Not your child', 403);
  const utr = String(p.utr || '').replace(/\s/g, ''); const shot = !utr && /^([a-f0-9]{24}|demo)$/.test(String(p.shot || '')) ? String(p.shot) : '';
  if (!shot && !/^\d{12}$/.test(utr)) err(`The transaction ID has 12 digits. You typed ${utr.length}.`);
  if (utr && (ac.queue.some(q => q.utr === utr) || ac.payments.some(x => x.utr === utr))) err('This transaction ID was already sent');
  if (!/^\d{4}-\d{2}$/.test(String(p.m || ''))) err('Pick the month to pay');
  const today = T.date(ctx.now); const bill = C.billFor(ac, pl, p.m, today);
  if (!C.billMonths(ac, pl, today).includes(p.m) || !['due', 'overdue'].includes(bill.st)) err('This bill is not open');
  pl.fees[p.m] = { st: 'verify', amt: bill.amt, utr, shot };
  ac.queue.unshift({ id: C.id('q'), pid: pl.id, old: bill.old, m: p.m, amt: bill.amt, utr, shot, at: ctx.now, by: ctx.name });
  post(ac, ctx, { ico: 'upi', title: `UPI payment from ${pl.parentName}`, sub: `₹${bill.amt.toLocaleString('en-IN')} for ${pl.name} · ${bill.old ? 'Previous dues' : T.monthOnly(p.m)} · ${utr ? 'ID ' + utr : 'screenshot sent'}`, aud: { roles: ['admin'] }, href: { admin: 'fees' } });
  return { msg: 'Sent. The academy will confirm soon.' };
});
function receipt(ac, ctx, pl, m, amt, via, utr, env, o) {
  o = o || {}; const old = C.oldMonth(pl, m) ? 1 : undefined, part = old && !['paid', 'waived'].includes((pl.fees[m] || {}).st) && amt < pl.old.amt; const nm = { m, old }; const at = o.at || ctx.now; /* 1.22.0: o.at = the day it was really paid (imports), o.quiet = no bell entry and no email */
  ac.receiptSeq = (ac.receiptSeq || 0) + 1;
  const no = `R-${T.date(ctx.now).slice(0, 4)}-${pad(ac.receiptSeq).padStart(4, '0')}`;
  if (part) { pl.old.amt -= amt; delete pl.fees[m]; } /* part of the previous dues paid: the rest stays open */
  else pl.fees[m] = { st: 'paid', amt, at, via, receipt: no };
  ac.payments.unshift({ id: C.id('r'), pid: pl.id, m, old, amt, via, utr: utr || '', at, receipt: no, by: ctx.name });
  if (o.quiet) return no;
  post(ac, ctx, { ico: 'receipt', title: old ? `Previous dues received for ${pl.name}` : `${T.monthOnly(m)} fee received for ${pl.name}`, sub: `₹${amt.toLocaleString('en-IN')} · ${via} · receipt ${no}${part ? ` · ₹${pl.old.amt.toLocaleString('en-IN')} left` : ''}`, aud: { pids: [pl.id] }, href: { parent: 'fees' } });
  if (pl.parentEmail && ac.settings.chan.email) env.mail(pl.parentEmail, `Receipt ${no} from ${ac.name}: ₹${amt.toLocaleString('en-IN')} for ${pl.name}`, `Hi ${pl.parentName},\n\nWe received ₹${amt.toLocaleString('en-IN')} for ${pl.name}'s ${old ? 'previous dues' : T.monthName(m) + ' fee'} (${via}).\n${part ? `Still pending: ₹${pl.old.amt.toLocaleString('en-IN')}\n` : ''}Receipt: ${no}\nThe PDF receipt is attached.\nNo GST charged.\n\n${ac.name}\n`, null, { receipt: ac.payments[0].id });
  return no;
}
/* everything a receipt shows (email, PDF, app) for one payment */
C.receiptData = (ac, payId) => {
  const x = (ac.payments || []).find(y => y.id === payId); if (!x) return null;
  const pl = (ac.players || []).find(y => y.id === x.pid) || { name: 'Player', parentName: '' }; const b = batch(ac, pl.batch); const sp = C.spName(ac, C.batchSport(ac, pl.batch));
  const amt = '₹' + Number(x.amt || 0).toLocaleString('en-IN'), date = T.full(T.date(x.at)), via = String(x.via || 'Cash');
  return { id: x.id, org: ac.name, place: ac.place || '', color: ac.color || '', no: x.receipt, billTo: pl.name, billSub: [pl.parentName && pl.parentName !== 'Parent' ? 'Parent: ' + pl.parentName : '', [b && b.name, sp].filter(Boolean).join(' · ')].filter(Boolean),
    meta: [['Receipt no.', x.receipt], ['Date paid', date], ['Payment method', via]].concat(x.utr ? [[/upi/i.test(via) ? 'UPI ref' : 'Reference', x.utr]] : []).concat(x.by ? [['Received by', x.by]] : []),
    rows: [[x.old ? 'Previous dues' : 'Monthly fee', [b && b.name, sp].filter(Boolean).join(' · '), x.old ? 'Earlier months' : T.monthName(x.m), amt]], total: amt, amt: x.amt, month: C.billName(x), via, utr: x.utr || '', date, parent: pl.parentName || '', player: pl.name,
    stampSub: date.toUpperCase(), notes: ['Thank you! Your payment is received.', 'No GST charged. This receipt is made by computer and needs no signature.'], foot: 'Made with Veyra Academy · academy.veyracreatives.com' };
};
/* 1.30.0: undo a payment marked paid by mistake (cash, UPI approve, mark many paid, import). The fee is due again and totals drop. */
def('fee.undo', AD, (ac, ctx, p) => {
  const x = (ac.payments || []).find(y => y.id === p.id) || err('This payment is already removed');
  const pl = ac.players.find(y => y.id === x.pid); const f = pl && pl.fees[x.m];
  if (pl) { if (f && f.st === 'paid' && f.receipt === x.receipt) delete pl.fees[x.m]; else if (x.old && pl.old) pl.old.amt += x.amt; }
  ac.payments = ac.payments.filter(y => y.id !== x.id);
  ac.undone = [Object.assign({}, x, { undoneAt: ctx.now, undoneBy: ctx.name, why: str(p.why, 120) })].concat(ac.undone || []).slice(0, 300);
  if (pl) post(ac, ctx, { ico: 'x', title: `Receipt ${x.receipt} cancelled`, sub: `${x.old ? 'Previous dues' : T.monthOnly(x.m) + ' fee'} for ${pl.name} is open again. It was marked paid by mistake.`, aud: { pids: [pl.id] }, href: { parent: 'fees' } });
  return { msg: `Payment removed. ${pl ? pl.name + "'s " : ''}${x.old ? 'previous dues are' : T.monthOnly(x.m) + ' fee is'} due again. Receipt ${x.receipt} is cancelled.` };
});
/* 1.30.0: a UPI payment rejected by mistake goes back to "To check" */
def('fee.unreject', AD, (ac, ctx, p) => {
  const q = (ac.rejected || []).find(y => y.id === p.id) || err('Not found');
  const pl = playerOf(ac, q.pid) || err('Player not found'); const st = (pl.fees[q.m] || {}).st;
  if (st === 'paid' || st === 'verify') err(st === 'paid' ? 'This month is already paid' : 'The parent already sent this month again');
  pl.fees[q.m] = { st: 'verify', amt: q.amt, utr: q.utr, shot: q.shot }; const back = Object.assign({}, q); delete back.rejAt; delete back.rejBy;
  ac.queue.unshift(back); ac.rejected = ac.rejected.filter(y => y.id !== q.id);
  post(ac, ctx, { ico: 'ok', title: `Sorry, your payment for ${pl.name} is being checked again`, sub: 'It was rejected by mistake. No need to pay again.', aud: { pids: [pl.id] }, href: { parent: 'fees' } });
  return { msg: `Back in "To check". ${pl.parentName || 'The parent'} is told it was a mistake.` };
});
def('fee.approve', AD, (ac, ctx, p, env) => {
  const q = ac.queue.find(x => x.id === p.id) || err('Already handled');
  const pl = ac.players.find(x => x.id === q.pid) || err('Player not found');
  ac.queue = ac.queue.filter(x => x.id !== q.id);
  const no = receipt(ac, ctx, pl, q.m, q.amt, 'UPI', q.utr, env);
  return { msg: `Approved ₹${q.amt.toLocaleString('en-IN')}. Receipt ${no} sent to ${pl.parentName}.` };
});
def('fee.reject', AD, (ac, ctx, p) => {
  const q = ac.queue.find(x => x.id === p.id) || err('Already handled');
  const pl = ac.players.find(x => x.id === q.pid);
  ac.queue = ac.queue.filter(x => x.id !== q.id); ac.rejected = [Object.assign({}, q, { rejAt: ctx.now, rejBy: ctx.name })].concat(ac.rejected || []).slice(0, 100);
  if (pl) { delete pl.fees[q.m]; post(ac, ctx, { ico: 'x', title: `We could not find your payment for ${pl.name}`, sub: `${q.utr ? 'ID ' + q.utr + '. ' : ''}${str(p.why, 120) || (q.utr ? 'Please check the ID in your UPI app and send it again.' : 'Please check the payment in your UPI app and send it again.')}`, aud: { pids: [pl.id] }, href: { parent: 'fees' } }); }
  return { msg: `Rejected. ${pl ? pl.parentName : 'The parent'} is asked to check the payment.` };
});
def('fee.record', AD, (ac, ctx, p, env) => {
  const pl = playerOf(ac, p.pid) || err('Pick a player'); const today = T.date(ctx.now);
  const m = p.m || (C.openBills(ac, pl, today)[0] || {}).m || err('Nothing due for this player'); if (!/^\d{4}-\d\d$/.test(m)) err('Pick a month');
  const bill = C.billFor(ac, pl, m, today); if (bill.st === 'paid') err('Already paid'); if (bill.st === 'break') err(`${pl.name} is on a break in ${T.monthOnly(m)}. Remove the break first.`);
  const amt = num(p.amt, 0) || bill.amt;
  ac.queue = ac.queue.filter(x => !(x.pid === pl.id && x.m === m));
  const wasOld = C.oldMonth(pl, m) ? pl.old.amt : 0;
  const no = receipt(ac, ctx, pl, m, amt, str(p.via, 30) || 'Cash', '', env);
  return { msg: `Saved. Receipt ${no} sent.${wasOld > amt ? ` ₹${(wasOld - amt).toLocaleString('en-IN')} of the previous dues is still pending.` : ''}` };
});
def('fee.waive', AD, (ac, ctx, p) => {
  if (!/^\d{4}-\d\d$/.test(String(p.m || ''))) err('Pick a month'); const pl = playerOf(ac, p.pid) || err('Player not found'); const f = pl.fees[p.m] || {};
  if (f.st === 'paid') err('Already paid');
  if (f.st === 'waived') { delete pl.fees[p.m]; return { msg: 'Fee is due again' }; }
  pl.fees[p.m] = { st: 'waived' }; ac.queue = ac.queue.filter(x => !(x.pid === pl.id && x.m === p.m));
  return { msg: `${C.oldMonth(pl, p.m) ? 'Previous dues' : T.monthOnly(p.m) + ' fee'} waived for ${pl.name}` };
});
/* 1.22.0: mark many players paid (or waived) for one month at once */
def('fee.bulk', AD, (ac, ctx, p, env) => {
  const m = String(p.m || ''); if (!/^\d{4}-\d\d$/.test(m)) err('Pick a month');
  const ids = Array.isArray(p.pids) ? p.pids.slice(0, 1000) : []; if (!ids.length) err('Pick at least one player');
  const waive = p.mode === 'waive', via = str(p.via, 30) || 'Cash', today = T.date(ctx.now); let n = 0, sum = 0; const skip = [];
  ids.forEach(id => { const pl = playerOf(ac, id); if (!pl) return;
    if (!C.billMonths(ac, pl, today).includes(m)) { skip.push(pl.name); return; }
    const b = C.billFor(ac, pl, m, today); if (!['due', 'overdue', 'verify'].includes(b.st)) { skip.push(pl.name); return; }
    ac.queue = ac.queue.filter(x => !(x.pid === pl.id && x.m === m));
    if (waive) pl.fees[m] = { st: 'waived' }; else { receipt(ac, ctx, pl, m, b.amt, via, '', env, { quiet: !p.notify }); sum += b.amt; }
    n++; });
  if (!n) err('Nothing to change. These players have no open bill for ' + T.monthName(m) + '.');
  return { msg: waive ? `${T.monthOnly(m)} fee waived for ${n} player${n === 1 ? '' : 's'}` : `${n} marked paid · ₹${sum.toLocaleString('en-IN')}${p.notify ? '. Receipts sent.' : ''}`, data: { n, skip } };
});
/* 1.22.0: payments from a sheet (Player, Month, Amount, Paid by, Paid on). check:true only previews */
def('fee.import', AD, (ac, ctx, p, env) => {
  const rows = Array.isArray(p.rows) ? p.rows.slice(0, 3000) : []; if (!rows.length) err('No payments found in the file');
  const today = T.date(ctx.now), key = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); const act = active(ac);
  const ok = [], bad = [], seen = {}; let sum = 0;
  rows.forEach((r, i) => {
    const row = i + 2, name = str(r.name, 60);
    try {
      if (!name) err('Player name is empty');
      let hits = act.filter(x => key(x.name) === key(name));
      if (hits.length > 1 && r.batch) hits = hits.filter(x => key((batch(ac, x.batch) || {}).name) === key(r.batch));
      if (!hits.length) err('No player with this name');
      if (hits.length > 1) err(`${hits.length} players have this name. Add a Batch column.`);
      const pl = hits[0], m = C.parseMonth(r.month); if (!m) err(r.month ? `Could not read the month "${str(r.month, 20)}". Use Nov 2026 or 2026-11.` : 'Month is empty');
      if (pl.old && m <= pl.old.m) err(`${pl.name} has previous dues that cover ${T.monthName(m)}. Use Record a payment.`);
      if (!C.billMonths(ac, pl, today).includes(m)) err(m < C.feesFrom(ac) ? `${T.monthName(m)} is before fees start (${T.monthName(C.feesFrom(ac))}). Change "Fees start from" in Settings.` : m > today.slice(0, 7) ? 'This month has not come yet' : `${pl.name} joined in ${T.monthName((pl.joined || today).slice(0, 7))}. Set the real joining date first.`);
      if (seen[pl.id + m]) err(`Same player and month as row ${seen[pl.id + m]}`); seen[pl.id + m] = row;
      const b = C.billFor(ac, pl, m, today); if (b.st === 'paid') err(`${T.monthName(m)} is already paid`); if (b.st === 'break') err(`On a break in ${T.monthName(m)}`);
      const amt = r.amt === '' || r.amt == null ? b.amt - (b.late || 0) : num(r.amt, 0, 1000000); if (amt == null || amt <= 0) err('Amount is not a number');
      const d = isDate(r.date) ? r.date : ''; if (d && d > today) err('Paid on date is in the future');
      const via = /upi|gpay|phonepe|paytm/i.test(r.via || '') ? 'UPI' : /bank|neft|imps|rtgs|transfer/i.test(r.via || '') ? 'Bank transfer' : /cheque|check/i.test(r.via || '') ? 'Cheque' : 'Cash';
      ok.push({ pl, m, amt, via, at: d ? Date.parse(d + 'T06:30:00Z') : 0, row }); sum += amt;
    } catch (e) { bad.push({ row, name, why: e.message }); }
  });
  const prev = ok.slice(0, 8).map(x => ({ name: x.pl.name, m: x.m, amt: x.amt, via: x.via, at: x.at ? T.date(x.at) : '' }));
  if (p.check) return { data: { n: ok.length, sum, bad, prev } };
  if (!ok.length) err('No payments could be added. See the reasons in the list.');
  ok.forEach(x => { ac.queue = ac.queue.filter(q => !(q.pid === x.pl.id && q.m === x.m)); receipt(ac, ctx, x.pl, x.m, x.amt, x.via, '', env, { quiet: true, at: x.at || ctx.now }); });
  post(ac, ctx, { ico: 'receipt', title: `${ok.length} past payments imported`, sub: `₹${sum.toLocaleString('en-IN')} · by ${ctx.name}`, aud: { roles: ['admin'] }, href: { admin: 'fees' } });
  return { msg: `${ok.length} payment${ok.length === 1 ? '' : 's'} added · ₹${sum.toLocaleString('en-IN')}${bad.length ? `, ${bad.length} skipped` : ''}`, data: { added: ok.length, sum, bad } };
});
def('fee.remind', AD, (ac, ctx, p, env) => {
  const today = T.date(ctx.now);
  if (!p.pid && !targetOk(ac, p.to)) err('Pick who gets the reminder');
  const targets = active(ac).filter(pl => (p.pid ? pl.id === p.pid : C.inTarget(ac, pl, p.to))).map(pl => ({ pl, open: C.openBills(ac, pl, today).filter(b => b.st !== 'verify') })).filter(x => x.open.length);
  if (!targets.length) err(p.to && p.to !== 'all' && !p.pid ? `Nobody in ${C.targetName(ac, p.to)} owes anything right now` : 'Nobody owes anything right now');
  const out = [];
  targets.forEach(({ pl, open }) => {
    const b = open[0], amt = open.reduce((t, x) => t + x.amt, 0);
    const text = C.fillTpl(ac, pl, b, amt);
    if (ac.settings.chan.app) post(ac, ctx, { ico: 'bell', title: `Fee reminder: ₹${amt.toLocaleString('en-IN')} for ${pl.name}`, sub: open.map(x => x.old ? 'Previous dues' : T.monthOnly(x.m)).join(', ') + (b.st === 'overdue' ? ' · overdue' : ' · due ' + T.short(b.due)), aud: { pids: [pl.id] }, href: { parent: 'fees' } });
    if (ac.settings.chan.email && pl.parentEmail) env.mail(pl.parentEmail, `Fee reminder from ${ac.name}`, text);
    out.push({ pid: pl.id, name: pl.parentName, phone: pl.parentPhone || '', text });
  });
  ac.reminded[today] = (ac.reminded[today] || 0) + targets.length;
  return { msg: `Reminder sent to ${targets.length} parent${targets.length === 1 ? '' : 's'}${p.to && p.to !== 'all' && !p.pid ? ' in ' + C.targetName(ac, p.to) : ''}`, data: { wa: ac.settings.chan.wa ? out : [] } };
});
C.fillTpl = (ac, pl, b, amt) => { const old = amt > b.amt ? 'pending fees' : 'previous dues'; return ac.settings.tpl.replace(/{parent}/g, (pl.parentName || 'Parent').split(' ')[0]).replace(/{player}/g, pl.name.split(' ')[0]).replace(/{month} fees?\b/g, x => b.old ? old : x).replace(/{month}/g, b.old ? old : T.monthOnly(b.m)).replace(/{amount}/g, '₹' + (amt || b.amt).toLocaleString('en-IN')).replace(/{due}/g, T.short(b.due || b.m + '-05')).replace(/{academy}/g, ac.name); };

/* notices */
def('notice.post', STAFF, (ac, ctx, p, env) => {
  const title = need(str(p.title, 100), 'Add a title'); const body = str(p.body, 1500);
  let to = p.to || 'all'; const br = String(to).startsWith('br:');
  if (ctx.role === 'coach' && !(to !== 'all' && to !== 'coaches' && !br && coachOwns(ac, ctx, to))) err('Coaches can post to their own batches');
  const b = br ? { name: C.targetName(ac, to) } : batch(ac, to);
  if (to !== 'all' && to !== 'coaches' && (br ? !targetOk(ac, to) : !b)) err('Pick who gets it');
  const n = { id: C.id('n'), title, body, to, tag: str(p.tag, 20) || 'Notice', at: ctx.now, by: ctx.name };
  ac.notices.unshift(n); if (ac.notices.length > 200) ac.notices.length = 200;
  const pids = to === 'coaches' ? [] : active(ac).filter(x => C.inTarget(ac, x, to)).map(x => x.id);
  post(ac, ctx, { ico: 'megaphone', title, sub: (body || '').slice(0, 90), aud: { roles: to === 'coaches' ? ['admin', 'manager', 'coach'] : ['admin', 'manager', 'coach'], pids }, href: { admin: 'notices', manager: 'notices', coach: 'notices', parent: 'notices' } });
  if (ac.settings.chan.email && to !== 'coaches') { const seen = new Set(); active(ac).filter(x => pids.includes(x.id) && x.parentEmail).forEach(x => { if (seen.has(x.parentEmail)) return; seen.add(x.parentEmail); env.mail(x.parentEmail, `${ac.name}: ${title}`, `${body}\n\n${ac.name}`); }); }
  return { msg: `Notice posted to ${to === 'all' ? 'all parents' : to === 'coaches' ? 'coaches' : b.name + (br ? '' : '')}` };
});
def('notice.delete', AM, (ac, ctx, p) => { ac.notices = ac.notices.filter(n => n.id !== p.id); return { msg: 'Notice removed' }; });

/* offers: the owner or manager sends an offer (fee discount, holiday camp, kit sale...) to parents.
   Parents see it in Offers and get a phone notification (web push), unless they turned offer notifications off. */
C.OFFER_KINDS = [['fee', 'Fee discount'], ['camp', 'Holiday camp'], ['kit', 'Kit sale'], ['friend', 'Bring a friend'], ['event', 'Clinic or event'], ['other', 'Other offer']];
C.offerKind = k => (C.OFFER_KINDS.find(x => x[0] === k) || C.OFFER_KINDS[5])[1];
const offersOf = ac => { if (!Array.isArray(ac.offers)) ac.offers = []; if (!ac.offerMute || typeof ac.offerMute !== 'object') ac.offerMute = {}; return ac.offers; };
C.offerLive = (o, today) => !o.ended && (!o.until || o.until >= today);
// to = 'all' | batch id | 'sport:<key>' (an academy that runs more than one sport)
const offerPids = (ac, to) => active(ac).filter(x => to === 'all' || x.batch === to || (to.startsWith('sport:') && C.batchSport(ac, x.batch) === to.slice(6))).map(x => x.id);
C.offerTo = (ac, to) => to === 'all' ? 'All parents' : to.startsWith('sport:') ? (C.SPORTS[to.slice(6)] ? C.spName(ac, to.slice(6)) : 'Sport') + ' parents' : ((batch(ac, to) || {}).name || 'Batch') + ' parents';
def('offer.post', AM, (ac, ctx, p, env) => {
  offersOf(ac);
  const title = need(str(p.title, 80), 'Add a title for the offer'); const body = str(p.body, 1000);
  const kind = C.OFFER_KINDS.some(x => x[0] === p.kind) ? p.kind : 'other';
  const to = str(p.to, 40) || 'all';
  if (to !== 'all' && !(to.startsWith('sport:') && C.sportsUsed(ac).includes(to.slice(6))) && !batch(ac, to)) err('Pick who gets the offer');
  const price = p.price === '' || p.price == null ? null : num(p.price, 0, 1e7), was = p.was === '' || p.was == null ? null : num(p.was, 0, 1e7);
  if (price != null && was != null && was <= price) err('The regular price should be more than the offer price');
  const today = T.date(ctx.now); let until = isDate(p.until) ? p.until : '';
  if (until && until < today) err('Pick a last day from today on');
  const pids = offerPids(ac, to); if (!pids.length) err('No players there yet, so no parent would get it');
  const uids = [...new Set(active(ac).filter(x => pids.includes(x.id) && x.parentUid).map(x => x.parentUid))];
  const on = uids.filter(u => !ac.offerMute[u]);
  const o = { id: C.id('o'), kind, title, body, price, was, until, to, at: ctx.now, by: ctx.name, reach: pids.length, apps: uids.length, int: {} };
  ac.offers.unshift(o); if (ac.offers.length > 100) ac.offers.length = 100;
  const pidsOn = pids.filter(id => { const x = playerOf(ac, id); return !(x && x.parentUid && ac.offerMute[x.parentUid]); });
  const priceTxt = price != null ? `₹${price.toLocaleString('en-IN')}${was != null ? ` (was ₹${was.toLocaleString('en-IN')})` : ''}` : '';
  const sub = [priceTxt, until ? 'till ' + T.short(until) : '', body].filter(Boolean).join(' · ').slice(0, 110);
  post(ac, ctx, { ico: 'gift', title: `Offer: ${title}`, sub, aud: { roles: ['admin', 'manager'], pids: pidsOn }, href: { parent: 'offers', admin: 'offers', manager: 'offers' } });
  if (env && env.push && on.length) env.push(on, { title: `${ac.name}: ${title}`, body: sub || C.offerKind(kind), url: '/#parent-offers-' + ac.id, tag: 'offer-' + o.id });
  return { msg: `Offer sent to ${C.offerTo(ac, to).replace(' parents', '')} parents${uids.length - on.length ? ` (${uids.length - on.length} turned offer notifications off, they still see it in Offers)` : ''}`, data: { id: o.id } };
});
def('offer.end', AM, (ac, ctx, p) => { const o = offersOf(ac).find(x => x.id === p.id) || err('Offer not found'); o.ended = ctx.now; return { msg: 'Offer ended. Parents no longer see it.' }; });
def('offer.delete', AM, (ac, ctx, p) => { offersOf(ac); ac.offers = ac.offers.filter(x => x.id !== p.id); return { msg: 'Offer removed' }; });
def('offer.interest', ['parent'], (ac, ctx, p) => {
  const o = offersOf(ac).find(x => x.id === p.id) || err('This offer has ended');
  if (!C.offerLive(o, T.date(ctx.now))) err('This offer has ended');
  const kids = myKids(ac, ctx); const pids = offerPids(ac, o.to).filter(id => kids.includes(id)); if (!pids.length) err('This offer is not for your child');
  o.int = o.int || {};
  if (o.int[ctx.uid]) { delete o.int[ctx.uid]; return { msg: 'Removed. The academy will not call you about it.' }; }
  const names = pids.map(id => playerOf(ac, id).name);
  o.int[ctx.uid] = { at: ctx.now, name: ctx.name, pids };
  post(ac, ctx, { ico: 'gift', title: `${ctx.name} is interested: ${o.title}`, sub: 'Parent of ' + names.join(', '), aud: { roles: ['admin', 'manager'] }, href: { admin: 'offers', manager: 'offers' } });
  return { msg: 'Sent. The academy will get in touch with you.' };
});
// parent opt-out: no phone notifications and no bell entry for offers (offers still show in Offers)
def('offer.mute', ['parent'], (ac, ctx, p) => { offersOf(ac); if (p.off) ac.offerMute[ctx.uid] = ctx.now; else delete ac.offerMute[ctx.uid]; return { msg: p.off ? 'Offer notifications are off' : 'Offer notifications are on' }; });

/* admissions */
def('adm.add', AM, (ac, ctx, p) => {
  const n = need(str(p.n, 60), 'Add the child\'s name');
  ac.adm.push({ id: C.id('e'), n, age: str(p.age, 20), parent: str(p.parent, 60), phone: str(p.phone, 20), src: str(p.src, 30) || 'Walk-in', fee: num(p.fee, 0) || 0, s: 'enquiry', note: str(p.note, 200), at: ctx.now });
  post(ac, ctx, { ico: 'board', title: `New enquiry: ${n}`, sub: `${str(p.age, 20)} · ${str(p.src, 30) || 'Walk-in'}`, aud: { roles: ['admin', 'manager'] }, href: { admin: 'admissions', manager: 'admissions' } });
  return { msg: `${n} added to Enquiry` };
});
def('adm.move', AM, (ac, ctx, p) => {
  const a = ac.adm.find(x => x.id === p.id) || err('Not found');
  if (!['enquiry', 'trial', 'fees', 'enrolled', 'lost'].includes(p.s)) err('Bad stage');
  a.s = p.s; a.at = ctx.now; if (p.trial) a.trial = str(p.trial, 40);
  return {};
});
def('adm.update', AM, (ac, ctx, p) => { const a = ac.adm.find(x => x.id === p.id) || err('Not found'); ['n', 'age', 'parent', 'phone', 'src', 'note', 'trial'].forEach(k => { if (p[k] != null) a[k] = str(p[k], 200); }); if (p.fee != null) a.fee = num(p.fee, 0) || 0; return { msg: 'Saved' }; });
def('adm.delete', AM, (ac, ctx, p) => { ac.adm = ac.adm.filter(x => x.id !== p.id); return { msg: 'Removed from the board' }; });

/* tournaments */
def('tourn.save', AM, (ac, ctx, p) => {
  const name = need(str(p.name, 80), 'Add the tournament name');
  if (!isDate(p.start)) err('Pick the start date');
  const data = { name, cat: str(p.cat, 20) || 'Cup', batch: (batch(ac, p.batch) || {}).id || '', start: p.start, end: isDate(p.end) ? p.end : p.start, venue: str(p.venue, 80), entry: num(p.entry, 0) || 0, format: str(p.format, 60), sport: C.SPORTS[p.sport] ? p.sport : '' };
  if (data.batch) data.sport = '';
  if (p.id) Object.assign(ac.tournaments.find(t => t.id === p.id) || err('Not found'), data);
  else { ac.tournaments.unshift({ id: C.id('t'), ...data, squad: [], matches: [], result: '' }); if (data.entry) ac.expenses.unshift({ id: C.id('x'), what: name + ' entry', cat: 'Tournament', amt: data.entry, date: T.date(ctx.now) }); }
  return { msg: 'Tournament saved' };
});
def('tourn.result', AM, (ac, ctx, p) => { const t = ac.tournaments.find(x => x.id === p.id) || err('Not found'); t.result = str(p.result, 40); return { msg: 'Saved' }; });
def('tourn.delete', AD, (ac, ctx, p) => { ac.tournaments = ac.tournaments.filter(t => t.id !== p.id); return { msg: 'Tournament removed' }; });
def('tourn.squad', STAFF, (ac, ctx, p) => {
  const t = ac.tournaments.find(x => x.id === p.id) || err('Not found');
  if (ctx.role === 'coach' && !coachOwns(ac, ctx, t.batch)) err('Only the coach of this batch can pick the squad', 403);
  const before = new Set(t.squad); t.squad = (p.squad || []).filter(id => playerOf(ac, id)).slice(0, 40);
  const added = t.squad.filter(id => !before.has(id));
  if (added.length) post(ac, ctx, { ico: 'trophy', title: `Picked for ${t.name}`, sub: `${T.full(t.start)} · ${t.venue}`, aud: { pids: added, roles: ['admin', 'manager'] }, href: { parent: 'matches', admin: 'tournaments', manager: 'tournaments' } });
  return { msg: `Squad saved: ${t.squad.length} players. Parents told.` };
});
def('match.save', AM, (ac, ctx, p) => {
  const t = ac.tournaments.find(x => x.id === p.tid) || err('Not found');
  const vs = need(str(p.vs, 60), 'Add the other team'); if (!isDate(p.date)) err('Pick the date');
  const data = { vs, date: p.date, time: /^\d\d:\d\d$/.test(p.time || '') ? p.time : '', venue: str(p.venue, 80) || t.venue };
  if (p.id) Object.assign(t.matches.find(m => m.id === p.id) || err('Not found'), data);
  else t.matches.push({ id: C.id('m'), ...data, score: null, scorers: [], potm: '' });
  t.matches.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (t.squad.length && !p.id) post(ac, ctx, { ico: 'trophy', title: `Match added: vs ${vs}`, sub: `${t.name} · ${T.dayShort(p.date)}${data.time ? ', ' + T.t12(data.time) : ''}`, aud: { pids: t.squad }, href: { parent: 'matches' } });
  return { msg: 'Match saved' };
});
def('match.delete', AM, (ac, ctx, p) => { const t = ac.tournaments.find(x => x.id === p.tid) || err('Not found'); t.matches = t.matches.filter(m => m.id !== p.id); return { msg: 'Match removed' }; });
def('match.result', STAFF, (ac, ctx, p) => {
  const t = ac.tournaments.find(x => x.id === p.tid) || err('Not found');
  if (ctx.role === 'coach' && !coachOwns(ac, ctx, t.batch)) err('Only the coach of this batch can add results', 403);
  const m = t.matches.find(x => x.id === p.mid) || err('Match not found');
  const tk = C.tournSport(ac, t), hi = ({ cricket: 999, basketball: 300, kabaddi: 200, volleyball: 5, archery: 1500, shooting: 1500, gymnastics: 200, chess: 20, golf: 999, yoga: 200, horseriding: 200, climbing: 100, cycling: 999 })[tk] || 99, each = ({ cricket: 400, basketball: 150, kabaddi: 60, archery: 1500, shooting: 1500 })[tk] || 30;
  const us = num(p.us, 0, hi), them = num(p.them, 0, hi); if (us == null || them == null) err('Add both scores');
  m.score = [us, them];
  m.scorers = (p.scorers || []).filter(s => s && t.squad.includes(s[0]) && +s[1] > 0).map(s => [s[0], Math.min(each, Math.round(+s[1]))]);
  m.assists = (p.assists || []).filter(s => s && t.squad.includes(s[0]) && +s[1] > 0).map(s => [s[0], Math.min(30, Math.round(+s[1]))]);
  m.potm = t.squad.includes(p.potm) ? p.potm : '';
  const res = us > them ? 'won' : us < them ? 'lost' : 'drew';
  post(ac, ctx, { ico: 'trophy', title: `${ac.name.split(' ')[0]} ${res} ${us}–${them} vs ${m.vs}`, sub: t.name + (m.potm ? ` · Player of the match: ${(playerOf(ac, m.potm) || {}).name}` : ''), aud: { roles: ['admin', 'manager', 'coach'], pids: t.squad }, href: { parent: 'matches', admin: 'tournaments', manager: 'tournaments', coach: 'matches' } });
  if (m.potm) post(ac, ctx, { ico: 'star', title: `${(playerOf(ac, m.potm) || {}).name} is player of the match!`, sub: 'Open Matches to see the certificate', aud: { pids: [m.potm] }, href: { parent: 'matches' } });
  return { msg: `Result saved: ${us}–${them}. Parents told.` };
});

/* training */
def('plan.save', STAFF, (ac, ctx, p) => {
  const b = batch(ac, p.bid) || err('Batch not found'); if (!coachOwns(ac, ctx, b.id)) err('Only the coach of this batch can change its plan', 403);
  const drills = (p.drills || []).filter(id => ac.drills.some(d => d.id === id)).slice(0, 12);
  ac.plans[b.id] = { focus: str(p.focus, 80) || 'Training', note: str(p.note, 300), drills, at: ctx.now, by: ctx.name };
  post(ac, ctx, { ico: 'whistle', title: `New training plan for ${b.name}`, sub: ac.plans[b.id].focus, aud: { roles: ['admin', 'manager'], sids: C.coachIds(b) }, href: { coach: 'training', admin: 'training', manager: 'training' } });
  return { msg: 'Plan shared with the coach' };
});
def('drill.add', STAFF, (ac, ctx, p) => { const name = need(str(p.name, 60), 'Add the drill name'); const d = { id: C.id('d'), name, cat: str(p.cat, 20) || 'Other', mins: num(p.mins, 1, 120) || 10 }; if (C.SPORTS[p.sport]) d.sport = p.sport; ac.drills.push(d); return { msg: 'Drill added to the library' }; });

/* progress & health */
def('progress.save', STAFF, (ac, ctx, p) => {
  const pl = playerOf(ac, p.pid) || err('Player not found'); if (!coachOwns(ac, ctx, pl.batch)) err('Only the coach of this batch can rate this player', 403);
  const skills = C.SPORTS[C.batchSport(ac, pl.batch)].skills; const scores = skills.map((_, i) => num((p.scores || [])[i], 1, 5) || 3);
  ac.progress[pl.id] = { skills, scores, note: str(p.note, 500), at: ctx.now, by: ctx.name, m: T.date(ctx.now).slice(0, 7) };
  post(ac, ctx, { ico: 'star', title: `New progress card for ${pl.name}`, sub: 'From ' + ctx.name, aud: { pids: [pl.id] }, href: { parent: 'progress' } });
  return { msg: 'Progress shared with the parent' };
});
def('injury.add', STAFF, (ac, ctx, p) => {
  const pl = playerOf(ac, p.pid) || err('Pick a player'); if (!coachOwns(ac, ctx, pl.batch)) err('Only the coach of this batch can add this', 403);
  const i = { id: C.id('i'), pid: pl.id, what: need(str(p.what, 100), 'Say what happened'), status: ['out', 'light', 'fit'].includes(p.status) ? p.status : 'out', back: isDate(p.back) ? p.back : '', since: T.date(ctx.now), by: ctx.name };
  ac.injuries.unshift(i);
  const b = batch(ac, pl.batch);
  post(ac, ctx, { ico: 'shield', title: `${pl.name}: ${i.what}`, sub: i.status === 'out' ? 'Out of training' + (i.back ? ' until ' + T.short(i.back) : '') : 'Light training only', aud: { roles: ['admin', 'manager'], pids: [pl.id], sids: C.coachIds(b) }, href: { parent: 'progress', admin: 'health', coach: 'home' } });
  return { msg: 'Injury logged. Coach and parent told.' };
});
def('injury.status', STAFF, (ac, ctx, p) => {
  const i = ac.injuries.find(x => x.id === p.id) || err('Not found'); if (!['out', 'light', 'fit'].includes(p.status)) err('Bad status');
  i.status = p.status; if (p.status === 'fit') i.fitOn = T.date(ctx.now);
  const pl = playerOf(ac, i.pid);
  if (pl && p.status === 'fit') post(ac, ctx, { ico: 'ok', title: `${pl.name} is fit to train again`, sub: 'Cleared by ' + ctx.name, aud: { pids: [pl.id], roles: ['admin', 'manager'] }, href: { parent: 'progress' } });
  return { msg: 'Saved' };
});
def('medical.save', ['admin', 'manager', 'parent'], (ac, ctx, p) => {
  const pl = playerOf(ac, p.pid) || err('Player not found'); if (ctx.role === 'parent' && pl.parentUid !== ctx.uid) err('Not your child', 403);
  pl.med = { blood: str(p.blood, 5), allergy: str(p.allergy, 100), note: str(p.note, 200), ename: str(p.ename, 60), ephone: str(p.ephone, 20) };
  if (ctx.role === 'parent') post(ac, ctx, { ico: 'shield', title: `${pl.name}'s medical details updated`, sub: 'By ' + ctx.name, aud: { roles: ['admin', 'manager'], sids: C.coachIds(batch(ac, pl.batch)) }, href: { admin: 'health' } });
  return { msg: 'Medical details saved' };
});
/* the family fills in what the academy is missing: from the WhatsApp link (role 'link', server checks the signed link) or the parent app.
   Only EMPTY fields are filled, so a forwarded link can never change an email, phone or name the academy already has. */
C.BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
C.cleanPhone = v => { let d = String(v || '').replace(/\D/g, ''); if (d.length === 12 && d.startsWith('91')) d = d.slice(2); if (d.length === 11 && d.startsWith('0')) d = d.slice(1); return d.length >= 10 && d.length <= 13 ? d : null; };
def('details.fill', ['link', 'parent'], (ac, ctx, p, env) => {
  const pl = playerOf(ac, p.pid) || err('This player is no longer at the academy');
  if (ctx.role === 'parent' && pl.parentUid !== ctx.uid) err('Not your child', 403);
  const miss = C.missingOf(pl), md = pl.med || {}, today = T.date(ctx.now), ch = {}, got = [];
  // 1. check everything first, so a mistake saves nothing
  const name = str(p.name, 60);
  if (miss.includes('parent') && name) { if (name.length < 2 || /^parent$/i.test(name)) err('Write the parent\'s full name'); ch.parentName = name; got.push('parent name'); }
  if (miss.includes('phone') && str(p.phone, 30)) { ch.parentPhone = C.cleanPhone(p.phone) || err('The WhatsApp number does not look right. Use 10 digits, like 98200 12345.'); got.push('WhatsApp number'); }
  if (miss.includes('dob') && p.dob) { if (!isDate(p.dob) || p.dob >= today || p.dob < '1940-01-01') err('Check the date of birth'); ch.dob = p.dob; got.push('date of birth'); }
  if (miss.includes('emerg')) {
    const en = p.same ? (ch.parentName || (miss.includes('parent') ? '' : pl.parentName)) : str(p.ename, 60), ep = p.same ? (ch.parentPhone || pl.parentPhone) : str(p.ephone, 30);
    if (en || ep || p.same) { if (!en || !ep) err(p.same ? 'Add the parent name and WhatsApp number above, or untick the box and type the emergency contact' : 'Add both the emergency contact name and phone'); ch.ename = md.ename || en; ch.ephone = md.ephone || C.cleanPhone(ep) || err('The emergency phone does not look right'); got.push('emergency contact'); }
  }
  if (!md.blood && p.blood) { if (!C.BLOOD.includes(p.blood)) err('Pick a blood group from the list'); ch.blood = p.blood; got.push('blood group'); }
  if (!md.allergy && str(p.allergy, 100)) { ch.allergy = str(p.allergy, 100); got.push('allergies'); }
  if (!md.note && str(p.note, 200)) { ch.note = str(p.note, 200); got.push('note for the coach'); }
  if (!pl.addr && str(p.addr, 200)) { ch.addr = str(p.addr, 200); got.push('address'); }
  const docs = {}; if (ctx.role === 'link' && p.files) ['photo', 'birth'].forEach(k => { const f = p.files[k]; if (f && f.file && !(pl.docs || {})[k]) { docs[k] = { file: str(f.file, 80), name: str(f.name, 80), at: ctx.now, by: 'Family (WhatsApp link)' }; got.push(k === 'photo' ? 'photo' : 'birth certificate'); } });
  const pe = str(p.email, 120).toLowerCase();
  if (miss.includes('email') && pe) { if (!/^\S+@\S+\.\S+$/.test(pe)) err('The email does not look right'); got.push('email'); }
  if (!got.length) err('Fill in at least one detail');
  // 2. save
  ['parentName', 'parentPhone', 'dob', 'addr'].forEach(k => { if (ch[k]) pl[k] = ch[k]; });
  pl.med = md; ['ename', 'ephone', 'blood', 'allergy', 'note'].forEach(k => { if (ch[k]) md[k] = ch[k]; });
  if (Object.keys(docs).length) pl.docs = Object.assign(pl.docs || {}, docs);
  if (miss.includes('email') && pe) giveParentLogin(ac, pl, pe, env);
  pl.dfill = ctx.now;
  const left = C.missingOf(pl);
  post(ac, ctx, { ico: 'parent', title: `${pl.name}: ${left.length ? 'family added details' : 'details complete'}`, sub: 'Added ' + got.join(', ') + (left.length ? ' · still missing ' + C.missText(left) : ''), aud: { roles: ['admin', 'manager'] }, href: { admin: 'players', manager: 'players' } });
  return { msg: left.length ? 'Saved. Thank you!' : 'All details are in. Thank you!', data: { got, left } };
});
def('details.asked', AM, (ac, ctx, p) => { const ids = Array.isArray(p.pids) ? p.pids.slice(0, 500) : [p.pid]; let n = 0; ids.forEach(id => { const pl = playerOf(ac, id); if (pl) { pl.dreq = ctx.now; n++; } }); return { msg: n === 1 ? 'Marked as asked' : `${n} marked as asked` }; });
def('details.newall', AM, ac => { ac.dgv = (ac.dgv || 0) + 1; return { msg: 'Old group link stopped. Share the new one.' }; });
def('details.newlink', AM, (ac, ctx, p) => { const pl = playerOf(ac, p.pid) || err('Player not found'); pl.dv = (pl.dv || 0) + 1; return { msg: 'Old link stopped. Send the new one.' }; });
def('doc.set', ['admin', 'manager', 'parent'], (ac, ctx, p) => {
  const pl = playerOf(ac, p.pid) || err('Player not found'); if (ctx.role === 'parent' && pl.parentUid !== ctx.uid) err('Not your child', 403);
  if (!C.DOCS.some(d => d[0] === p.key)) err('Unknown form');
  pl.docs = pl.docs || {};
  if (p.file) pl.docs[p.key] = { file: str(p.file, 80), name: str(p.name, 80), at: ctx.now, by: ctx.name };
  else if (p.clear) delete pl.docs[p.key];
  else pl.docs[p.key] = { at: ctx.now, by: ctx.name };
  if (ctx.role === 'parent') post(ac, ctx, { ico: 'copy', title: `${pl.parentName} uploaded ${C.DOCS.find(d => d[0] === p.key)[1].toLowerCase()}`, sub: 'For ' + pl.name, aud: { roles: ['admin', 'manager'] }, href: { admin: 'health' } });
  return { msg: p.clear ? 'Removed' : 'Saved' };
});
def('docs.ask', AM, (ac, ctx) => {
  const miss = active(ac).filter(pl => C.DOCS.some(d => !(pl.docs || {})[d[0]]));
  if (!miss.length) err('Every form is in');
  miss.forEach(pl => post(ac, ctx, { ico: 'copy', title: `Please upload ${pl.name}'s forms`, sub: C.DOCS.filter(d => !(pl.docs || {})[d[0]]).map(d => d[1]).join(', '), aud: { pids: [pl.id] }, href: { parent: 'progress' } }));
  return { msg: `Asked ${miss.length} parents` };
});

/* kit */
def('kit.save', AM, (ac, ctx, p) => {
  const name = need(str(p.name, 60), 'Add the item name');
  const data = { name, have: num(p.have, 0) || 0, min: num(p.min, 0) || 0 };
  if (p.id) Object.assign(ac.kit.find(k => k.id === p.id) || err('Not found'), data); else ac.kit.push({ id: C.id('k'), ...data });
  return { msg: 'Stock saved' };
});
def('kit.qty', AM, (ac, ctx, p) => { const k = ac.kit.find(x => x.id === p.id) || err('Not found'); k.have = Math.max(0, k.have + (+p.d || 0)); return {}; });
def('kit.delete', AM, (ac, ctx, p) => { ac.kit = ac.kit.filter(k => k.id !== p.id); return { msg: 'Removed' }; });
def('kit.give', AM, (ac, ctx, p) => {
  const pl = playerOf(ac, p.pid) || err('Pick a player');
  if (ac.kitGiven[pl.id] && !p.size) { delete ac.kitGiven[pl.id]; return { msg: 'Marked not given' }; }
  ac.kitGiven[pl.id] = { size: str(p.size, 6) || 'M', at: ctx.now };
  return { msg: `Kit given to ${pl.name}` };
});

/* money */
def('expense.add', AD, (ac, ctx, p) => {
  const what = need(str(p.what, 80), 'Add what it was for'); const amt = num(p.amt, 1); if (!amt) err('Add the amount');
  ac.expenses.unshift({ id: C.id('x'), what, cat: str(p.cat, 20) || 'Other', amt, date: isDate(p.date) ? p.date : T.date(ctx.now) });
  return { msg: 'Expense added' };
});
def('expense.delete', AD, (ac, ctx, p) => { ac.expenses = ac.expenses.filter(x => x.id !== p.id); return { msg: 'Expense removed' }; });

/* misc */
def('feed.seen', ALL, (ac, ctx) => { ac.seen[ctx.uid] = ctx.now; return {}; });
def('wish', AM, (ac, ctx, p) => { const pl = playerOf(ac, p.pid) || err('Not found'); post(ac, ctx, { ico: 'gift', title: `Happy birthday, ${pl.name.split(' ')[0]}!`, sub: `From everyone at ${ac.name}`, aud: { pids: [pl.id] }, href: { parent: 'home' } }); return { msg: 'Wishes sent to the family' }; });
def('parent.phone', ['parent'], (ac, ctx, p) => { active(ac).filter(x => x.parentUid === ctx.uid).forEach(x => { x.parentPhone = str(p.phone, 20); }); return { msg: 'Saved' }; });

C.ACTIONS = Object.keys(A);
C.canDo = (type, role) => Object.prototype.hasOwnProperty.call(A, type) && A[type].roles.includes(role);
/* ctx = { uid, role, sid, name, now }. env = { ensureUser, link, unlink, resetPw, mail, url } */
C.logoSrc = (ac, base) => !ac || !ac.logo ? '' : ac.logo.data || `${base || ''}/logo/${ac.id}?v=${ac.logo.v}`;
C.act = (ac, ctx, type, payload, env) => {
  if (env && env.mail) { const m = env.mail; env = Object.assign({}, env, { mail: (to, s, t, h, o) => m(to, s, t, h || null, Object.assign({}, o, { ac })) }); } // emails in the academy's name carry its logo
  const a = Object.prototype.hasOwnProperty.call(A, type) ? A[type] : null; if (!a) err('Unknown action');
  if (!a.roles.includes(ctx.role)) err('Your login cannot do this', 403);
  if (!C.planActive(ac, ctx.now) && type !== 'feed.seen' && type !== 'offer.mute') err(ac.suspended ? 'This academy is paused. Contact marketing@veyracreatives.com' : 'Your plan has ended. Pick a plan in Settings & plan to keep going.', 402);
  const r = a.fn(ac, ctx, payload || {}, env) || {};
  ac.v = (ac.v || 0) + 1; ac.updatedAt = ctx.now;
  return r;
};
C.err = err;
/* 1.20.2: the first venue a new academy gets is named for its sport (existing academies keep their names) */
C.firstVenue = sport => { const S = (C.SPORTS && C.SPORTS[sport]) || {}, w = S.sub || 'venue'; return w === 'court' || w === 'net' || w === 'lane' || w === 'range' ? w[0].toUpperCase() + w.slice(1) + ' 1' : w === 'venue' || w === 'board' ? 'Main venue' : 'Main ' + w; };
C.plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;

/* ---------- boot: what each person is allowed to see ---------- */
C.boot = (ac, me, now, extra) => {
  const today = T.date(now), month = today.slice(0, 7), role = me.role;
  const kids = role === 'parent' ? active(ac).filter(p => p.parentUid === me.uid).map(p => p.id) : [];
  const myBatches = role === 'coach' ? ac.batches.filter(b => C.coaches(b, me.sid)).map(b => b.id) : ac.batches.map(b => b.id);
  const coachFees = role === 'coach' && !!ac.coachFees;
  const seeAllPlayers = role !== 'parent';
  const players = active(ac).filter(p => seeAllPlayers || kids.includes(p.id)).map(p => {
    const mo = C.playerMonth(ac, p, month, today);
    const mine = role !== 'coach' || ac.batches.some(b => b.id === p.batch && C.coaches(b, me.sid)); /* 1.20.1: a coach gets medical details and forms only for their own batches */
    const o = { id: p.id, name: p.name, no: p.no, batch: p.batch, dob: p.dob, joined: p.joined, parentName: p.parentName, att: mo.pct, attN: mo.n, med: mine ? (p.med || {}) : {}, docs: mine ? (p.docs || {}) : {}, brk: C.breakIn(p, month), breaks: role === 'admin' ? (p.breaks || []) : undefined };
    if (role === 'admin' || role === 'manager' || role === 'parent') { o.parentEmail = p.parentEmail || ''; o.parentPhone = p.parentPhone || ''; o.hasApp = !!p.parentUid; }
    if (role === 'admin' || role === 'manager' || role === 'parent') { o.miss = C.missingOf(p); o.addr = p.addr || ''; } if (role === 'admin' || role === 'manager') { o.dreq = p.dreq || 0; o.dfill = p.dfill || 0; }
    if (role === 'coach' && myBatches.includes(p.batch)) o.parentPhone = p.parentPhone || '';
    if (role === 'admin' || role === 'parent' || (coachFees && mine)) { o.bills = C.bills(ac, p, today); o.fee = feeOf(ac, p); o.feeCustom = p.fee != null; }
    if (coachFees && mine) o.owes = C.openBills(ac, p, today).filter(b => b.st !== 'verify' && (!b.due || b.due <= today)).reduce((t, b) => t + b.amt, 0);
    if (role === 'admin') { o.billFrom = p.billFrom || ''; if (p.old) o.old = { amt: p.old.amt, st: (o.bills.find(b => b.old) || {}).st || '', at: p.old.at }; }
    if (role === 'admin') { const cur = o.bills.find(b => b.m === month) || { st: 'none' }; o.cur = cur; o.owes = C.openBills(ac, p, today).filter(b => b.st !== 'verify' && (!b.due || b.due <= today)).reduce((t, b) => t + b.amt, 0); }
    if (role === 'parent') { o.cal = {}; for (let i = 0; i < 3; i++) { const m = T.addMonth(month, -i); o.cal[m] = C.playerMonth(ac, p, m, today).cal; } }
    return o;
  });
  const staff = ac.staff.map(s => {
    const o = { id: s.id, name: s.name, role: s.role, title: s.title };
    if (role !== 'parent') { const st = C.staffMonth(ac, s, month, today); o.today = (ac.staffAtt[today] || {})[s.id] || null; o.days = st.worked; o.of = st.expected; o.leave = st.leave; o.phone = s.phone || ''; }
    if (role === 'admin') { o.email = s.email; o.pay = s.pay; o.sal = C.salaryFor(ac, s, month, today); o.hist = []; for (let i = 1; i <= 6; i++) { const m = T.addMonth(month, -i); const x = C.salaryFor(ac, s, m, today); if (x.paid || x.days || x.leave) o.hist.push({ m, amt: x.amt, paid: x.paid, days: x.days, leave: x.leave }); }
      o.cal = {}; Object.keys(ac.staffAtt).forEach(d => { if (d.slice(0, 7) === month && ac.staffAtt[d][s.id]) o.cal[d] = ac.staffAtt[d][s.id]; }); }
    return o;
  });
  const brOk = n => String(n.to).startsWith('br:') && (role === 'parent' ? players.some(p => C.inTarget(ac, p, n.to)) : myBatches.some(id => C.branchOf(ac, id) === String(n.to).slice(3)));
  const visibleTo = n => role !== 'parent' ? (role !== 'coach' || n.to === 'all' || n.to === 'coaches' || myBatches.includes(n.to) || brOk(n)) : (n.to === 'all' || players.some(p => p.batch === n.to) || brOk(n));
  const feed = ac.feed.filter(f => seesFeed(ac, me, kids, f)).slice(0, 60);
  const seen = ac.seen[me.uid] || 0;
  const att = {}; [today].forEach(d => { att[d] = {}; Object.entries(ac.att[d] || {}).forEach(([bid, r]) => { if (role === 'parent') { const m = {}; kids.forEach(k => { if (r.marks[k]) m[k] = r.marks[k]; }); att[d][bid] = { marks: m, at: r.at, by: r.by }; } else att[d][bid] = r; }); });
  const B = {
    v: ac.v, now, today, month, me: { uid: me.uid, role, sid: me.sid || '', name: me.name, email: me.email || '' },
    academy: { id: ac.id, name: ac.name, logo: C.logoSrc(ac), color: ac.color || '', colorSet: !!ac.colorSet, place: ac.place, sport: ac.sport || 'football', otherName: ac.otherName || '', upi: ac.upi, payee: ac.payee || ac.name, dueDay: ac.dueDay, lateAfter: ac.lateAfter, lateFee: ac.lateFee, feesFrom: C.feesFrom(ac), startMonth: C.startMonth(ac), feesFromOpts: C.feesFromOptions(ac), selfCheckin: !!ac.selfCheckin, coachFees: !!ac.coachFees, settings: role === 'admin' ? ac.settings : coachFees ? { google: ac.settings.google, tpl: ac.settings.tpl } : { google: ac.settings.google } },
    plan: { type: ac.plan.type, until: ac.plan.until, active: C.planActive(ac, now), suspended: !!ac.suspended, daysLeft: Math.max(0, Math.ceil((ac.plan.until - now) / DAY)), sportsPaid: ac.plan.type === 'trial' ? 0 : ac.plan.sports || 1 },
    batches: ac.batches.map(b => ({ ...b, off: (b.off || []).filter(d => d >= T.add(today, -7)) })), grounds: ac.grounds, staff, players, kids, myBatches,
    att, sessionsToday: C.sessionsOn(ac, today).map(b => b.id),
    notices: ac.notices.filter(visibleTo).slice(0, 60),
    tournaments: ac.tournaments.filter(t => role !== 'parent' || !t.batch || players.some(p => p.batch === t.batch) || t.squad.some(id => kids.includes(id))),
    drills: role === 'parent' ? [] : ac.drills, plans: role === 'parent' ? {} : ac.plans,
    progress: Object.fromEntries(Object.entries(ac.progress).filter(([pid]) => role !== 'parent' || kids.includes(pid))),
    injuries: ac.injuries.filter(i => role !== 'parent' || kids.includes(i.pid)),
    feed, unread: feed.filter(f => f.at > seen && f.by !== me.name).length, feedSeenAt: seen,
    skills: C.sportOf(ac).skills, sport: ac.sport || 'football', sports: C.sportList(ac), sportInfo: { name: C.sportOf(ac).name, ball: C.sportOf(ac).ball }, docs: C.DOCS,
    bookings: role === 'parent' ? [] : ac.bookings.filter(b => b.date >= T.add(today, -1)),
    sx: C.sxBoot(ac, role, kids, myBatches, today), sxCfg: { events: Object.fromEntries(C.sportsUsed(ac).map(k => [k, C.sxEvents(k, ac)])) }
  };
  // upcoming 7 days of sessions for coach / parent
  B.week = []; for (let i = 0; i < 8; i++) { const d = T.add(today, i); B.week.push([d, C.sessionsOn(ac, d).map(b => b.id)]); }
  if (role === 'admin' || role === 'manager') {
    B.adm = ac.adm; B.kit = ac.kit; B.kitGiven = ac.kitGiven;
    B.trend = []; for (let i = 13; i >= 0; i--) { const d = T.add(today, -i); let P = 0, n = 0; Object.values(ac.att[d] || {}).forEach(r => Object.values(r.marks).forEach(v => { n++; if (v !== 'A') P++; })); B.trend.push([d, n ? Math.round(P / n * 100) : null]); }
    const yd = T.add(today, -1); B.attYesterday = ac.att[yd] || {}; B.yesterday = yd;
    B.attBack = role === 'manager' ? 30 : 62; /* 1.21.0: past days the owner / manager can mark */
    if (role === 'manager') B.attHistory = Object.fromEntries(Object.entries(ac.att).filter(([d]) => d >= T.add(today, -30) && d <= today));
  }
  if (role === 'coach') { B.kit = ac.kit; const me_ = staffOf(ac, me.sid); if (me_) { const st = C.staffMonth(ac, me_, month, today); B.myMonth = st; } }
  if (role === 'manager') { const me_ = staffOf(ac, me.sid); if (me_) B.myMonth = C.staffMonth(ac, me_, month, today); }
  if (role === 'admin') {
    B.places = C.places(ac);
    B.queue = ac.queue; B.rejected = (ac.rejected || []).filter(q => now - q.rejAt < 30 * 864e5).slice(0, 20); B.staffGone = (ac.staffGone || []).map(x => ({ id: x.id, name: x.name, role: x.role, goneAt: x.goneAt })).slice(0, 30); B.payments = ac.payments.slice(0, 300); B.expenses = ac.expenses; B.salaries = ac.salaries[month] || {};
    B.attHistory = Object.fromEntries(Object.entries(ac.att).filter(([d]) => d >= T.add(today, -62)));
    const rev = []; for (let i = 5; i >= 0; i--) { const m = T.addMonth(month, -i); rev.push([m, ac.payments.filter(x => T.date(x.at).slice(0, 7) === m).reduce((t, x) => t + x.amt, 0)]); }
    B.revenue = rev;
    let billed = 0, onTime = 0; const pm = T.addMonth(month, -1);
    active(ac).forEach(p => { if ((p.joined || today).slice(0, 7) > pm || C.oldMonth(p, pm)) return; const b = C.billFor(ac, p, pm, today); if (b.st === 'waived') return; billed++; if (b.st === 'paid' && T.date(b.at) <= `${pm}-${pad(ac.lateAfter)}`) onTime++; });
    B.onTimeRate = billed ? Math.round(onTime / billed * 100) : null;
    const won = ac.adm.filter(a => a.s === 'enrolled').length, closed = won + ac.adm.filter(a => a.s === 'lost').length;
    B.trialRate = closed ? Math.round(won / closed * 100) : null;
    B.pastPlayers = ac.players.filter(p => p.left).map(p => ({ id: p.id, name: p.name, left: p.left, batch: p.batch }));
    B.reminded = ac.reminded;
  }
  if (role === 'parent') B.payments = ac.payments.filter(x => kids.includes(x.pid));
  { const offs = offersOf(ac);
    if (role === 'parent') {
      const mine = new Set(kids.map(id => (ac.players.find(x => x.id === id) || {}).batch));
      B.offers = offs.filter(o => C.offerLive(o, today) && (o.to === 'all' || mine.has(o.to) || (o.to.startsWith('sport:') && [...mine].some(b => C.batchSport(ac, b) === o.to.slice(6)))))
        .map(o => ({ id: o.id, kind: o.kind, title: o.title, body: o.body, price: o.price, was: o.was, until: o.until, at: o.at, by: o.by, mine: !!(o.int || {})[me.uid] }));
      B.offerMuted = !!ac.offerMute[me.uid];
    } else if (role === 'admin' || role === 'manager') {
      B.offers = offs.map(o => ({ ...o, live: C.offerLive(o, today), toName: C.offerTo(ac, o.to), int: Object.entries(o.int || {}).map(([uid, x]) => { const kid = ac.players.find(p => (x.pids || []).includes(p.id)) || {}; return { uid, at: x.at, name: x.name, kids: (x.pids || []).map(id => (ac.players.find(p => p.id === id) || {}).name).filter(Boolean), phone: kid.parentPhone || '', email: kid.parentEmail || '' }; }).sort((a, b) => b.at - a.at) }));
      B.offerMutedN = Object.keys(ac.offerMute).length;
    } else B.offers = [];
  }
  if (role === 'parent' || role === 'coach') B.queueMine = role === 'parent' ? ac.queue.filter(q => kids.includes(q.pid)) : [];
  return Object.assign(B, extra || {});
};

/* ---------- sport extras (1.12.0): levels/belts + gradings, records and personal bests, fitness tests, weight,
   ratings, ranking ladder, selection trials, per-match player stats, positions, federation IDs, video links.
   Everything is driven by C.SX[sport]; data lives in ac.sx (added lazily, so old academies keep working). ---------- */
const own = (o, k) => typeof k === 'string' && k && o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
const LV_GEN = ['Beginner', 'Intermediate', 'Advanced', 'Competition', 'Elite'];
const T_ = (k, l, u, d) => [k, l, u, d || 'high']; // event: key, label, unit ('time' | 'm' | 'pts' | 'n' | 'kmh' | 'kg' | 'cm' | 'lvl'), better ('low' | 'high')
C.FITNESS = [T_('f30', '30 m sprint', 'time', 'low'), T_('fbeep', 'Beep test level', 'lvl'), T_('fvj', 'Vertical jump', 'cm'), T_('fbj', 'Standing broad jump', 'cm'), T_('fsh', 'Shuttle run 4 × 10 m', 'time', 'low'), T_('fpl', 'Plank hold', 'time'), T_('fsr', 'Sit and reach', 'cm'), T_('fpu', 'Push-ups in 1 minute', 'n')];
const HAND = ['Right-handed', 'Left-handed'];
C.SX = {
  football: { lw: 'Level', lv: LV_GEN, min: 30, pos: ['Goalkeeper', 'Centre-back', 'Full-back', 'Defensive midfielder', 'Central midfielder', 'Winger', 'Striker'], prof: [['foot', 'Stronger foot', ['Right', 'Left', 'Both']]], ev: [T_('jug', 'Juggling (keepy-ups)', 'n'), T_('shotspd', 'Shot speed', 'kmh')], st: [['min', 'Minutes'], ['sot', 'Shots on target'], ['sv', 'Saves'], ['cs', 'Clean sheet (1 = yes)'], ['yc', 'Yellow cards'], ['rc', 'Red cards']], reg: 'AIFF / state FA registration' },
  cricket: { lw: 'Level', lv: LV_GEN, min: 30, pos: ['Batter', 'Pace bowler', 'Spin bowler', 'All-rounder', 'Wicket-keeper'], prof: [['bat', 'Batting', ['Right-hand bat', 'Left-hand bat']], ['bowl', 'Bowling', ['Right-arm fast', 'Right-arm medium', 'Right-arm off-spin', 'Right-arm leg-spin', 'Left-arm fast', 'Left-arm medium', 'Left-arm orthodox', 'Left-arm wrist-spin', 'Does not bowl']]], ev: [T_('bspd', 'Bowling speed', 'kmh'), T_('yoyo', 'Yo-yo test level', 'lvl')], st: [['r', 'Runs'], ['b', 'Balls faced'], ['f4', 'Fours'], ['s6', 'Sixes'], ['out', 'Out (1 = yes)'], ['ov', 'Overs bowled (e.g. 3.2)'], ['rc', 'Runs given'], ['w', 'Wickets'], ['ct', 'Catches'], ['st', 'Stumpings / run-outs']], reg: 'State cricket association registration' },
  badminton: { lw: 'Level', lv: LV_GEN, min: 30, ladder: true, pos: ['Singles', 'Doubles', 'Mixed doubles'], prof: [['hand', 'Plays', HAND]], ev: [T_('smash', 'Smash speed', 'kmh'), T_('fw6', 'Six-corner footwork, 10 rounds', 'time', 'low')], st: [['w', 'Won (1 = yes)'], ['gw', 'Games won'], ['gl', 'Games lost']], reg: 'BAI player ID' },
  tennis: { lw: 'Level', lv: ['Red ball', 'Orange ball', 'Green ball', 'Yellow ball', 'Tournament'], min: 30, ladder: true, pos: ['Singles', 'Doubles'], prof: [['hand', 'Plays', HAND], ['bh', 'Backhand', ['One-handed', 'Two-handed']]], ev: [T_('srv', 'Serve speed', 'kmh'), T_('fs', 'First serves in (of 10)', 'n')], st: [['w', 'Won (1 = yes)'], ['gw', 'Sets won'], ['gl', 'Sets lost'], ['ace', 'Aces'], ['df', 'Double faults']], reg: 'AITA registration' },
  tabletennis: { lw: 'Level', lv: LV_GEN, min: 30, ladder: true, pos: ['Singles', 'Doubles'], prof: [['hand', 'Plays', HAND], ['grip', 'Grip', ['Shakehand', 'Penhold']]], ev: [T_('rally', 'Forehand rally without a miss', 'n')], st: [['w', 'Won (1 = yes)'], ['gw', 'Games won'], ['gl', 'Games lost']], reg: 'TTFI player ID' },
  basketball: { lw: 'Level', lv: LV_GEN, min: 30, pos: ['Point guard', 'Shooting guard', 'Small forward', 'Power forward', 'Centre'], prof: [['hand', 'Shooting hand', HAND]], ev: [T_('ft', 'Free throws (of 10)', 'n'), T_('tp', '3-pointers (of 10)', 'n')], st: [['min', 'Minutes'], ['reb', 'Rebounds'], ['stl', 'Steals'], ['blk', 'Blocks'], ['to', 'Turnovers'], ['pf', 'Fouls']], reg: 'BFI registration' },
  volleyball: { lw: 'Level', lv: LV_GEN, min: 30, pos: ['Setter', 'Outside hitter', 'Opposite', 'Middle blocker', 'Libero'], prof: [], ev: [T_('srvacc', 'Serves in (of 10)', 'n')], st: [['ace', 'Aces'], ['kill', 'Kills'], ['blk', 'Blocks'], ['dig', 'Digs'], ['err', 'Errors']], reg: 'VFI registration' },
  hockey: { lw: 'Level', lv: LV_GEN, min: 30, pos: ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'], prof: [], ev: [T_('drag', 'Drag-flick speed', 'kmh')], st: [['min', 'Minutes'], ['sot', 'Shots on goal'], ['pc', 'Penalty corners won'], ['sv', 'Saves'], ['gc', 'Green cards'], ['yc', 'Yellow cards']], reg: 'Hockey India registration' },
  kabaddi: { lw: 'Level', lv: LV_GEN, min: 30, wt: [55, 70], pos: ['Raider', 'Left corner', 'Right corner', 'Left cover', 'Right cover', 'All-rounder'], prof: [], ev: [], st: [['rp', 'Raid points'], ['tp', 'Tackle points'], ['bp', 'Bonus points'], ['sr', 'Super raids'], ['stk', 'Super tackles']], reg: 'AKFI registration' },
  khokho: { lw: 'Level', lv: LV_GEN, min: 30, pos: ['Chaser', 'Defender', 'All-rounder'], prof: [], ev: [T_('pole', 'Pole dive reach', 'cm')], st: [['cp', 'Chase points (outs)'], ['dt', 'Defence time (seconds)']], reg: 'KKFI registration' },
  swimming: { lw: 'Level', lv: ['Level 1: Water confidence', 'Level 2: Float and kick', 'Level 3: Freestyle 10 m', 'Level 4: Freestyle 25 m + backstroke', 'Level 5: All four strokes', 'Level 6: Squad ready'], min: 12, wtLog: true, pos: [], prof: [['stroke', 'Main stroke', ['Freestyle', 'Backstroke', 'Breaststroke', 'Butterfly', 'Individual medley']]], ev: [T_('s25f', '25 m freestyle', 'time', 'low'), T_('s50f', '50 m freestyle', 'time', 'low'), T_('s100f', '100 m freestyle', 'time', 'low'), T_('s50b', '50 m backstroke', 'time', 'low'), T_('s50br', '50 m breaststroke', 'time', 'low'), T_('s50fl', '50 m butterfly', 'time', 'low'), T_('s100im', '100 m individual medley', 'time', 'low')], st: [['pos', 'Finish position']], reg: 'SFI registration' },
  athletics: { lw: 'Level', lv: LV_GEN, min: 30, pos: ['Sprints', 'Middle distance', 'Long distance', 'Jumps', 'Throws', 'Hurdles'], prof: [], ev: [T_('a60', '60 m', 'time', 'low'), T_('a100', '100 m', 'time', 'low'), T_('a200', '200 m', 'time', 'low'), T_('a400', '400 m', 'time', 'low'), T_('a800', '800 m', 'time', 'low'), T_('a1500', '1500 m', 'time', 'low'), T_('alj', 'Long jump', 'm'), T_('ahj', 'High jump', 'm'), T_('asp', 'Shot put', 'm')], st: [['pos', 'Finish position']], reg: 'AFI athlete UID' },
  skating: { lw: 'Level', lv: ['Beginner', 'Basic 1', 'Basic 2', 'Intermediate', 'Advanced', 'Racing'], min: 16, pos: ['Speed (quad)', 'Speed (inline)', 'Artistic', 'Recreational'], prof: [], ev: [T_('k200', '200 m time trial', 'time', 'low'), T_('k500', '500 m', 'time', 'low'), T_('k1000', '1000 m', 'time', 'low'), T_('kart', 'Routine score', 'pts')], st: [['pos', 'Finish position'], ['sc', 'Routine score']], reg: 'RSFI registration' },
  gymnastics: { lw: 'Level', lv: ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5', 'Level 6', 'Competition'], min: 20, pos: ['Artistic', 'Rhythmic', 'Trampoline', 'Acrobatic'], prof: [], ev: [T_('gfx', 'Floor score', 'pts'), T_('gvt', 'Vault score', 'pts'), T_('gbb', 'Beam score', 'pts'), T_('gub', 'Bars score', 'pts'), T_('gaa', 'All-around score', 'pts')], st: [['sc', 'Routine score'], ['pos', 'Position']], reg: 'GFI registration' },
  martial: { lw: 'Belt', lv: ['White', 'Yellow', 'Orange', 'Green', 'Blue', 'Purple', 'Brown', 'Black (1st Dan)'], min: 24, wt: [30, 35, 40, 45, 50, 55, 60, 67, 75, 84], pos: ['Kata', 'Kumite', 'Both'], prof: [['style', 'Style', ['Shotokan', 'Goju-ryu', 'Shito-ryu', 'Wado-ryu', 'Kyokushin', 'Judo', 'Kung fu', 'Other']]], ev: [T_('kata', 'Kata score', 'pts')], st: [['w', 'Won (1 = yes)'], ['pts', 'Points scored']], reg: 'Karate association ID' },
  taekwondo: { lw: 'Belt', lv: ['White', 'Yellow', 'Green', 'Blue', 'Red', 'Black (1st Dan / Poom)'], min: 24, wt: [33, 37, 41, 45, 49, 53, 57, 61, 65], pos: ['Kyorugi (sparring)', 'Poomsae (forms)', 'Both'], prof: [], ev: [T_('k30', 'Kicks in 30 seconds', 'n'), T_('poom', 'Poomsae score', 'pts')], st: [['w', 'Won (1 = yes)'], ['pts', 'Points scored']], reg: 'Taekwondo federation ID' },
  boxing: { lw: 'Grade', lv: ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Competition'], min: 24, wt: [32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 57, 60, 63, 66, 70, 75, 80], pos: ['Orthodox', 'Southpaw'], prof: [], ev: [T_('p30', 'Punches in 30 seconds', 'n')], st: [['w', 'Won (1 = yes)'], ['ko', 'Won by stoppage (1 = yes)'], ['rds', 'Rounds boxed']], reg: 'BFI boxer ID' },
  wrestling: { lw: 'Grade', lv: ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Competition'], min: 24, wt: [30, 32, 35, 38, 41, 44, 48, 52, 57, 62, 68, 75], pos: ['Freestyle', 'Greco-Roman', 'Women\'s freestyle', 'Mitti (akhada)'], prof: [], ev: [T_('pull', 'Pull-ups', 'n'), T_('rope', 'Rope climb', 'time', 'low')], st: [['w', 'Won (1 = yes)'], ['pin', 'Won by fall (1 = yes)'], ['tp', 'Technical points']], reg: 'WFI registration' },
  archery: { lw: 'Distance level', lv: ['Beginner (5 m)', '10 m', '18 m', '30 m', '50 m', '70 m'], min: 16, pos: ['Indian round', 'Recurve', 'Compound'], prof: [['eq', 'Bow (type, draw weight)', null]], ev: [T_('r10', '10 m round, 36 arrows (of 360)', 'pts'), T_('r18', '18 m round, 36 arrows (of 360)', 'pts'), T_('r30', '30 m round, 36 arrows (of 360)', 'pts'), T_('r50', '50 m round, 36 arrows (of 360)', 'pts')], st: [['sc', 'Score'], ['pos', 'Position']], reg: 'AAI registration' },
  shooting: { lw: 'Level', lv: ['Safety course', 'Basic', 'Marksman', 'Sharpshooter', 'Expert', 'Competition'], min: 16, pos: ['10 m air rifle', '10 m air pistol', '50 m rifle', '25 m pistol', 'Shotgun (trap / skeet)'], prof: [['eq', 'Rifle / pistol (make, serial no.)', null], ['lic', 'Licence or NRAI renewal (no., valid till)', null]], ev: [T_('s10', 'Series of 10 shots (of 109)', 'pts'), T_('s60', '60-shot match (of 654)', 'pts'), T_('s40', '40-shot match (of 436)', 'pts')], st: [['sc', 'Score'], ['pos', 'Position']], reg: 'NRAI shooter ID' },
  chess: { lw: 'Level', lv: ['Beginner', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'], min: 12, ladder: true, rating: 'elo', rl: 'Rating', pos: [], prof: [['style', 'Favourite opening (White)', null]], ev: [T_('elo', 'Rating (FIDE / club)', 'n'), T_('puz', 'Puzzles solved this month', 'n'), T_('pzr', 'Puzzle rating', 'n')], st: [['pts', 'Points (1 win, 0.5 draw)'], ['rd', 'Rounds played']], reg: 'FIDE ID / AICF ID' },
  futsal: { lw: 'Level', lv: LV_GEN, min: 30, pos: ['Goalkeeper', 'Fixo (last defender)', 'Ala (winger)', 'Pivot (target player)'], prof: [['foot', 'Stronger foot', ['Right', 'Left', 'Both']]], ev: [T_('jug', 'Juggling (keepy-ups)', 'n'), T_('shotspd', 'Shot speed', 'kmh'), T_('wallp', 'Wall passes in 30 seconds', 'n')], st: [['min', 'Minutes'], ['sot', 'Shots on target'], ['ast', 'Assists'], ['sv', 'Saves'], ['fl', 'Fouls'], ['yc', 'Yellow cards']], reg: 'AIFF futsal registration' },
  pickleball: { lw: 'Level', lv: ['2.0 Beginner', '2.5 Novice', '3.0 Improver', '3.5 Intermediate', '4.0 Advanced', '4.5 Tournament', '5.0+ Pro'], min: 20, ladder: true, rating: 'dupr', rl: 'DUPR', pos: ['Singles', 'Doubles', 'Mixed doubles'], prof: [['hand', 'Plays', HAND], ['side', 'Doubles side', ['Left (odd)', 'Right (even)', 'Either side']], ['partner', 'Doubles partner', 'P'], ['paddle', 'Paddle (make, model)', null]], ev: [T_('dupr', 'DUPR-style rating (2.00 to 8.00)', 'n'), T_('dink', 'Dinks in a row without a miss', 'n'), T_('drop', 'Third-shot drops into the kitchen (of 10)', 'n'), T_('srvacc', 'Deep serves in (of 10)', 'n')], st: [['w', 'Won (1 = yes)'], ['pf', 'Points for'], ['pa', 'Points against']], reg: 'Pickleball association ID' },
  padel: { lw: 'Level', lv: ['Level 1 Starter', 'Level 2', 'Level 3', 'Level 4', 'Level 5', 'Level 6', 'Level 7 Pro'], min: 20, ladder: true, rating: 'plv', rl: 'Padel rating', pos: ['Right side (drive)', 'Left side (backhand)', 'Either side'], prof: [['hand', 'Plays', HAND], ['partner', 'Doubles partner', 'P'], ['racket', 'Racket (make, shape)', null]], ev: [T_('plv', 'Doubles rating (0.0 to 7.0)', 'n'), T_('bandeja', 'Bandejas in (of 10)', 'n'), T_('vibora', 'Viboras in (of 10)', 'n'), T_('wallx', 'Back-wall balls returned (of 10)', 'n')], st: [['w', 'Won (1 = yes)'], ['gw', 'Sets won'], ['gl', 'Sets lost'], ['gms', 'Games won']], reg: 'Padel association ID' },
  squash: { lw: 'Level', lv: ['Beginner', 'Club', 'Intermediate', 'Advanced', 'State', 'National'], min: 24, ladder: true, rating: 'rkp', rl: 'Ranking points', pos: ['Singles', 'Doubles'], prof: [['hand', 'Plays', HAND], ['racket', 'Racket (make, weight)', null]], ev: [T_('rkp', 'Ranking points (PSA-style, from results)', 'n'), T_('ghost', 'Ghosting, 6 corners × 10', 'time', 'low'), T_('drv', 'Drives into the back box (of 10)', 'n'), T_('rally', 'Rally length without a miss', 'n')], st: [['w', 'Won (1 = yes)'], ['gw', 'Games won'], ['gl', 'Games lost'], ['pts', 'Rally points won'], ['pa', 'Rally points lost']], reg: 'SRFI player ID' },
  yoga: { lw: 'Level', lv: ['Foundation', 'Beginner asanas', 'Intermediate asanas', 'Advanced asanas', 'Competition', 'Teacher training'], min: 24, hours: { ev: 'yhrs', goal: 200, label: 'Certification hours' }, pos: ['Traditional', 'Artistic solo', 'Artistic pair', 'Rhythmic pair', 'Teacher course'], prof: [['style', 'Style', ['Hatha', 'Ashtanga', 'Iyengar', 'Vinyasa', 'Sport yoga']], ['course', 'Course or certificate aimed for', null]], ev: [T_('ysr', 'Sit and reach', 'cm'), T_('yspl', 'Front split gap to the floor', 'cm', 'low'), T_('ybend', 'Backbend hold (chakrasana)', 'time'), T_('yhead', 'Headstand hold (sirsasana)', 'time'), T_('ybal', 'Tree pose balance, eyes closed', 'time'), T_('ysc', 'Asana routine score', 'pts'), T_('yhrs', 'Practice hours (session log)', 'h', 'sum')], st: [['sc', 'Routine score'], ['pos', 'Position']], reg: 'Yoga federation ID' },
  cycling: { lw: 'Level', lv: ['Learner', 'Beginner', 'Club rider', 'Intermediate', 'Advanced', 'Racing'], min: 20, routes: true, pos: ['Road', 'Track', 'Mountain bike (MTB)', 'BMX'], prof: [['bike', 'Bike (make, frame size)', null], ['fit', 'Bike fit (saddle height, reach)', null]], ev: [T_('ckm', 'Ride distance (ride log)', 'km', 'sum'), T_('c10', '10 km time trial', 'time', 'low'), T_('c20', '20 km time trial', 'time', 'low'), T_('cavg', 'Average speed on a group ride', 'kmh'), T_('clong', 'Longest ride', 'km'), T_('cftp', 'FTP power (indoor trainer)', 'w')], st: [['pos', 'Finish position'], ['tm', 'Time (minutes)']], reg: 'CFI licence number' },
  climbing: { lw: 'Level', lv: ['Intro (bouldering)', 'Top-rope climber', 'Top-rope belayer', 'Lead climber', 'Lead belayer', 'Competition'], min: 20, pos: ['Bouldering', 'Lead', 'Speed', 'Combined'], prof: [['belay', 'Belay certificate', ['Not yet', 'Top-rope belay', 'Lead belay', 'Instructor']], ['belayOn', 'Belay checked on (date)', null], ['shoe', 'Shoe size', null]], ev: [T_('cgr', 'Hardest route climbed (French grade)', 'fr'), T_('cbo', 'Hardest boulder (V grade)', 'vg'), T_('croutes', 'Routes climbed (climb log)', 'n', 'sum'), T_('cspd', '15 m speed wall', 'time', 'low'), T_('chang', 'Dead hang', 'time'), T_('cpull', 'Pull-ups', 'n')], st: [['tops', 'Tops'], ['zones', 'Zones'], ['att', 'Attempts'], ['pos', 'Position']], reg: 'IMF / sport climbing ID' },
  golf: { lw: 'Level', lv: ['Beginner', 'Range ready', 'Par-3 course', '9 holes', '18 holes', 'Single-figure handicap', 'Tournament'], min: 20, rating: 'hcp', rl: 'Handicap', scorecard: true, pos: ['Junior', 'Amateur', 'Tournament player'], prof: [['hand', 'Plays', HAND], ['clubs', 'Clubs (set, shaft)', null]], ev: [T_('hcp', 'Handicap index', 'n', 'low'), T_('g18', '18-hole score', 'n', 'low'), T_('g9', '9-hole score', 'n', 'low'), T_('drvc', 'Driver carry', 'm'), T_('putt', 'Putts holed from 2 m (of 10)', 'n'), T_('chip', 'Chips inside 1 m (of 10)', 'n')], st: [['sc', 'Strokes'], ['pos', 'Position']], reg: 'IGU handicap ID' },
  horseriding: { lw: 'Level', lv: ['Lead rein', 'Walk and trot', 'Canter', 'Small jumps', 'Dressage / show jumping', 'Competition'], min: 20, pos: ['Show jumping', 'Dressage', 'Eventing', 'Tent pegging', 'Leisure riding'], prof: [['hat', 'Riding hat (size, checked on)', null], ['allergy', 'Notes for the horse handler', null]], ev: [T_('hjump', 'Highest clear jump', 'cm'), T_('hdres', 'Dressage test score', 'pct'), T_('hflt', 'Show jumping faults', 'n', 'low'), T_('hrides', 'Riding hours (ride log)', 'h', 'sum')], st: [['flt', 'Faults'], ['tm', 'Time (seconds)'], ['pos', 'Position']], reg: 'EFI rider ID' },
  other: { lw: 'Level', lv: LV_GEN, min: 24, pos: [], prof: [], ev: [T_('sc', 'Test score', 'pts')], st: [['pts', 'Points'], ['pos', 'Position']], reg: 'Federation / association ID' }
};
C.SX = Object.assign(Object.create(null), C.SX);
// short list of what is special for a sport (landing page, sport pages)
C.sportSpecials = k => { const X = C.sxOf(k), S = C.SPORTS[k] || C.SPORTS.other, out = [];
  out.push(`${X.lv.length} ${X.lw === 'Belt' ? 'belts' : X.lw.toLowerCase() + 's'}: ${X.lv[0]} to ${X.lv[X.lv.length - 1]}, with gradings and certificates`);
  if (X.rating) out.push(({ elo: 'FIDE / club rating and puzzle rating', dupr: 'DUPR-style rating (2.00 to 8.00)', plv: 'Doubles rating (0 to 7)', rkp: 'PSA-style ranking points', hcp: 'Handicap index worked out from scorecards' })[X.rating]);
  if (X.scorecard) out.push('Per-hole scorecards for 9 or 18 holes');
  if (X.ladder) out.push('Challenge ladder: win and move up');
  if (X.prof.some(p => p[2] === 'P')) out.push('Doubles partner pairing');
  if (X.hours) out.push(`${X.hours.label} towards ${X.hours.goal}`);
  if (X.routes) out.push('Routes with their own records, plus a ride log');
  if (k === 'climbing') out.push('Route and boulder grades (6a+, V3) and belay certificates');
  if (C.ASSETS[k]) out.push(({ horseriding: 'Horse for each rider, vet and farrier log', cycling: 'Bike fit and service log', climbing: 'Rope and harness inspection log' })[k]);
  if (X.wt) out.push('Weight categories from weigh-ins');
  const evs = X.ev.filter(e => e[0] !== X.rating && e[3] !== 'sum').slice(0, k === 'other' ? 1 : 3).map(e => e[1].replace(/ \(.*\)$/, ''));
  if (evs.length) out.push('Personal bests: ' + evs.join(', ').toLowerCase());
  if (X.pos.length) out.push(X.pos.slice(0, 4).join(', ') + (X.pos.length > 4 ? ' and more' : ''));
  if (X.st.length && k !== 'other') out.push('Per-player stats: ' + X.st.slice(0, 3).map(x => x[1].replace(/ \(.*\)$/, '').toLowerCase().replace(/^won$/, 'wins')).join(', '));
  out.push(`${capS(S.sub || 'venue')} booking with a clash check`);
  return out.filter(Boolean); };
const capS = s => s[0].toUpperCase() + s.slice(1);
C.sxOf = k => C.SX[k] || C.SX.other;
C.WEIGHT_SPORTS = ['kabaddi', 'swimming', 'martial', 'taekwondo', 'boxing', 'wrestling'];
// cycling routes the academy rides (ac.sx.routes): each one is its own timed event, so riders get a record per route
C.routeEv = (k, ac) => C.sxOf(k).routes && ac && ac.sx && Array.isArray(ac.sx.routes) ? ac.sx.routes.filter(r => r.sport === k).map(r => T_('rt_' + r.id, `Route: ${r.name} (${r.km} km)`, 'time', 'low')) : [];
C.sxEvents = (k, ac) => C.sxOf(k).ev.concat(C.routeEv(k, ac), C.FITNESS, C.WEIGHT_SPORTS.includes(k) ? [T_('wt', 'Body weight', 'kg', 'none')] : []);
C.sxEvent = (k, ev, ac) => C.sxEvents(k, ac).find(e => e[0] === ev) || C.FITNESS.find(e => e[0] === ev) || (ev === 'wt' ? T_('wt', 'Body weight', 'kg', 'none') : String(ev).startsWith('rt_') ? T_(ev, 'Route (removed)', 'time', 'low') : null);
// climbing grades are stored as a position in these lists (so 'higher is better' works)
C.GRADES = { fr: ['3', '4a', '4b', '4c', '5a', '5a+', '5b', '5b+', '5c', '5c+', '6a', '6a+', '6b', '6b+', '6c', '6c+', '7a', '7a+', '7b', '7b+', '7c', '7c+', '8a', '8a+', '8b', '8b+', '8c', '8c+', '9a'], vg: ['VB', 'V0', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V12', 'V13', 'V14', 'V15'] };
/* things an academy looks after for a sport: horses (riding), bikes (cycling), ropes and harnesses (climbing).
   Each has a log (vet, farrier, service, bike fit, inspection) with a next-due date, and can be given to a rider. */
C.ASSETS = {
  horseriding: { one: 'Horse', many: 'Horses', rider: 'Usual rider', info: [['breed', 'Breed'], ['age', 'Age (years)'], ['ht', 'Height (hands)'], ['temp', 'Temperament, e.g. calm, good for beginners']], logs: ['Vet check', 'Vaccination', 'Deworming', 'Farrier (shoeing)', 'Dental', 'Feed change', 'Injury or rest', 'Exercise'], warn: ['Injury or rest'] },
  cycling: { one: 'Bike', many: 'Bikes', rider: 'Rider', info: [['make', 'Make and model'], ['size', 'Frame size'], ['fit', 'Bike fit (saddle height, reach, cleats)']], logs: ['Service', 'Bike fit', 'Repair', 'Tyres or tubes', 'Chain and gears', 'Brakes'], warn: ['Repair'] },
  climbing: { one: 'Safety gear', many: 'Safety gear', rider: 'Given to', info: [['type', 'Type (rope, harness, helmet, belay device)'], ['made', 'Made or first used (month, year)'], ['len', 'Length or size']], logs: ['Inspection', 'Washed', 'Held a big fall', 'Retired'], warn: ['Held a big fall', 'Retired'] }
};
// handicap index from scorecards (simple World Handicap style: average of the best 40% of the last 20 differentials x 0.96; 9-hole rounds count double)
C.hcpFrom = recs => { const d = recs.filter(r => (r.ev === 'g18' || r.ev === 'g9') && r.card && r.card.par).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 20).map(r => (r.val - r.card.par.reduce((t, x) => t + x, 0)) * (r.ev === 'g9' ? 2 : 1));
  if (d.length < 3) return null; const n = Math.max(1, Math.round(d.length * .4)), best = d.sort((a, b) => a - b).slice(0, n); return Math.round(best.reduce((t, x) => t + x, 0) / n * .96 * 10) / 10; };
// times: '1:05.32' or '65.32' -> seconds; everything else a plain number
C.parseVal = (unit, v) => { const s = String(v == null ? '' : v).trim().replace(',', '.'); if (!s) return null;
  if (C.GRADES[unit]) { const i = C.GRADES[unit].findIndex(g => g.toLowerCase() === s.toLowerCase().replace(/\s+/g, '')); return i < 0 ? null : i; }
  if (unit === 'time') { const p = s.split(':').map(Number); if (p.some(isNaN) || p.length > 3) return null; const sec = p.reduce((t, x) => t * 60 + x, 0); return sec > 0 && sec < 36000 ? Math.round(sec * 100) / 100 : null; }
  const n = Number(s.replace(/[^\d.-]/g, '')); return isNaN(n) || n < 0 || n > 100000 ? null : Math.round(n * 100) / 100; };
C.fmtVal = (unit, v) => { if (v == null) return ''; if (C.GRADES[unit]) return C.GRADES[unit][v] || ''; if (unit === 'time') { const m = Math.floor(v / 60), s = v - m * 60; return m ? `${m}:${s.toFixed(2).padStart(5, '0')}` : `${s.toFixed(2)} s`; }
  return ({ m: v + ' m', cm: v + ' cm', kmh: v + ' km/h', kg: v + ' kg', km: v + ' km', w: v + ' W', h: v + ' h', pct: v + '%', lvl: 'Level ' + v })[unit] || String(v); };
C.ageOn = (dob, today) => { if (!isDate(dob)) return null; let a = +today.slice(0, 4) - +dob.slice(0, 4); if (today.slice(5) < dob.slice(5)) a--; return a; };
// age group by age on 1 January this year (how most Indian federations group juniors)
C.ageGroup = (dob, today) => { const a = C.ageOn(dob, today.slice(0, 4) + '-01-01'); if (a == null) return ''; const g = [8, 10, 12, 14, 16, 17, 19, 21].find(x => a < x); return g ? 'U-' + g : 'Senior'; };
C.weightCat = (k, kg) => { const w = (C.SX[k] || {}).wt; if (!w || !kg) return ''; const lim = w.find(x => kg <= x); return lim ? `Up to ${lim} kg` : `Over ${w[w.length - 1]} kg`; };
const sxData = ac => { const s = ac.sx || (ac.sx = {}); ['recs', 'gradings', 'ladderLog', 'trials', 'assets', 'routes'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; }); if (!s.prof || typeof s.prof !== 'object') s.prof = {}; if (!s.ladders || typeof s.ladders !== 'object') s.ladders = {}; return s; };
C.sxData = sxData;
const profOf = (ac, pid) => { const P = sxData(ac).prof; return own(P, pid) ? P[pid] : (P[pid] = { lv: 0, hist: [], vids: [] }); };
// personal bests: best value per event, plus the latest and the one before it (for the trend arrow)
C.bests = (ac, pid, sport, list) => { const out = {}; (list || sxData(ac).recs.filter(r => r.pid === pid)).slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.at - b.at).forEach(r => {
  const e = C.sxEvent(sport, r.ev, ac); if (!e) return; const o = out[r.ev] || (out[r.ev] = { ev: r.ev, label: e[1], unit: e[2], dir: e[3], n: 0, best: null, last: null, prev: null, bestDate: '' });
  o.n++; o.prev = o.last; o.last = r.val; o.lastDate = r.date; if (e[3] === 'sum') { o.best = Math.round(((o.best || 0) + r.val) * 100) / 100; o.bestDate = r.date; } else if (o.best == null || (e[3] === 'low' ? r.val < o.best : r.val > o.best)) { o.best = r.val; o.bestDate = r.date; } }); return out; };
// sessions attended since the last level change (for "ready for grading")
C.sessionsSince = (ac, pid, from) => { let n = 0; Object.entries(ac.att || {}).forEach(([d, bs]) => { if (d < from) return; Object.values(bs).forEach(r => { const m = r.marks && r.marks[pid]; if (m === 'P' || m === 'L') n++; }); }); return n; };
const oversAdd = (a, b) => { const bl = x => Math.floor(x) * 6 + Math.round((x % 1) * 10); const n = bl(a) + bl(b); return Math.floor(n / 6) + (n % 6) / 10; };
// per-player match stat totals from every tournament (m.stats), plus sport-specific numbers
C.statTotals = (ac, pid) => { const t = { mp: 0 }; (ac.tournaments || []).forEach(tr => tr.matches.forEach(m => { const s = m.stats && m.stats[pid]; if (!s) return; t.mp++; Object.entries(s).forEach(([k, v]) => { t[k] = k === 'ov' ? oversAdd(t[k] || 0, v) : Math.round(((t[k] || 0) + v) * 100) / 100; }); }));
  return C.statDerive(t); };
C.statDerive = t => { if (t.b) t.sr = Math.round((t.r || 0) / t.b * 1000) / 10; if (t.r != null && t.out) t.avg = Math.round(t.r / t.out * 10) / 10;
  if (t.ov) { const balls = Math.floor(t.ov) * 6 + Math.round((t.ov % 1) * 10); t.ovB = balls; if (balls) t.econ = Math.round((t.rc || 0) / (balls / 6) * 100) / 100; }
  return t; };
C.ladderOf = (ac, bid) => { const S = sxData(ac), ids = active(ac).filter(p => p.batch === bid).map(p => p.id); const cur = (S.ladders[bid] || []).filter(id => ids.includes(id)); ids.forEach(id => { if (!cur.includes(id)) cur.push(id); }); return cur; };
C.winLoss = (ac, pid) => { let w = 0, l = 0; sxData(ac).ladderLog.forEach(x => { if (x.w === pid) w++; if (x.l === pid) l++; }); (ac.tournaments || []).forEach(t => t.matches.forEach(m => { const s = m.stats && m.stats[pid]; if (s && s.w != null) { if (s.w >= 1) w++; else l++; } })); return { w, l }; };
const sxPlayer = (ac, ctx, pid) => { const pl = playerOf(ac, pid) || err('Player not found'); if (!coachOwns(ac, ctx, pl.batch)) err('Only the coach of this batch can change this player', 403); return pl; };
const sxDate = (v, ctx) => isDate(v) ? v : T.date(ctx.now);

def('sx.profile', STAFF, (ac, ctx, p) => {
  const pl = sxPlayer(ac, ctx, p.pid), k = C.batchSport(ac, pl.batch), X = C.sxOf(k), pr = profOf(ac, pl.id);
  if (p.pos != null) pr.pos = X.pos.includes(p.pos) ? p.pos : '';
  if (p.reg != null) pr.reg = str(p.reg, 40);
  if (p.prof && typeof p.prof === 'object') { pr.x = pr.x || {}; X.prof.forEach(([key, , opts]) => { if (p.prof[key] == null) return; const v = str(p.prof[key], 80);
    if (opts === 'P') { const mate = v && v !== pl.id ? active(ac).find(x => x.id === v && x.batch === pl.batch) : null; if (v && !mate) err('Pick a partner from the same batch'); pr.x[key] = mate ? mate.id : ''; pr.x[key + 'N'] = mate ? mate.name : ''; return; }
    pr.x[key] = Array.isArray(opts) ? (opts.includes(v) ? v : '') : v; }); }
  return { msg: 'Saved' };
});
def('sx.level', STAFF, (ac, ctx, p) => {
  const pl = sxPlayer(ac, ctx, p.pid), k = C.batchSport(ac, pl.batch), X = C.sxOf(k), pr = profOf(ac, pl.id);
  const lv = num(p.lv, 0, X.lv.length - 1); if (lv == null) err('Pick the level');
  if (lv === (pr.lv || 0) && pr.hist.length) return { msg: 'No change' };
  const date = sxDate(p.date, ctx); pr.lv = lv; pr.hist.unshift({ lv, sport: k, date, by: ctx.name, note: str(p.note, 120) }); pr.hist.length = Math.min(pr.hist.length, 30);
  post(ac, ctx, { ico: 'star', title: `${pl.name} is now ${X.lv[lv]}`, sub: `${X.lw} in ${C.spName(ac, k)} · by ${ctx.name}`, aud: { pids: [pl.id], roles: ['admin'] }, href: { parent: 'progress', admin: 'sport' } });
  return { msg: `${pl.name}: ${X.lw.toLowerCase()} set to ${X.lv[lv]}` };
});
def('sx.rec', STAFF, (ac, ctx, p) => {
  const pl = sxPlayer(ac, ctx, p.pid), k = C.batchSport(ac, pl.batch), e = C.sxEvents(k, ac).find(x => x[0] === p.ev) || err('Pick what you measured');
  const val = C.parseVal(e[2], p.val); if (val == null) err(e[2] === 'time' ? 'Type the time like 32.45 or 1:05.20' : C.GRADES[e[2]] ? `Type the grade like ${e[2] === 'fr' ? '6a+' : 'V3'}` : 'Type a number');
  const S = sxData(ac), before = C.bests(ac, pl.id, k)[e[0]];
  const r = { id: C.id('r'), pid: pl.id, ev: e[0], val, date: sxDate(p.date, ctx), note: str(p.note, 120), by: ctx.name, at: ctx.now };
  S.recs.push(r); if (S.recs.length > 20000) S.recs.splice(0, S.recs.length - 20000);
  if (e[3] === 'sum') { const tot = Math.round(((before ? before.best : 0) + val) * 100) / 100, H = C.sxOf(k).hours;
    if (H && H.ev === e[0] && tot >= H.goal && (!before || before.best < H.goal)) post(ac, ctx, { ico: 'star', title: `${pl.name} has completed ${H.goal} ${H.label.toLowerCase()}`, sub: `${C.spName(ac, k)} · logged by ${ctx.name}`, aud: { pids: [pl.id], roles: ['admin'] }, href: { parent: 'progress', admin: 'sport' } });
    return { msg: `Logged. Total ${C.fmtVal(e[2], tot)}${H && H.ev === e[0] ? ` of ${H.goal} h` : ''}`, data: { pb: false } }; }
  const pb = e[3] !== 'none' && (!before || (e[3] === 'low' ? val < before.best : val > before.best));
  if (pb && before) post(ac, ctx, { ico: 'star', title: `New personal best for ${pl.name}`, sub: `${e[1]}: ${C.fmtVal(e[2], val)}`, aud: { pids: [pl.id] }, href: { parent: 'progress' } });
  return { msg: pb && before ? `New personal best: ${C.fmtVal(e[2], val)}` : 'Saved', data: { pb } };
});
def('sx.recDel', STAFF, (ac, ctx, p) => { const S = sxData(ac), r = S.recs.find(x => x.id === p.id) || err('Not found'); sxPlayer(ac, ctx, r.pid); S.recs = S.recs.filter(x => x.id !== p.id); return { msg: 'Removed' }; });
def('sx.video', STAFF, (ac, ctx, p) => {
  const pl = sxPlayer(ac, ctx, p.pid), url = str(p.url, 300); if (!/^https:\/\/[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(url)) err('Paste a link that starts with https:// (YouTube, Google Drive, Instagram)');
  const pr = profOf(ac, pl.id); pr.vids = pr.vids || []; pr.vids.unshift({ id: C.id('v'), url, title: str(p.title, 80) || 'Video', date: T.date(ctx.now), by: ctx.name }); pr.vids.length = Math.min(pr.vids.length, 30);
  post(ac, ctx, { ico: 'star', title: `New video for ${pl.name}`, sub: str(p.title, 80) || 'From ' + ctx.name, aud: { pids: [pl.id] }, href: { parent: 'progress' } });
  return { msg: 'Video link shared with the parent' };
});
def('sx.videoDel', STAFF, (ac, ctx, p) => { const pl = sxPlayer(ac, ctx, p.pid), pr = profOf(ac, pl.id); pr.vids = (pr.vids || []).filter(v => v.id !== p.id); return { msg: 'Removed' }; });
def('sx.grading', STAFF, (ac, ctx, p) => {
  const S = sxData(ac), b = batch(ac, p.bid) || err('Pick the batch'); if (!coachOwns(ac, ctx, b.id)) err('Only the coach of this batch can do this', 403);
  if (!isDate(p.date)) err('Pick the date');
  const cands = [...new Set((p.cands || []).filter(id => active(ac).some(x => x.id === id && x.batch === b.id)))]; if (!cands.length) err('Pick at least one player');
  const k = C.batchSport(ac, b.id), X = C.sxOf(k);
  let g = p.id ? S.gradings.find(x => x.id === p.id) || err('Not found') : null;
  if (!g) { g = { id: C.id('gr'), res: {}, done: false }; S.gradings.unshift(g); }
  Object.assign(g, { bid: b.id, sport: k, title: str(p.title, 60) || `${X.lw} test`, date: p.date, cands, by: ctx.name });
  post(ac, ctx, { ico: 'calendar', title: `${g.title} on ${T.full(p.date)}`, sub: `${b.name} · ${cands.length} player${cands.length > 1 ? 's' : ''}`, aud: { pids: cands, roles: ['admin', 'manager'] }, href: { parent: 'progress', admin: 'sport', manager: 'sport' } });
  return { msg: p.id ? 'Grading saved' : 'Grading added. Parents of the players are told.' };
});
def('sx.gradingResult', STAFF, (ac, ctx, p) => {
  const S = sxData(ac), g = S.gradings.find(x => x.id === p.id) || err('Not found'); if (!coachOwns(ac, ctx, g.bid)) err('Only the coach of this batch can do this', 403);
  const X = C.sxOf(g.sport); let up = 0, down = 0;
  g.cands.forEach(pid => { const v = (p.res || {})[pid]; if (!['pass', 'fail', ''].includes(v || '')) return; const was = g.res[pid]; g.res[pid] = v || '';
    if (v === 'pass' && was !== 'pass') { const pl = playerOf(ac, pid); if (!pl) return; const pr = profOf(ac, pid); if ((pr.lv || 0) < X.lv.length - 1) { pr.lv = (pr.lv || 0) + 1; const td = T.date(ctx.now); pr.hist.unshift({ lv: pr.lv, sport: g.sport, date: g.date > td ? td : g.date, by: ctx.name, note: g.title }); up++;
      post(ac, ctx, { ico: 'star', title: `${pl.name} passed: now ${X.lv[pr.lv]}`, sub: g.title, aud: { pids: [pid] }, href: { parent: 'progress' } }); } }
    else if (was === 'pass' && v !== 'pass') { const pr = profOf(ac, pid); const i = pr.hist.findIndex(h => h.note === g.title && h.sport === g.sport); if (i >= 0) { pr.hist.splice(i, 1); pr.lv = Math.max(0, (pr.lv || 0) - 1); down++; } } });
  g.done = g.cands.every(pid => g.res[pid]); return { msg: up ? `${up} player${up > 1 ? 's' : ''} moved up. Certificates are in their app.${down ? ` ${down} pass${down > 1 ? 'es' : ''} taken back.` : ''}` : down ? `Pass taken back for ${down} player${down > 1 ? 's' : ''}. Their level is back to before.` : 'Results saved' };
});
def('sx.gradingDel', AM, (ac, ctx, p) => { const S = sxData(ac); S.gradings = S.gradings.filter(x => x.id !== p.id); return { msg: 'Grading removed' }; });
def('sx.ladder', STAFF, (ac, ctx, p) => {
  const b = batch(ac, p.bid) || err('Pick the batch'); if (!coachOwns(ac, ctx, b.id)) err('Only the coach of this batch can do this', 403);
  if (!C.sxOf(C.batchSport(ac, b.id)).ladder) err('This sport has no ladder');
  const L = C.ladderOf(ac, b.id); if (!L.includes(p.w) || !L.includes(p.l) || p.w === p.l) err('Pick two different players');
  const S = sxData(ac), wi = L.indexOf(p.w), li = L.indexOf(p.l); let moved = false; const prev = L.slice();
  if (wi > li) { L.splice(wi, 1); L.splice(li, 0, p.w); moved = true; } S.ladders[b.id] = L;
  S.ladderLog.unshift({ id: C.id('lm'), bid: b.id, w: p.w, l: p.l, score: str(p.score, 40), date: sxDate(p.date, ctx), by: ctx.name, prev }); S.ladderLog.length = Math.min(S.ladderLog.length, 3000);
  const wn = (playerOf(ac, p.w) || {}).name;
  post(ac, ctx, { ico: 'trophy', title: `${wn} won a ladder match`, sub: `${str(p.score, 40) ? str(p.score, 40) + ' · ' : ''}now #${L.indexOf(p.w) + 1} in ${b.name}`, aud: { pids: [p.w, p.l] }, href: { parent: 'progress' } });
  return { msg: moved ? `${wn} moves up to #${L.indexOf(p.w) + 1}` : 'Result saved. The ladder stays the same.' };
});
/* 1.30.0: a ladder match entered by mistake: remove the latest match of a batch and put the ladder back */
def('sx.ladderDel', STAFF, (ac, ctx, p) => {
  const S = sxData(ac), e = S.ladderLog.find(x => x.id === p.id) || err('Not found'); if (!coachOwns(ac, ctx, e.bid)) err('Only the coach of this batch can do this', 403);
  const last = S.ladderLog.find(x => x.bid === e.bid); if (last.id !== e.id) err('Remove the newer matches of this batch first');
  if (e.prev) S.ladders[e.bid] = e.prev.filter(id => playerOf(ac, id)).concat(C.ladderOf(ac, e.bid).filter(id => !e.prev.includes(id)));
  S.ladderLog = S.ladderLog.filter(x => x.id !== e.id);
  return { msg: e.prev ? 'Match removed. The ladder is back to before.' : 'Match removed. This old match had no saved ladder, so the order stays.' };
});
def('sx.trial', STAFF, (ac, ctx, p) => {
  const S = sxData(ac), title = need(str(p.title, 60), 'Add a name, e.g. District U-14 team trial'); if (!isDate(p.date)) err('Pick the date');
  const pool = active(ac).filter(x => coachOwns(ac, ctx, x.batch)).map(x => x.id);
  const cands = [...new Set((p.cands || []).filter(id => pool.includes(id)))]; if (!cands.length) err('Pick at least one player');
  let t = p.id ? S.trials.find(x => x.id === p.id) || err('Not found') : null; if (!t) { t = { id: C.id('tr'), rate: {}, picked: [] }; S.trials.unshift(t); }
  Object.assign(t, { title, date: p.date, spots: num(p.spots, 0, 200) || 0, cands, by: ctx.name, note: str(p.note, 200) });
  return { msg: p.id ? 'Trial saved' : 'Trial added' };
});
def('sx.trialScore', STAFF, (ac, ctx, p) => {
  const S = sxData(ac), t = S.trials.find(x => x.id === p.id) || err('Not found');
  t.cands.forEach(pid => { const n = num((p.rate || {})[pid], 0, 10); if (n != null) t.rate[pid] = n; });
  const picked = [...new Set((p.picked || []).filter(id => t.cands.includes(id)))]; if (t.spots && picked.length > t.spots) err(`Only ${t.spots} places in this team`);
  const fresh = picked.filter(id => !t.picked.includes(id)); t.picked = picked; t.done = !!p.done || t.done;
  if (fresh.length) post(ac, ctx, { ico: 'trophy', title: `Selected: ${t.title}`, sub: fresh.map(id => (playerOf(ac, id) || {}).name).filter(Boolean).join(', '), aud: { pids: fresh, roles: ['admin', 'manager'] }, href: { parent: 'progress', admin: 'sport', manager: 'sport' } });
  return { msg: fresh.length ? `${fresh.length} picked. Their parents are told.` : 'Saved' };
});
def('sx.trialDel', AM, (ac, ctx, p) => { const S = sxData(ac); S.trials = S.trials.filter(x => x.id !== p.id); return { msg: 'Trial removed' }; });
// golf: a per-hole scorecard (9 or 18 holes) saves the round as a score, and the handicap index is worked out again
def('sx.round', STAFF, (ac, ctx, p) => {
  const pl = sxPlayer(ac, ctx, p.pid), k = C.batchSport(ac, pl.batch); if (!C.sxOf(k).scorecard) err('Scorecards are for golf batches');
  const holes = Array.isArray(p.holes) ? p.holes.slice(0, 18) : []; if (holes.length !== 9 && holes.length !== 18) err('Fill 9 or 18 holes');
  const par = [], sc = []; holes.forEach((h, i) => { const blank = x => x == null || String(x).trim() === '', pa = blank(h && h.par) ? null : num(h.par, 3, 6), st = blank(h && h.s) ? null : num(h.s, 1, 15); if (pa == null) err(`Hole ${i + 1}: par must be 3, 4, 5 or 6`); if (st == null) err(`Hole ${i + 1}: add the strokes`); par.push(pa); sc.push(st); });
  const tot = sc.reduce((t, x) => t + x, 0), pt = par.reduce((t, x) => t + x, 0), course = str(p.course, 60) || 'Course', S = sxData(ac), date = sxDate(p.date, ctx);
  const before = C.bests(ac, pl.id, k)[holes.length === 18 ? 'g18' : 'g9'];
  S.recs.push({ id: C.id('r'), pid: pl.id, ev: holes.length === 18 ? 'g18' : 'g9', val: tot, date, note: `${course} · ${tot - pt >= 0 ? '+' : ''}${tot - pt}`, by: ctx.name, at: ctx.now, card: { course, par, s: sc } });
  const h = C.hcpFrom(S.recs.filter(r => r.pid === pl.id)); let hm = '';
  if (h != null) { S.recs.push({ id: C.id('r'), pid: pl.id, ev: 'hcp', val: h, date, note: 'Worked out from scorecards', by: ctx.name, at: ctx.now + 1 }); hm = ` Handicap index now ${h}.`; }
  post(ac, ctx, { ico: 'trophy', title: `${pl.name} shot ${tot} at ${course}`, sub: `${holes.length} holes · ${tot - pt >= 0 ? '+' : ''}${tot - pt} to par${h != null ? ' · handicap ' + h : ''}`, aud: { pids: [pl.id] }, href: { parent: 'progress' } });
  return { msg: `Round saved: ${tot} (${tot - pt >= 0 ? '+' : ''}${tot - pt}).${before && tot < before.best ? ' New best round!' : ''}${hm}` };
});
// cycling routes
def('sx.route', STAFF, (ac, ctx, p) => {
  const S = sxData(ac), k = p.sport; if (!C.sxOf(k).routes || !C.sportsUsed(ac).includes(k)) err('Routes are for cycling batches');
  const name = need(str(p.name, 40), 'Name the route, e.g. Palm Beach Road loop'), km = num(p.km, 0.1, 500); if (km == null) err('Add the distance in km');
  if (S.routes.length >= 60) err('Up to 60 routes');
  S.routes.push({ id: C.id('rt'), sport: k, name, km: Math.round(km * 10) / 10, note: str(p.note, 120), by: ctx.name }); return { msg: 'Route added. Riders can now get a time on it.' };
});
def('sx.routeDel', AM, (ac, ctx, p) => { const S = sxData(ac); S.routes = S.routes.filter(r => r.id !== p.id); return { msg: 'Route removed' }; });
// horses, bikes, safety gear + their logs
const assetOk = (ac, ctx, k) => { if (!own(C.ASSETS, k) || !C.sportsUsed(ac).includes(k)) err('Not a sport this academy runs'); if (ctx.role === 'coach' && !ac.batches.some(b => C.batchSport(ac, b.id) === k && C.coaches(b, ctx.sid))) err('Only coaches of this sport can do this', 403); return C.ASSETS[k]; };
def('sx.asset', STAFF, (ac, ctx, p) => {
  const S = sxData(ac); let a = p.id ? S.assets.find(x => x.id === p.id) || err('Not found') : null; const k = a ? a.sport : p.sport, A = assetOk(ac, ctx, k);
  const name = need(str(p.name, 50), `Add the ${A.one.toLowerCase()}'s name`);
  const rider = p.pid ? active(ac).find(x => x.id === p.pid && C.batchSport(ac, x.batch) === k) : null; if (p.pid && !rider) err('Pick a rider from a ' + C.spName(ac, k) + ' batch');
  if (!a) { if (S.assets.length >= 300) err('Up to 300'); a = { id: C.id('as'), sport: k, logs: [], at: ctx.now }; S.assets.push(a); }
  const info = {}; A.info.forEach(([key]) => { const v = str((p.info || {})[key], 80); if (v) info[key] = v; });
  const was = a.pid; Object.assign(a, { name, info, pid: rider ? rider.id : '', off: !!p.off });
  if (rider && was !== rider.id) post(ac, ctx, { ico: 'star', title: `${rider.name}: ${A.one.toLowerCase()} ${name}`, sub: `${A.rider} · ${C.spName(ac, k)}`, aud: { pids: [rider.id] }, href: { parent: 'progress' } });
  return { msg: p.id ? 'Saved' : `${A.one} added` };
});
def('sx.assetDel', AM, (ac, ctx, p) => { const S = sxData(ac); S.assets = S.assets.filter(a => a.id !== p.id); return { msg: 'Removed' }; });
def('sx.assetLog', STAFF, (ac, ctx, p) => {
  const S = sxData(ac), a = S.assets.find(x => x.id === p.aid) || err('Not found'), A = assetOk(ac, ctx, a.sport);
  const type = A.logs.includes(p.type) ? p.type : err('Pick what was done'); const date = sxDate(p.date, ctx), next = isDate(p.next) ? p.next : '';
  a.logs.unshift({ id: C.id('al'), type, date, next, note: str(p.note, 160), by: ctx.name }); a.logs.length = Math.min(a.logs.length, 200);
  if (type === 'Retired') a.off = true; if (type === 'Injury or rest') a.rest = next || T.add(date, 7); else if (A.one === 'Horse' && type === 'Vet check' && /fit|ok|clear/i.test(p.note || '')) a.rest = '';
  if (A.warn.includes(type)) post(ac, ctx, { ico: 'shield', title: `${a.name}: ${type.toLowerCase()}`, sub: `${str(p.note, 80) || C.spName(ac, a.sport)} · by ${ctx.name}`, aud: { roles: ['admin', 'manager'] }, href: { admin: 'sport', manager: 'sport' } });
  return { msg: `${type} saved${next ? `. Next due ${T.full(next)}` : ''}` };
});
def('sx.assetLogDel', STAFF, (ac, ctx, p) => { const S = sxData(ac), a = S.assets.find(x => x.id === p.aid) || err('Not found'); assetOk(ac, ctx, a.sport); a.logs = a.logs.filter(l => l.id !== p.id); return { msg: 'Removed' }; });
def('match.stats', STAFF, (ac, ctx, p) => {
  const t = ac.tournaments.find(x => x.id === p.tid) || err('Not found'); if (!coachOwns(ac, ctx, t.batch)) err('Only the coach of this batch can add stats', 403);
  const m = t.matches.find(x => x.id === p.mid) || err('Match not found'), k = C.tournSport(ac, t), keys = C.sxOf(k).st.map(x => x[0]);
  const out = {}; t.squad.forEach(pid => { const s = (p.stats || {})[pid]; if (!s) return; const o = {}; keys.forEach(key => { const v = C.parseVal('n', s[key]); if (v != null && v !== '') o[key] = key === 'ov' ? Math.floor(v) + Math.min(5, Math.round((v % 1) * 10)) / 10 : v; }); if (Object.keys(o).length) out[pid] = o; });
  m.stats = out; return { msg: 'Player stats saved' };
});
/* what each person sees of the sport extras */
C.sxBoot = (ac, role, kids, myBatches, today) => {
  const S = sxData(ac), vis = active(ac).filter(p => role === 'parent' ? kids.includes(p.id) : (role !== 'coach' || myBatches.includes(p.batch)));
  const byP = {}; S.recs.forEach(r => { (byP[r.pid] = byP[r.pid] || []).push(r); });
  const attD = {}; Object.entries(ac.att || {}).forEach(([d, bs]) => Object.values(bs).forEach(r => Object.entries(r.marks || {}).forEach(([pid, m]) => { if (m === 'P' || m === 'L') (attD[pid] = attD[pid] || []).push(d); })));
  const ids = new Set(vis.map(p => p.id)), out = { prof: {}, best: {}, recs: [], stats: {}, wl: {}, age: {}, ladders: {}, ladderLog: [], gradings: [], trials: [], ready: [], routes: S.routes.slice(), assets: [] };
  vis.forEach(p => { const k = C.batchSport(ac, p.batch), pr = own(S.prof, p.id) ? S.prof[p.id] : { lv: 0, hist: [], vids: [] };
    out.prof[p.id] = { lv: pr.lv || 0, hist: pr.hist || [], vids: pr.vids || [], pos: pr.pos || '', reg: pr.reg || '', x: pr.x || {} }; out.best[p.id] = C.bests(ac, p.id, k, byP[p.id] || []); out.stats[p.id] = C.statTotals(ac, p.id); out.wl[p.id] = C.winLoss(ac, p.id); out.age[p.id] = C.ageGroup(p.dob, today);
    if (role !== 'parent') { const X = C.sxOf(k), last = (pr.hist || [])[0], from = last ? last.date : p.joined || '0000', n = (attD[p.id] || []).filter(d => d >= from).length; if ((pr.lv || 0) < X.lv.length - 1 && n >= X.min) out.ready.push({ pid: p.id, n, need: X.min }); } });
  out.recs = S.recs.filter(r => ids.has(r.pid)).slice(-(role === 'parent' ? 400 : 3000));
  const bids = role === 'parent' ? [...new Set(vis.map(p => p.batch))] : role === 'coach' ? myBatches : ac.batches.map(b => b.id);
  bids.forEach(bid => { if (C.sxOf(C.batchSport(ac, bid)).ladder) out.ladders[bid] = C.ladderOf(ac, bid); });
  out.ladderLog = S.ladderLog.filter(x => bids.includes(x.bid)).slice(0, 200);
  const sps = new Set(bids.map(bid => C.batchSport(ac, bid)));
  out.assets = S.assets.filter(a => role === 'parent' ? ids.has(a.pid) : sps.has(a.sport)).map(a => role === 'parent' ? { id: a.id, sport: a.sport, name: a.name, info: a.info, pid: a.pid, rest: a.rest || '', logs: a.logs.slice(0, 8).map(l => ({ type: l.type, date: l.date, next: l.next, by: l.by })) } : a);
  out.gradings = S.gradings.filter(g => role === 'parent' ? g.cands.some(id => ids.has(id)) : bids.includes(g.bid)).map(g => role === 'parent' ? { ...g, cands: g.cands.filter(id => ids.has(id)) } : g);
  out.trials = S.trials.filter(t => role === 'parent' ? t.cands.some(id => ids.has(id)) : t.cands.some(id => ids.has(id)) || role !== 'coach').map(t => role === 'parent' ? { id: t.id, title: t.title, date: t.date, cands: t.cands.filter(id => ids.has(id)), picked: t.picked.filter(id => ids.has(id)), done: !!t.done } : t);
  return out;
};

/* ---------- HQ insights (1.12.0): business data per academy in full; children and parents only as totals.
   Any breakdown of players by sport x age group or by area shows fewer than 5 as '<5' (so no child can be picked out). ---------- */
C.SMALL = 5;
C.insights = (acs, now, owners) => {
  owners = owners || {}; const today = T.date(now), month = today.slice(0, 7), d30 = T.add(today, -30);
  const months = []; for (let i = 11; i >= 0; i--) months.push(T.addMonth(month, -i));
  const area = ac => { const p = String(ac.place || '').split(',').map(x => x.trim()).filter(Boolean); return p.length ? p[p.length - 1] : 'Not given'; };
  const AGES = ['U-8', 'U-10', 'U-12', 'U-14', 'U-16', 'U-17', 'U-19', 'U-21', 'Senior', 'Unknown'];
  const FEAT = [['att', 'Attendance'], ['upi', 'UPI fees'], ['cash', 'Cash receipts'], ['tourn', 'Tournaments'], ['plans', 'Training plans'], ['prog', 'Progress cards'], ['recs', 'Records & fitness'], ['grade', 'Gradings / belts'], ['trial', 'Selection trials'], ['ladder', 'Ranking ladder'], ['stats', 'Match stats'], ['offers', 'Offers'], ['notices', 'Notices'], ['kit', 'Kit stock'], ['money', 'Expenses & salaries'], ['adm', 'Admissions board'], ['autopay', 'Auto-debit']];
  const tot = { academies: 0, active: 0, trial: 0, paying: 0, ended: 0, paused: 0, players: 0, coaches: 0, batches: 0, parentsApp: 0, fees30: 0, feesMonth: 0, multiSport: 0 };
  const sport = {}, ageX = {}, areas = {}, feeM = Object.fromEntries(months.map(m => [m, { upi: 0, cash: 0, n: 0 }])), grow = Object.fromEntries(months.map(m => [m, { academies: 0, players: 0 }])), feat = Object.fromEntries(FEAT.map(([k]) => [k, 0])), list = [];
  acs.forEach(ac => {
    const act = active(ac), on = C.planActive(ac, now), st = ac.suspended ? 'paused' : !on ? 'ended' : ac.plan.type === 'trial' ? 'trial' : 'paying';
    tot.academies++; tot[st === 'paying' ? 'paying' : st]++; if (on) tot.active++; tot.players += act.length; tot.coaches += ac.staff.filter(s => s.role === 'coach').length; tot.batches += ac.batches.length;
    tot.parentsApp += new Set(act.map(p => p.parentUid).filter(Boolean)).size; const used = C.sportsUsed(ac); if (used.length > 1) tot.multiSport++;
    const pays = ac.payments || [], f30 = pays.filter(x => T.date(x.at) >= d30).reduce((t, x) => t + (x.amt || 0), 0); tot.fees30 += f30; tot.feesMonth += pays.filter(x => T.date(x.at).slice(0, 7) === month).reduce((t, x) => t + (x.amt || 0), 0);
    pays.forEach(x => { const m = T.date(x.at).slice(0, 7); if (feeM[m]) { feeM[m][x.via === 'Cash' ? 'cash' : 'upi'] += x.amt || 0; feeM[m].n++; } });
    const cm = T.date(ac.createdAt || now).slice(0, 7); if (grow[cm]) grow[cm].academies++; act.forEach(p => { const jm = String(p.joined || '').slice(0, 7); if (grow[jm]) grow[jm].players++; });
    const ar = areas[area(ac)] = areas[area(ac)] || { academies: 0, players: 0, sports: new Set() }; ar.academies++; ar.players += act.length; used.forEach(k => ar.sports.add(C.spName(null, k)));
    used.forEach(k => { const s = sport[k] = sport[k] || { academies: 0, batches: 0, players: 0, feeSum: 0, feeN: 0, fees30: 0, coaches: new Set() }; s.academies++; });
    ac.batches.forEach(b => { const k = C.batchSport(ac, b.id), s = sport[k]; s.batches++; s.feeSum += b.fee || 0; s.feeN++; C.coachIds(b).forEach(id => s.coaches.add(ac.id + id)); });
    act.forEach(p => { const k = C.batchSport(ac, p.batch), s = sport[k] || (sport[k] = { academies: 0, batches: 0, players: 0, feeSum: 0, feeN: 0, fees30: 0, coaches: new Set() }); s.players++; const g = C.ageGroup(p.dob, today) || 'Unknown'; const ax = ageX[k] = ageX[k] || {}; ax[g] = (ax[g] || 0) + 1; });
    pays.filter(x => T.date(x.at) >= d30).forEach(x => { const p = ac.players.find(y => y.id === x.pid); if (p && sport[C.batchSport(ac, p.batch)]) sport[C.batchSport(ac, p.batch)].fees30 += x.amt || 0; });
    const S = ac.sx || {}, recent = Object.keys(ac.att || {}).some(d => d >= d30);
    const f = { att: recent, upi: pays.some(x => x.via !== 'Cash' && T.date(x.at) >= d30), cash: pays.some(x => x.via === 'Cash' && T.date(x.at) >= d30), tourn: (ac.tournaments || []).length > 0, plans: Object.keys(ac.plans || {}).length > 0, prog: Object.keys(ac.progress || {}).length > 0, recs: (S.recs || []).length > 0, grade: (S.gradings || []).length > 0, trial: (S.trials || []).length > 0, ladder: (S.ladderLog || []).length > 0, stats: (ac.tournaments || []).some(t => t.matches.some(m => m.stats && Object.keys(m.stats).length)), offers: (ac.offers || []).length > 0, notices: (ac.notices || []).length > 0, kit: (ac.kit || []).length > 0, money: (ac.expenses || []).length > 0 || Object.keys(ac.salaries || {}).length > 0, adm: (ac.adm || []).length > 0, autopay: C.apOn(ac) };
    Object.keys(f).forEach(k => { if (f[k]) feat[k]++; });
    const o = owners[ac.id] || {};
    list.push({ id: ac.id, name: ac.name, owner: o.name || '', email: o.email || '', phone: o.phone || '', area: area(ac), place: ac.place || '', sports: used.map(k => C.spName(ac, k)).join(', '), nSports: used.length, plan: ac.plan.type, status: st, until: T.date(ac.plan.until), players: act.length, coaches: ac.staff.filter(s => s.role === 'coach').length, batches: ac.batches.length, venues: (ac.grounds || []).length,
      parentsApp: new Set(act.map(p => p.parentUid).filter(Boolean)).size, avgFee: ac.batches.length ? Math.round(ac.batches.reduce((t, b) => t + (b.fee || 0), 0) / ac.batches.length) : 0, fees30: f30, features: Object.keys(f).filter(k => f[k]).length, created: T.date(ac.createdAt || now), lastActive: T.date(ac.updatedAt || ac.createdAt || now), code: ac.refCode || '' });
  });
  const small = n => n > 0 && n < C.SMALL ? '<5' : n;
  return {
    at: now, small: C.SMALL, totals: tot, features: FEAT.map(([k, l]) => ({ key: k, label: l, academies: feat[k], pct: tot.academies ? Math.round(feat[k] / tot.academies * 100) : 0 })),
    sports: Object.entries(sport).map(([k, s]) => ({ key: k, name: C.spName(null, k), academies: s.academies, batches: s.batches, players: s.players, coaches: s.coaches.size, avgFee: s.feeN ? Math.round(s.feeSum / s.feeN) : 0, fees30: s.fees30 })).sort((a, b) => b.players - a.players),
    ages: { groups: AGES, rows: Object.entries(ageX).map(([k, g]) => ({ sport: C.spName(null, k), cells: AGES.map(a => small(g[a] || 0)) })) },
    areas: Object.entries(areas).map(([name, a]) => ({ name, academies: a.academies, players: small(a.players), sports: [...a.sports].join(', ') })).sort((a, b) => b.academies - a.academies),
    fees: months.map(m => ({ m, upi: feeM[m].upi, cash: feeM[m].cash, total: feeM[m].upi + feeM[m].cash, n: feeM[m].n })),
    growth: months.map(m => ({ m, academies: grow[m].academies, players: grow[m].players })),
    academies: list.sort((a, b) => b.players - a.players)
  };
};

/* ---------- demo academy (fictional people, built around today's date) ---------- */
C.demo = (env, now) => {
  now = now || Date.now();
  const today = T.date(now); let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const ac = C.newAcademy({ name: 'Kickstart Sports Academy', place: 'Kharghar, Navi Mumbai', now: now - 4 * DAY });
  Object.assign(ac, { upi: 'kickstartfc@okaxis', payee: 'Kickstart Sports Academy', createdAt: now - 200 * DAY });
  ac.plan = { type: 'trial', until: now + 7 * DAY };
  // one academy, every sport: each batch has its own sport and venue (multi-sport per batch, 1.5.0+)
  ac.grounds = [['g1', 'Football ground 1, Sector 21'], ['g2', 'Football ground 2, Sector 19'], ['g3', 'Cricket nets, Sector 19'], ['g4', 'Badminton court 2, Sports complex'], ['g5', 'Tennis court 1, Sports complex'], ['g6', 'Basketball court A, Sector 21'], ['g7', 'Pool, lanes 1 to 4, Sports complex'], ['g8', 'Skating rink, Central Park'], ['g9', 'Running track, Sector 19'], ['g10', 'Dojo hall 1, Sector 21'], ['g11', 'Table tennis hall, Sports complex'], ['g12', 'Volleyball court, Sector 21'], ['g13', 'Hockey turf, Sector 19'], ['g14', 'Kabaddi mat court, Sector 21'], ['g15', 'Kho-kho court, school ground'], ['g16', 'Gym hall, Sports complex'], ['g17', 'Boxing ring, Sector 21'], ['g18', 'Wrestling mat hall, Sector 21'], ['g19', 'Archery range, Central Park'], ['g20', 'Shooting range, lanes 1 to 10'], ['g21', 'Chess room, Sector 21'], ['g22', 'Futsal court, Sector 21'], ['g23', 'Pickleball courts 1 and 2, Club'], ['g24', 'Padel court 1, Club'], ['g25', 'Squash court 2, Club'], ['g26', 'Yoga studio, Sector 21'], ['g27', 'Palm Beach Road loop (meet at Vashi bridge)'], ['g28', 'Climbing wall, Sports complex'], ['g29', 'Driving range, bays 1 to 8'], ['g30', 'Riding arena, Kharghar stables']].map(([id, name]) => ({ id, name }));
  const owner = env.ensureUser({ email: 'owner@kickstart.demo', name: 'Nikhil Deshpande', pw: 'demo1234' }); ac.admins.push(owner.uid); env.link(owner.uid, ac.id, 'admin');
  const S = [['s1', 'Priya Menon', 'manager', 'Manager', 'month', 18000], ['s2', 'Arjun Nair', 'coach', 'Head coach', 'month', 22000], ['s3', 'Farhan Shaikh', 'coach', 'Coach', 'session', 600], ['s4', 'Meghna Rao', 'coach', 'Coach', 'session', 600], ['s5', 'Rohan D\'Souza', 'coach', 'Coach', 'session', 500], ['s6', 'Sana Qureshi', 'coach', 'Swim coach', 'session', 600], ['s7', 'Vikram Singh', 'coach', 'Coach', 'session', 550], ['s8', 'Tanvi Kulkarni', 'coach', 'Coach', 'session', 600], ['s9', 'Kiran Bhatia', 'coach', 'Coach', 'session', 500], ['s10', 'Manpreet Kaur', 'coach', 'Coach', 'session', 550], ['s11', 'Ganesh Patil', 'coach', 'Coach', 'session', 500], ['s12', 'Neha Joshi', 'coach', 'Coach', 'session', 600], ['s13', 'Rhea Fernandes', 'coach', 'Yoga teacher', 'session', 600], ['s14', 'Kunal Shetty', 'coach', 'Coach', 'session', 700]];
  S.forEach(([id, name, role, title, pt, pa]) => { const email = name.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '') + '@kickstart.demo'; const u = env.ensureUser({ email, name, pw: 'demo1234' }); ac.staff.push({ id, uid: u.uid, name, email, phone: '', role, title, pay: { type: pt, amt: pa }, joined: T.add(today, -300) }); env.link(u.uid, ac.id, role, id); });
  ac.batches = [
    { id: 'b1', name: 'U-8 Football Minis', age: '6 to 8 yrs', days: [1, 3, 5], time: '06:30', mins: 60, ground: 'g1', coach: 's2', fee: 2000, tint: 'blue' },
    { id: 'b2', name: 'U-10 Football Juniors', age: '8 to 10 yrs', days: [1, 3, 5], time: '07:30', mins: 60, ground: 'g1', coach: 's3', fee: 2500, tint: 'green' },
    { id: 'b3', name: 'U-12 Cricket', age: '10 to 12 yrs', days: [2, 4, 6], time: '06:30', mins: 75, ground: 'g3', coach: 's2', fee: 2500, tint: 'red', sport: 'cricket' },
    { id: 'b4', name: 'U-15 Football Elite', age: '13 to 15 yrs', days: [1, 2, 3, 4, 5], time: '17:30', mins: 90, ground: 'g2', coach: 's2', fee: 3500, tint: 'lime' },
    { id: 'b5', name: 'Badminton Weekend', age: '8 to 14 yrs', days: [6, 0], time: '08:00', mins: 90, ground: 'g4', coach: 's5', fee: 2000, tint: 'slate', sport: 'badminton' },
    { id: 'b6', name: 'Tennis Starters', age: '7 to 12 yrs', days: [2, 4], time: '16:30', mins: 60, ground: 'g5', coach: 's8', fee: 3000, tint: 'green', sport: 'tennis' },
    { id: 'b7', name: 'U-14 Basketball', age: '11 to 14 yrs', days: [1, 3, 5], time: '17:00', mins: 75, ground: 'g6', coach: 's4', fee: 2200, tint: 'red', sport: 'basketball' },
    { id: 'b8', name: 'Swim Level 1', age: '5 to 10 yrs', days: [2, 4, 6], time: '07:00', mins: 45, ground: 'g7', coach: 's6', fee: 2800, tint: 'blue', sport: 'swimming' },
    { id: 'b9', name: 'Skating Kids', age: '5 to 10 yrs', days: [6, 0], time: '17:00', mins: 60, ground: 'g8', coach: 's8', fee: 1800, tint: 'lime', sport: 'skating' },
    { id: 'b10', name: 'Athletics Squad', age: '10 to 15 yrs', days: [1, 3, 5], time: '06:30', mins: 60, ground: 'g9', coach: 's7', fee: 2000, tint: 'slate', sport: 'athletics' },
    { id: 'b11', name: 'Karate Juniors', age: '7 to 13 yrs', days: [2, 4], time: '18:00', mins: 60, ground: 'g10', coach: 's7', fee: 1800, tint: 'red', sport: 'martial' },
    { id: 'b12', name: 'Table Tennis Club', age: '8 to 15 yrs', days: [1, 3], time: '18:00', mins: 60, ground: 'g11', coach: 's9', fee: 1800, tint: 'blue', sport: 'tabletennis' },
    { id: 'b13', name: 'Volleyball U-16', age: '12 to 16 yrs', days: [2, 4], time: '17:00', mins: 75, ground: 'g12', coach: 's9', fee: 1600, tint: 'green', sport: 'volleyball' },
    { id: 'b14', name: 'Hockey U-14', age: '10 to 14 yrs', days: [1, 3, 5], time: '16:00', mins: 75, ground: 'g13', coach: 's10', fee: 2000, tint: 'lime', sport: 'hockey' },
    { id: 'b15', name: 'Kabaddi Squad', age: '12 to 16 yrs', days: [2, 4, 6], time: '17:30', mins: 60, ground: 'g14', coach: 's11', fee: 1200, tint: 'red', sport: 'kabaddi' },
    { id: 'b16', name: 'Kho-kho Juniors', age: '9 to 14 yrs', days: [2, 4], time: '16:00', mins: 60, ground: 'g15', coach: 's10', fee: 1000, tint: 'slate', sport: 'khokho' },
    { id: 'b17', name: 'Gymnastics Level 1', age: '5 to 10 yrs', days: [1, 3, 5], time: '16:30', mins: 60, ground: 'g16', coach: 's12', fee: 2800, tint: 'blue', sport: 'gymnastics' },
    { id: 'b18', name: 'Taekwondo Weekend', age: '7 to 14 yrs', days: [6, 0], time: '09:00', mins: 60, ground: 'g10', coach: 's7', fee: 1800, tint: 'green', sport: 'taekwondo' },
    { id: 'b19', name: 'Boxing Fit Kids', age: '10 to 16 yrs', days: [1, 3, 5], time: '19:00', mins: 60, ground: 'g17', coach: 's7', fee: 2200, tint: 'red', sport: 'boxing' },
    { id: 'b20', name: 'Wrestling Akhada', age: '10 to 16 yrs', days: [1, 3, 5], time: '06:00', mins: 75, ground: 'g18', coach: 's11', fee: 1200, tint: 'lime', sport: 'wrestling' },
    { id: 'b21', name: 'Archery 10 m', age: '9 to 15 yrs', days: [6, 0], time: '07:00', mins: 90, ground: 'g19', coach: 's8', fee: 3200, tint: 'slate', sport: 'archery' },
    { id: 'b22', name: 'Air Rifle Juniors', age: '12 to 17 yrs', days: [2, 4], time: '18:30', mins: 60, ground: 'g20', coach: 's8', fee: 3500, tint: 'blue', sport: 'shooting' },
    { id: 'b23', name: 'Chess Masters', age: '6 to 15 yrs', days: [6], time: '11:00', mins: 120, ground: 'g21', coach: 's12', fee: 1500, tint: 'green', sport: 'chess' },
    { id: 'b24', name: 'Futsal U-12', age: '9 to 12 yrs', days: [2, 4], time: '17:00', mins: 60, ground: 'g22', coach: 's3', fee: 2200, tint: 'blue', sport: 'futsal' },
    { id: 'b25', name: 'Pickleball Doubles', age: '12 to 17 yrs', days: [6, 0], time: '07:30', mins: 90, ground: 'g23', coach: 's5', fee: 2500, tint: 'lime', sport: 'pickleball' },
    { id: 'b26', name: 'Padel Juniors', age: '11 to 16 yrs', days: [3, 5], time: '18:30', mins: 60, ground: 'g24', coach: 's8', fee: 3500, tint: 'green', sport: 'padel' },
    { id: 'b27', name: 'Squash Squad', age: '10 to 16 yrs', days: [1, 3, 5], time: '16:00', mins: 60, ground: 'g25', coach: 's9', fee: 3000, tint: 'slate', sport: 'squash' },
    { id: 'b28', name: 'Yoga for Kids', age: '6 to 14 yrs', days: [1, 3, 5], time: '07:00', mins: 60, ground: 'g26', coach: 's13', fee: 1500, tint: 'lime', sport: 'yoga' },
    { id: 'b29', name: 'Road Cycling Club', age: '12 to 17 yrs', days: [0], time: '06:00', mins: 120, ground: 'g27', coach: 's14', fee: 2500, tint: 'red', sport: 'cycling' },
    { id: 'b30', name: 'Climbing Juniors', age: '8 to 15 yrs', days: [2, 4, 6], time: '17:00', mins: 90, ground: 'g28', coach: 's10', fee: 3200, tint: 'blue', sport: 'climbing' },
    { id: 'b31', name: 'Junior Golf', age: '8 to 16 yrs', days: [6, 0], time: '07:00', mins: 120, ground: 'g29', coach: 's14', fee: 4500, tint: 'green', sport: 'golf' },
    { id: 'b32', name: 'Riding School', age: '7 to 15 yrs', days: [6, 0], time: '08:00', mins: 60, ground: 'g30', coach: 's14', fee: 5500, tint: 'red', sport: 'horseriding' }];
  const kidsList = [['Aarav Patil', 7, 'b2', 'Sneha Patil'], ['Kabir Shaikh', 10, 'b2', 'Imtiaz Shaikh'], ['Myra Nair', 4, 'b1', 'Divya Nair'], ['Vihaan Joshi', 9, 'b3', 'Amit Joshi'], ['Reyansh Kulkarni', 11, 'b2', 'Pooja Kulkarni'], ['Ishaan Desai', 8, 'b3', 'Ketan Desai'], ['Aditya Rao', 5, 'b4', 'Meera Rao'], ['Sara Fernandes', 14, 'b5', 'Leon Fernandes'], ['Arjun Menon', 6, 'b2', 'Rahul Menon'], ['Zoya Khan', 3, 'b1', 'Sana Khan'], ['Dev Sawant', 17, 'b4', 'Nikhil Sawant'], ['Anaya Pillai', 2, 'b5', 'Ritu Pillai'], ['Rudra Mhatre', 19, 'b4', 'Sagar Mhatre'], ['Tanay Gupta', 12, 'b3', 'Neha Gupta'], ['Om Bhosale', 1, 'b2', 'Vikas Bhosale'], ['Kiara D\'Mello', 21, 'b5', 'Joanna D\'Mello'], ['Yash Chavan', 23, 'b3', 'Mahesh Chavan'], ['Ved Iyer', 15, 'b1', 'Lakshmi Iyer'], ['Aryan Thakur', 22, 'b4', 'Deepak Thakur'], ['Riya Kamat', 8, 'b5', 'Kavita Kamat'], ['Anvi Patil', 16, 'b5', 'Sneha Patil'], ['Krish Naik', 13, 'b2', 'Sunil Naik'], ['Ira Kulkarni', 5, 'b1', 'Pooja Kulkarni'], ['Neel Bhatt', 20, 'b3', 'Harsh Bhatt'],
    ['Ahaan Mehta', 3, 'b6', 'Kunal Mehta'], ['Nysa Shetty', 7, 'b6', 'Priti Shetty'], ['Aditi Jain', 11, 'b7', 'Rakesh Jain'], ['Samar Gill', 24, 'b7', 'Harpreet Gill'], ['Kavya Reddy', 5, 'b7', 'Srinivas Reddy'],
    ['Advik Patil', 9, 'b8', 'Sneha Patil'], ['Mahi Agarwal', 4, 'b8', 'Ritu Agarwal'], ['Arnav Sinha', 12, 'b8', 'Manoj Sinha'], ['Pihu Verma', 2, 'b9', 'Ankita Verma'], ['Ishita Bose', 6, 'b9', 'Sourav Bose'],
    ['Veer Chauhan', 8, 'b10', 'Rajesh Chauhan'], ['Aanya Saxena', 10, 'b10', 'Shruti Saxena'], ['Kunal More', 14, 'b10', 'Santosh More'], ['Dhruv Pandey', 1, 'b11', 'Alok Pandey'], ['Saanvi Rane', 3, 'b11', 'Nitin Rane'], ['Atharva Kadam', 6, 'b11', 'Sachin Kadam'],
    ['Aarush Kapoor', 4, 'b12', 'Ravi Kapoor'], ['Myra Sethi', 9, 'b12', 'Pallavi Sethi'], ['Tanish Naidu', 7, 'b13', 'Ramesh Naidu'], ['Riddhi Shah', 12, 'b13', 'Bhavna Shah'], ['Harnoor Singh', 10, 'b14', 'Gurpreet Singh'], ['Yuvan Pinto', 5, 'b14', 'Clara Pinto'],
    ['Sahil Gaikwad', 7, 'b15', 'Anil Gaikwad'], ['Pranav Shinde', 3, 'b15', 'Vaishali Shinde'], ['Gauri Pawar', 6, 'b16', 'Sunita Pawar'], ['Mrunal Kale', 9, 'b16', 'Prakash Kale'], ['Navya Iyer', 2, 'b17', 'Lakshmi Iyer'], ['Avira Sen', 8, 'b17', 'Moumita Sen'],
    ['Rishi Mehra', 4, 'b18', 'Anjali Mehra'], ['Jiya Kohli', 11, 'b18', 'Sameer Kohli'], ['Kabir Malik', 6, 'b19', 'Faisal Malik'], ['Zara Siddiqui', 9, 'b19', 'Nasreen Siddiqui'], ['Aryan Yadav', 3, 'b20', 'Mukesh Yadav'], ['Bhavesh Patil', 8, 'b20', 'Dinesh Patil'],
    ['Ira Deshpande', 5, 'b21', 'Mohan Deshpande'], ['Shivansh Rawat', 7, 'b21', 'Pooja Rawat'], ['Arjun Kale', 12, 'b22', 'Prakash Kale'], ['Tara Menezes', 4, 'b22', 'Linda Menezes'], ['Vivaan Bhatt', 1, 'b23', 'Harsh Bhatt'], ['Anika Rao', 2, 'b23', 'Meera Rao'],
    ['Rayan Sheikh', 7, 'b24', 'Imran Sheikh'], ['Omkar Jadhav', 1, 'b24', 'Sujata Jadhav'], ['Ishan Malhotra', 3, 'b25', 'Rohit Malhotra'], ['Meher Arora', 5, 'b25', 'Simran Arora'], ['Kian Batra', 8, 'b25', 'Nitin Batra'], ['Sia Wadhwa', 11, 'b25', 'Reema Wadhwa'],
    ['Vedant Ghosh', 4, 'b26', 'Arindam Ghosh'], ['Alisha Dsouza', 9, 'b26', 'Maria Dsouza'], ['Aryan Mehta', 6, 'b27', 'Kunal Mehta'], ['Diya Krishnan', 2, 'b27', 'Anand Krishnan'], ['Aadhya Patil', 4, 'b28', 'Sneha Patil'], ['Mira Hegde', 7, 'b28', 'Vidya Hegde'],
    ['Rohan Pillai', 3, 'b29', 'Ritu Pillai'], ['Neil Correia', 6, 'b29', 'Fiona Correia'], ['Tara Bhonsle', 1, 'b30', 'Akash Bhonsle'], ['Yuv Grover', 5, 'b30', 'Pankaj Grover'], ['Arhaan Kapur', 8, 'b31', 'Vikram Kapur'], ['Nitara Sood', 2, 'b31', 'Pooja Sood'],
    ['Zain Merchant', 4, 'b32', 'Farida Merchant'], ['Avantika Rane', 9, 'b32', 'Nitin Rane']];
  const ageOff = { b1: 0, b2: 2, b3: 4, b4: 7, b5: 3, b6: 2, b7: 6, b8: 0, b9: -1, b10: 5, b11: 2, b12: 4, b13: 7, b14: 5, b15: 7, b16: 4, b17: 0, b18: 3, b19: 6, b20: 6, b21: 5, b22: 8, b23: 2, b24: 3, b25: 7, b26: 6, b27: 5, b28: 2, b29: 8, b30: 4, b31: 5, b32: 3 };
  const month = today.slice(0, 7), pm = T.addMonth(month, -1), ppm = T.addMonth(month, -2);
  const parentUids = {};
  kidsList.forEach(([name, no, b, parent], i) => {
    const id = 'p' + (i + 1); const email = parent.toLowerCase().replace(/[^a-z ]/g, '').replace(' ', '.') + '@parent.demo';
    if (!parentUids[parent]) { const u = env.ensureUser({ email, name: parent, pw: 'demo1234' }); parentUids[parent] = u.uid; env.link(u.uid, ac.id, 'parent'); }
    const dob = `${2026 - 7 - ageOff[b]}-${pad(1 + (i * 5) % 12)}-${pad(1 + (i * 7) % 27)}`;
    ac.players.push({ id, name, no, batch: b, parentName: parent, parentEmail: email, parentUid: parentUids[parent], parentPhone: '99999 ' + String(10000 + i).slice(-5), dob: i % 13 === 6 ? '' : dob, joined: i % 9 === 4 ? T.add(today, -20) : `${T.addMonth(month, -(1 + i % 5))}-${pad(1 + (i * 3) % 25)}`, fees: {}, med: i % 11 === 5 ? {} : { ename: parent, ephone: '99999 ' + String(10000 + i).slice(-5) }, docs: {}, fee: null });
  });
  // a birthday this week
  ac.players[9].dob = '2018-' + T.add(today, 3).slice(5); ac.players[23].dob = '2014-' + T.add(today, 6).slice(5);
  // attendance history (last ~40 days, up to yesterday) + this morning's early batches
  const weak = { p5: .38, p11: .32, p17: .4, p23: .3 };
  for (let k = 40; k >= 0; k--) {
    const d = T.add(today, -k);
    C.sessionsOn(ac, d).forEach(b => {
      if (k === 0 && !['b1', 'b2', 'b3'].includes(b.id)) return; if (k === 0 && b.id === 'b1') return;
      const marks = {}; ac.players.filter(p => p.batch === b.id && p.joined <= d).forEach(p => { const r = rnd(); const w = weak[p.id] || .06; marks[p.id] = r < w ? 'A' : r < w + .06 ? 'L' : 'P'; });
      if (Object.keys(marks).length) { ac.att[d] = ac.att[d] || {}; ac.att[d][b.id] = { marks, at: now - k * DAY - 3600e3, by: (ac.staff.find(s => s.id === b.coach) || {}).name || 'Coach' }; }
      const sd = ac.staffAtt[d] = ac.staffAtt[d] || {}; if (!sd[b.coach] && k > 0) { const r = rnd(); sd[b.coach] = { s: r < .05 ? 'A' : r < .14 ? 'L' : 'P', t: T.t12(b.time).replace(/:(\d\d)/, (m, mm) => ':' + pad(Math.max(0, +mm - 15 + Math.floor(rnd() * 14)))), by: 'Priya Menon' }; }
    });
    if (k > 0 && T.dow(d) !== 0) { const sd = ac.staffAtt[d] = ac.staffAtt[d] || {}; sd.s1 = { s: 'P', t: '6:0' + Math.floor(rnd() * 9) + ' AM', by: 'Priya Menon' }; }
  }
  ac.staffAtt[today] = { s1: { s: 'P', t: '6:05 AM', by: 'Priya Menon' }, s3: { s: 'P', t: '7:12 AM', by: 'Farhan Shaikh' } };
  // fees: older months paid, this month mixed
  let seq = 0; const rec = (p, m, amt, via, at) => { seq++; const no = `R-${m.slice(0, 4)}-${pad(seq).padStart(4, '0')}`; p.fees[m] = { st: 'paid', amt, at, via, receipt: no }; ac.payments.push({ id: 'r' + seq, pid: p.id, m, amt, via, utr: via === 'UPI' ? String(400000000000 + Math.floor(rnd() * 99999999999)) : '', at, receipt: no, by: 'Nikhil Deshpande' }); };
  ac.players.forEach((p, i) => {
    const fee = feeOf(ac, p);
    for (let back = 5; back >= 1; back--) { const m = T.addMonth(month, -back); if (p.joined.slice(0, 7) > m) continue; if (back === 1 && ['p5', 'p17'].includes(p.id)) continue; rec(p, m, fee, i % 4 === 0 ? 'Cash' : 'UPI', Date.parse(`${m}-${pad(2 + (i % 8))}T04:30:00Z`)); }
    if (+today.slice(8) >= 3 && [0, 2, 5, 8, 9, 11, 13, 14, 17, 19, 21, 24, 26, 27, 29, 30, 32, 34, 36, 40, 42, 43, 45, 47, 48, 50, 52, 53, 55, 57, 58, 60, 62].includes(i)) rec(p, month, fee, i % 3 === 0 ? 'Cash' : 'UPI', Math.min(now - 3600e3, Date.parse(`${month}-${pad(Math.min(+today.slice(8) - 1, 2 + (i % 5)))}T05:00:00Z`)));
  });
  ac.payments.sort((a, b) => b.at - a.at); ac.receiptSeq = seq;
  [['p2', '434512908761', 3 * 3600e3], ['p8', '611203984457', 5 * 3600e3], ['p19', '502918334610', 14 * 3600e3]].forEach(([pid, utr, ago], i) => { const p = ac.players.find(x => x.id === pid); const b = C.billFor(ac, p, month, today); p.fees[month] = { st: 'verify', amt: b.amt, utr }; ac.queue.push({ id: 'q' + i, pid, m: month, amt: b.amt, utr, at: now - ago, by: p.parentName }); });
  // admissions
  const AD_ = [['Atharv Jadhav', 'Swim Level 1', 'Swati Jadhav', 'Instagram', 2800, 'enquiry', 2], ['Kiaan Malhotra', 'U-12 Cricket', 'Rohit Malhotra', 'Walk-in', 2500, 'enquiry', 30], ['Mira Sequeira', 'Skating Kids', 'Ann Sequeira', 'Referral', 1800, 'enquiry', 50], ['Shaurya Pawar', 'U-15 Football', 'Ajit Pawar', 'Google', 3500, 'trial', 70], ['Avni Deshmukh', 'Badminton', 'Rekha Deshmukh', 'School camp', 2000, 'trial', 80], ['Laksh Wagh', 'U-14 Basketball', 'Ganesh Wagh', 'Instagram', 2200, 'trial', 90], ['Parth Gokhale', 'Tennis Starters', 'Medha Gokhale', 'Referral', 3000, 'fees', 100], ['Siya Rane', 'Karate Juniors', 'Nitin Rane', 'Instagram', 1800, 'fees', 110], ['Ayaan Qureshi', 'Athletics Squad', 'Farah Qureshi', 'Walk-in', 2000, 'enrolled', 200], ['Tara Lobo', 'U-8 Football', 'Glen Lobo', 'Referral', 2000, 'enrolled', 300], ['Rehan Ali', 'U-12 Cricket', 'Salim Ali', 'Instagram', 2500, 'lost', 400]];
  AD_.forEach(([n, age, parent, src, fee, s, h], i) => ac.adm.push({ id: 'e' + i, n, age, parent, phone: '', src, fee, s, note: '', at: now - h * 3600e3, trial: s === 'trial' ? ['Sat 6:30 AM', 'Sat 8:00 AM', 'Sun 7:30 AM'][i % 3] : '' }));
  // notices
  ac.notices = [
    { id: 'n1', title: 'League match vs Thane Tigers on Sunday', body: 'U-12 Cricket play on Sunday at 8:00 AM at the Sector 19 ground. Report by 7:30 AM in whites with your own bat if you have one.', to: 'b3', tag: 'Fixture', at: now - 5 * 3600e3, by: 'Priya Menon' },
    { id: 'n2', title: 'Ground maintenance next Thursday', body: 'Football ground 2 is closed for maintenance next Thursday. U-15 Football moves to Saturday, same time.', to: 'all', tag: 'Schedule', at: now - 26 * 3600e3, by: 'Nikhil Deshpande' },
    { id: 'n4', title: 'Swim kit check', body: 'Swim Level 1: bring a cap, goggles and a towel every session. No entry to the pool without a cap.', to: 'b8', tag: 'Kit', at: now - 2 * DAY, by: 'Sana Qureshi' },
    { id: 'n3', title: 'Fees open for next month', body: `Fees are due by the ${ac.dueDay}th. Pay by UPI in the app and paste the transaction ID.`, to: 'all', tag: 'Fees', at: now - 3 * DAY, by: 'Nikhil Deshpande' }];
  // offers
  ac.offers = [
    { id: 'o1', kind: 'camp', title: 'Christmas holiday camp, 5 days', body: 'Two sessions a day from 22 to 26 Dec for ages 6 to 14. Lunch and a camp T-shirt included. Only 30 places.', price: 3500, was: 4500, until: T.add(today, 12), to: 'all', at: now - 20 * 3600e3, by: 'Nikhil Deshpande', reach: 0, apps: 0, int: {} },
    { id: 'o2', kind: 'fee', title: '10% off when you pay 3 months together', body: 'Pay January, February and March fees in one go before the 5th and get 10% off.', price: null, was: null, until: T.add(today, 25), to: 'all', at: now - 3 * DAY, by: 'Nikhil Deshpande', reach: 0, apps: 0, int: {} },
    { id: 'o3', kind: 'kit', title: 'Academy kit at a special price', body: 'Jersey, shorts and socks set. Collect at the office after any session.', price: 1200, was: 1500, until: T.add(today, -2), to: 'all', at: now - 20 * DAY, by: 'Priya Menon', reach: 0, apps: 0, int: {} },
    { id: 'o4', kind: 'camp', title: 'Swim stroke clinic, 4 Sundays', body: 'Extra pool time on Sunday mornings to fix breathing and turns. Small groups of 6 with Coach Sana.', price: 1600, was: 2000, until: T.add(today, 10), to: 'sport:swimming', at: now - 30 * 3600e3, by: 'Sana Qureshi', reach: 0, apps: 0, int: {} },
    { id: 'o5', kind: 'kit', title: 'Racket and shuttle starter pack', body: 'A light racket, a tube of shuttles and a grip. Collect at the court after the weekend session.', price: 1450, was: 1800, until: T.add(today, 15), to: 'sport:badminton', at: now - 2 * DAY, by: 'Rohan D\'Souza', reach: 0, apps: 0, int: {} }];
  ac.offers.forEach(o => { const ps = active(ac).filter(x => o.to === 'all' || (o.to.startsWith('sport:') && C.batchSport(ac, x.batch) === o.to.slice(6))); o.reach = ps.length; o.apps = new Set(ps.map(x => x.parentUid).filter(Boolean)).size; });
  ac.offers[0].int[parentUids['Imtiaz Shaikh']] = { at: now - 6 * 3600e3, name: 'Imtiaz Shaikh', pids: ['p2'] };
  ac.offers[0].int[parentUids['Divya Nair']] = { at: now - 2 * 3600e3, name: 'Divya Nair', pids: ['p3'] };
  // tournaments
  const sun = k => { let d = today; while (T.dow(d) !== 0) d = T.add(d, 1); return T.add(d, 7 * k); };
  ac.tournaments = [
    { id: 't1', name: 'Thane Junior Cricket League', cat: 'League', batch: 'b3', start: sun(-3), end: T.add(sun(-3), 80), venue: 'Home and away, Thane and Navi Mumbai', entry: 4000, format: '20 overs a side, 8 teams', squad: ['p4', 'p6', 'p14', 'p17', 'p24'], result: '',
      matches: [{ id: 'm1', date: sun(-3), time: '08:00', vs: 'Belapur Cricket Club', venue: 'Cricket nets, Sector 19', score: [118, 121], scorers: [['p24', 42], ['p4', 31]], potm: 'p24' }, { id: 'm2', date: sun(-2), time: '08:00', vs: 'Vashi Gymkhana U-12', venue: 'Vashi Gymkhana ground', score: [146, 109], scorers: [['p4', 56], ['p14', 38]], potm: 'p4' }, { id: 'm3', date: sun(-1), time: '08:30', vs: 'Airoli Strikers', venue: 'Cricket nets, Sector 19', score: [132, 98], scorers: [['p14', 47], ['p6', 29]], potm: 'p14' }, { id: 'm4', date: sun(0), time: '08:00', vs: 'Thane Tigers', venue: 'Cricket nets, Sector 19', score: null, scorers: [], potm: '' }, { id: 'm5', date: sun(1), time: '09:00', vs: 'Panvel Cricket Academy', venue: 'New Panvel Sports Complex', score: null, scorers: [], potm: '' }] },
    { id: 't2', name: 'Navi Mumbai Youth Cup', cat: 'Cup', batch: 'b4', start: T.add(sun(1), -1), end: T.add(sun(2), 0), venue: 'CIDCO Ground, Vashi', entry: 3000, format: 'Groups, then knockouts', squad: ['p7', 'p11', 'p13', 'p19'], result: '',
      matches: [{ id: 'm6', date: T.add(sun(1), -1), time: '09:00', vs: 'Ghansoli FC', venue: 'CIDCO Ground, Vashi', score: null, scorers: [], potm: '' }, { id: 'm7', date: sun(1), time: '11:00', vs: 'Nerul Rangers', venue: 'CIDCO Ground, Vashi', score: null, scorers: [], potm: '' }] },
    { id: 't3', name: 'Kharghar Kids Festival', cat: 'Festival', batch: 'b2', start: T.add(sun(-5), -1), end: T.add(sun(-5), -1), venue: 'Central Park, Kharghar', entry: 1500, format: 'One day, 5-a-side', squad: ['p1', 'p2', 'p9', 'p15', 'p22'], result: 'Runners-up',
      matches: [{ id: 'm8', date: T.add(sun(-5), -1), time: '08:00', vs: 'Seawoods Kickers', venue: 'Central Park', score: [2, 0], scorers: [['p1', 2]], assists: [['p9', 1]], potm: 'p1' }, { id: 'm9', date: T.add(sun(-5), -1), time: '10:30', vs: 'Vashi United (final)', venue: 'Central Park', score: [1, 2], scorers: [['p1', 1]], assists: [['p15', 1]], potm: 'p9' }] },
    { id: 't4', name: 'Navi Mumbai Junior Badminton Open', cat: 'Open', batch: 'b5', start: T.add(sun(-1), -1), end: sun(-1), venue: 'Badminton court 2, Sports complex', entry: 800, format: 'Singles, best of 3 games', squad: ['p8', 'p12', 'p20', 'p21'], result: 'Semi-finals',
      matches: [{ id: 'm10', date: T.add(sun(-1), -1), time: '09:00', vs: 'Nerul Shuttlers', venue: 'Sports complex', score: [2, 0], scorers: [['p21', 2]], potm: 'p21' }, { id: 'm11', date: T.add(sun(-1), -1), time: '11:30', vs: 'Vashi Smashers', venue: 'Sports complex', score: [2, 1], scorers: [['p8', 2]], potm: 'p8' }, { id: 'm12', date: sun(-1), time: '10:00', vs: 'Thane Racket Club (semi)', venue: 'Sports complex', score: [1, 2], scorers: [['p21', 1]], potm: '' }] },
    { id: 't5', name: 'Kharghar 3x3 Hoops', cat: 'Cup', batch: 'b7', start: sun(1), end: sun(1), venue: 'Basketball court A, Sector 21', entry: 1200, format: '3 on 3, 10 minute games', squad: ['p27', 'p28', 'p29'], result: '',
      matches: [{ id: 'm13', date: sun(1), time: '16:00', vs: 'Seawoods Hoopers', venue: 'Basketball court A, Sector 21', score: null, scorers: [], potm: '' }, { id: 'm14', date: sun(1), time: '17:00', vs: 'Belapur Bulls', venue: 'Basketball court A, Sector 21', score: null, scorers: [], potm: '' }] }];
  C.SPORT_ORDER.filter(k => k !== 'football' && k !== 'other').forEach(k => C.addStarterDrills(ac, k));
  const dr = (sp, ...ix) => { const all = ac.drills.filter(d => C.drillSport(ac, d) === sp); return ix.map(i => all[i < 0 ? all.length + i : i].id); };
  ac.plans = { b1: { focus: 'Dribbling with both feet', drills: ['d1', 'd3', 'd7'], note: 'Lots of touches. Keep groups of 3.' }, b2: { focus: 'Passing and moving', drills: ['d1', 'd2', 'd9', 'd7'], note: 'Praise the pass before the goal.' }, b3: { focus: 'Batting through the middle overs before Sunday', drills: dr('cricket', 0, 1, 2, 7), note: 'Each batter faces 3 overs in the nets. Running between wickets at the end.' }, b4: { focus: 'Pressing as a unit', drills: ['d1', 'd6', 'd9', 'd7'], note: 'Cup squad stays 10 minutes extra on Thursday.' }, b5: { focus: 'Clears and drops from the back court', drills: dr('badminton', 0, 1, 3, 8), note: 'Practice games at the end, winners stay on.' },
    b6: { focus: 'Rally 10 balls cross-court', drills: dr('tennis', 0, 1, 2, 5), note: 'Count rallies out loud. Serve practice last 10 minutes.' }, b7: { focus: 'Layups with both hands', drills: dr('basketball', 0, 1, 3, 6), note: '3x3 squad stays for 15 minutes on Friday.' }, b8: { focus: 'Freestyle breathing every 3 strokes', drills: dr('swimming', 0, 1, 2, -1), note: 'Kickboards for new swimmers. Lifeguard on deck at all times.' },
    b9: { focus: 'Stopping safely', drills: dr('skating', 0, 1, 2, 4), note: 'Helmets and knee pads on before entering the rink.' }, b10: { focus: 'Sprint starts for the district meet', drills: dr('athletics', 0, 1, 2, 3), note: 'Time every flying 30 m and note it.' }, b11: { focus: 'Yellow belt kata', drills: dr('martial', 0, 1, 3, 5), note: 'Grading in three weeks. Partner work only with pads.' },
    b12: { focus: 'Third-ball attack after serve', drills: dr('tabletennis', 0, 1, 3, 6), note: 'Rotate tables every 10 minutes.' }, b13: { focus: 'Serve receive and first pass', drills: dr('volleyball', 0, 1, 3, 6), note: 'School league in two weeks.' }, b14: { focus: 'Penalty corners', drills: dr('hockey', 0, 1, 5, 6), note: 'Shin guards and mouth guards every session.' },
    b15: { focus: 'Ankle holds as a chain', drills: dr('kabaddi', 0, 3, 4, 7), note: 'Mats dry before starting.' }, b16: { focus: 'Faster pole dives', drills: dr('khokho', 0, 1, 3, 6), note: 'Inter-school match on Saturday.' }, b17: { focus: 'Cartwheel to round-off', drills: dr('gymnastics', 0, 2, 3, 4), note: 'Spotter on every handstand.' },
    b18: { focus: 'Round kicks for the yellow belt test', drills: dr('taekwondo', 0, 1, 3, 4), note: 'Doboks clean for grading.' }, b19: { focus: 'Jab, cross, slip', drills: dr('boxing', 0, 1, 2, 4), note: 'No head contact for under 12s.' }, b20: { focus: 'Double leg takedown', drills: dr('wrestling', 0, 1, 2, 6), note: 'Weigh-in every Friday.' },
    b21: { focus: 'Same anchor every arrow', drills: dr('archery', 0, 1, 3, 5), note: 'Whistle rules on the range: nobody walks forward until the second whistle.' }, b22: { focus: 'Holding steady for 10-shot series', drills: dr('shooting', 0, 1, 2, 5), note: 'Safety briefing before every session. Rifles stay in the rack until called.' }, b23: { focus: 'Forks and pins', drills: dr('chess', 0, 2, 4, 6), note: 'Rapid games 15+10 with notation.' },
    b24: { focus: 'Sole control and quick rotations', drills: dr('futsal', 0, 1, 5, -1), note: 'Flat-soled shoes only on the court.' }, b25: { focus: 'Third-shot drops and getting to the kitchen', drills: dr('pickleball', 0, 2, 3, -1), note: 'Ladder matches last 30 minutes. Rotate partners every game.' },
    b26: { focus: 'Back-wall exits', drills: dr('padel', 0, 2, 4, -1), note: 'Eye protection for under 14s.' }, b27: { focus: 'Length to the back corners', drills: dr('squash', 0, 1, 5, -1), note: 'Goggles on court at all times.' },
    b28: { focus: 'Balance holds and pranayama', drills: dr('yoga', 1, 3, 7, -1), note: 'Empty stomach, mats and water bottles. Log practice hours after class.' }, b29: { focus: 'Paceline and pacing on the Palm Beach loop', drills: dr('cycling', 0, 1, 5, -1), note: 'Helmet, lights, spare tube. Lead car with flashers. Stay in single file.' },
    b30: { focus: 'Footwork and belay checks', drills: dr('climbing', 0, 1, 2, 6), note: 'Partner check before every climb: harness, knot, belay device.' }, b31: { focus: 'Short game inside 50 m', drills: dr('golf', 0, 4, 6, -1), note: 'Range balls stay in the bay. Wait for the horn before collecting.' },
    b32: { focus: 'Rising trot and smooth transitions', drills: dr('horseriding', 0, 1, 3, 4), note: 'Hats and boots with a heel. No riding a horse marked resting.' } };
  Object.entries(ac.plans).forEach(([bid, p]) => { p.at = now - 2 * DAY; p.by = (ac.staff.find(x => x.id === (ac.batches.find(b => b.id === bid) || {}).coach) || {}).name || 'Arjun Nair'; });
  ac.progress = { p1: { scores: [4, 5, 3, 4, 4, 5], note: 'Aarav reads the game well and his passing is sharp. Next month we work on shooting with the left foot.', at: now - 6 * DAY, by: 'Farhan Shaikh', m: month }, p21: { scores: [3, 4, 3, 3, 4, 5], note: 'Anvi is a great team player and never misses a session. Working on first touch under pressure.', at: now - 4 * DAY, by: 'Rohan D\'Souza', m: month }, p7: { scores: [4, 4, 4, 3, 5, 4], note: 'Strong engine. Keep working on the first touch when pressed.', at: now - 8 * DAY, by: 'Arjun Nair', m: month },
    p4: { scores: [5, 3, 4, 4, 4, 5], note: 'Vihaan scored 56 against Vashi and is our most reliable batter. Bowling needs a steadier run-up.', at: now - 3 * DAY, by: 'Arjun Nair', m: month },
    p30: { scores: [4, 3, 2, 2, 3, 4], note: 'Advik now swims a full length of freestyle without stopping. Next we start backstroke and breathing to both sides.', at: now - 5 * DAY, by: 'Sana Qureshi', m: month },
    p28: { scores: [4, 5, 3, 4, 4, 5], note: 'Samar is our top scorer in practice games. Work on defensive slides before the 3x3.', at: now - 7 * DAY, by: 'Meghna Rao', m: month },
    p38: { scores: [4, 3, 3, 4, 4, 5], note: 'Dhruv learns forms quickly and listens well. Ready for the yellow belt grading.', at: now - 9 * DAY, by: 'Vikram Singh', m: month } };
  const pm_ = id => ac.players.find(p => p.id === id);
  // sport records for every sport: levels/belts, positions, personal bests, fitness, weight, ladders, gradings, trials, match stats, videos
  { const S = C.sxData(ac), names = { s2: 'Arjun Nair' }; const coachOf = p => (ac.staff.find(x => x.id === (ac.batches.find(b => b.id === p.batch) || {}).coach) || {}).name || 'Arjun Nair';
    const BASE = { wallp: [18, 2], dupr: [3.1, .08], dink: [22, 6], drop: [5, 1], plv: [2.6, .2], bandeja: [5, 1], vibora: [3, 1], wallx: [5, 1], rkp: [260, 40], ghost: [96, -4], drv: [6, 1], ysr: [22, 1.5], yspl: [18, -2], ybend: [25, 5], yhead: [40, 8], ybal: [30, 6], ysc: [7.1, .3], yhrs: [1.5, 0], ckm: [24, 6], c10: [1260, -30], c20: [2580, -50], cavg: [24, 1], clong: [42, 8], cftp: [150, 10], cgr: [8, 1], cbo: [3, 1], croutes: [6, 1], cspd: [14.5, -.6], chang: [30, 6], cpull: [6, 1], hcp: [22, -1.2], g18: [96, -2], g9: [48, -1], drvc: [150, 8], putt: [5, 1], chip: [4, 1], hjump: [70, 6], hdres: [61, 2], hflt: [8, -2], hrides: [1, 0], jug: [25, 8], shotspd: [52, 3], bspd: [88, 3], yoyo: [13.5, .5], smash: [118, 6], fw6: [58, -2.5], srv: [96, 5], fs: [5, 1], rally: [40, 12], ft: [5, 1], tp: [3, 1], srvacc: [6, 1], drag: [62, 4], pole: [180, 8], s25f: [24.5, -1.4], s50f: [52, -2.6], s100f: [118, -5], s50b: [61, -2.5], s50br: [66, -2.8], s50fl: [64, -3], s100im: [138, -6], a60: [9.6, -.15], a100: [14.8, -.25], a200: [31.5, -.6], a400: [72, -1.6], a800: [168, -4], a1500: [352, -8], alj: [3.9, .12], ahj: [1.2, .04], asp: [7.4, .3], k200: [27, -.8], k500: [64, -1.6], k1000: [134, -3], kart: [42, 2.5], gfx: [10.8, .4], gvt: [11.2, .3], gbb: [10.4, .5], gub: [9.8, .4], gaa: [42, 1.4], kata: [7.2, .2], k30: [38, 3], poom: [6.9, .2], p30: [62, 4], pull: [6, 1], rope: [21, -1.5], r10: [286, 9], r18: [262, 10], r30: [228, 11], r50: [205, 12], s10: [91.4, 1.6], s60: [566, 9], s40: [372, 7], elo: [1180, 45], puz: [28, 9], pzr: [1250, 60], sc: [70, 4], f30: [5.6, -.12], fbeep: [6.5, .5], fvj: [32, 2], fsh: [12.6, -.25], fpl: [55, 10], fsr: [18, 1.5], fbj: [158, 6], fpu: [22, 3] };
    const rnd2 = x => Math.round(x * 100) / 100;
    ac.players.forEach((p, i) => { const k = C.batchSport(ac, p.batch), X = C.sxOf(k), pr = S.prof[p.id] = { lv: 0, hist: [], vids: [] };
      const lv = Math.min(X.lv.length - 2, (i * 3 + p.no) % Math.max(2, Math.ceil(X.lv.length * .6))); pr.lv = lv;
      if (lv > 0) pr.hist.push({ lv, sport: k, date: T.add(today, -(50 + (i * 11) % 90)), by: coachOf(p), note: X.lw === 'Belt' ? 'Belt grading' : 'Level test' });
      if (X.pos.length) pr.pos = X.pos[(i + p.no) % X.pos.length];
      pr.x = {}; X.prof.forEach(([key, , opts], j) => { pr.x[key] = opts === 'P' ? '' : opts ? opts[(i + j) % opts.length] : ({ paddle: ['Joola Hyperion', 'Selkirk Vanguard', 'Franklin Signature'][i % 3], racket: k === 'squash' ? 'Dunlop Sonic Core, 125 g' : 'Bullpadel Vertex, diamond', bike: ['Btwin Triban RC120, 51 cm', 'Firefox Road Runner, 48 cm'][i % 2], fit: 'Saddle 68 cm, reach 52 cm', course: 'Yoga Certification Board Level 1 (Protocol Instructor)', belayOn: T.full(T.add(today, -40)), shoe: 'UK ' + (3 + i % 4), clubs: 'US Kids Golf set, 54 in', hat: 'Size 54, checked ' + T.short(T.add(today, -20)), allergy: i % 2 ? 'Nervous on canter, keep on a calm horse' : '', eq: k === 'shooting' ? 'Walther LG400, serial W-' + (40211 + i) : 'Recurve, 22 lb', lic: 'NRAI renewal ' + (2025 + (i % 2)) + '-' + pad(40 + i), style: k === 'chess' ? ['Italian Game', 'Queen\'s Gambit', 'London System'][i % 3] : '' })[key] || ''; });
      if (i % 3 === 0) pr.reg = { football: 'MFA-', cricket: 'MCA-', chess: 'FIDE ', shooting: 'NRAI-', swimming: 'SFI-', athletics: 'AFI-' }[k] ? { football: 'MFA-', cricket: 'MCA-', chess: 'FIDE ', shooting: 'NRAI-', swimming: 'SFI-', athletics: 'AFI-' }[k] + (25000000 + i * 7919) : '';
      const evs = (k === 'golf' ? X.ev.slice(3) : X.ev.filter(e => e[3] !== 'sum' || k === 'cycling' || k === 'climbing').slice(0, 3)).concat(i % 2 ? [C.FITNESS[0], C.FITNESS[1]] : [C.FITNESS[2]]);
      evs.forEach((e, j) => { const b = BASE[e[0]] || [10, 1]; const lvl = 1 + ((i + j) % 4) * .08; for (let n = 0; n < 3; n++) { const v = e[2] === 'n' && b[0] > 100 ? Math.round(b[0] * lvl + b[1] * n) : rnd2((e[3] === 'low' ? b[0] / lvl : b[0] * lvl) + b[1] * n + (n === 2 && (i + j) % 3 === 0 ? -b[1] * 1.5 : 0));
        S.recs.push({ id: 'r' + p.id + e[0] + n, pid: p.id, ev: e[0], val: e[0] === 'dupr' ? Math.round(v * 100) / 100 : e[0] === 'plv' || e[0] === 'hcp' ? Math.round(v * 10) / 10 : C.GRADES[e[2]] ? Math.min(C.GRADES[e[2]].length - 1, Math.round(v)) : ['n', 'kmh', 'cm', 'w', 'km'].includes(e[2]) ? Math.round(v) : e[2] === 'lvl' ? Math.round(v * 2) / 2 : e[2] === 'pts' ? Math.round(v * 10) / 10 : v, date: T.add(today, -(56 - n * 21 + j)), note: n === 2 && e[0][0] !== 'f' ? 'Test day' : '', by: coachOf(p), at: now - (56 - n * 21) * DAY }); } });
      if (C.WEIGHT_SPORTS.includes(k)) { const w0 = 26 + (p.no * 3 + i * 7) % 30; [0, 1, 2].forEach(n => S.recs.push({ id: 'w' + p.id + n, pid: p.id, ev: 'wt', val: Math.round((w0 + n * .4 - (k === 'wrestling' || k === 'boxing' ? n * .9 : 0)) * 10) / 10, date: T.add(today, -(42 - n * 14)), note: n === 2 && (k === 'wrestling' || k === 'boxing') ? 'Less fried food, more dal and eggs before weigh-in' : '', by: coachOf(p), at: now - (42 - n * 14) * DAY })); } });
    // a swimmer passed recently; Advik's level history (parent demo)
    { const a = S.prof.p30; a.lv = 2; a.hist = [{ lv: 2, sport: 'swimming', date: T.add(today, -60), by: 'Sana Qureshi', note: 'Level test' }, { lv: 1, sport: 'swimming', date: T.add(today, -150), by: 'Sana Qureshi', note: 'Level test' }]; a.vids = [{ id: 'v1', url: 'https://www.youtube.com/watch?v=5HLW2AI1Ink', title: 'Freestyle breathing drill to practise at home', date: T.add(today, -6), by: 'Sana Qureshi' }]; }
    S.prof.p1.vids = [{ id: 'v2', url: 'https://www.youtube.com/watch?v=zyGNzjkDmPQ', title: 'Passing drill from Tuesday', date: T.add(today, -3), by: 'Farhan Shaikh' }];
    // gradings: karate yellow belt test coming up, taekwondo done, swim level test coming up
    S.gradings = [{ id: 'gr1', bid: 'b11', sport: 'martial', title: 'Belt grading (kyu test)', date: T.add(today, 12), cands: ['p38', 'p39', 'p40'], res: {}, done: false, by: 'Vikram Singh' },
      { id: 'gr2', bid: 'b8', sport: 'swimming', title: 'Swim level test', date: T.add(today, 9), cands: ['p30', 'p31', 'p32'], res: {}, done: false, by: 'Sana Qureshi' },
      { id: 'gr3', bid: 'b18', sport: 'taekwondo', title: 'Colour belt grading', date: T.add(today, -18), cands: ['p53', 'p54'], res: { p53: 'pass', p54: 'fail' }, done: true, by: 'Vikram Singh' }];
    // ladders (badminton, tennis, table tennis, chess) with a few results
    S.ladders = { b5: ['p21', 'p8', 'p16', 'p12', 'p20'], b6: ['p26', 'p25'], b12: ['p42', 'p41'], b23: ['p64', 'p63'] };
    S.ladderLog = [{ id: 'lm1', bid: 'b5', w: 'p21', l: 'p8', score: '21-18, 21-19', date: T.add(today, -2), by: 'Rohan D\'Souza' }, { id: 'lm2', bid: 'b5', w: 'p16', l: 'p12', score: '21-15, 18-21, 21-16', date: T.add(today, -5), by: 'Rohan D\'Souza' }, { id: 'lm3', bid: 'b5', w: 'p8', l: 'p20', score: '21-11, 21-14', date: T.add(today, -9), by: 'Rohan D\'Souza' },
      { id: 'lm4', bid: 'b23', w: 'p64', l: 'p63', score: '1-0 (Sicilian)', date: T.add(today, -7), by: 'Neha Joshi' }, { id: 'lm5', bid: 'b6', w: 'p26', l: 'p25', score: '6-4', date: T.add(today, -4), by: 'Tanvi Kulkarni' }];
    // 1.14.0 sports: ladders + doubles partners, cycling routes, golf scorecards, yoga and riding hours, horses / bikes / safety gear
    Object.assign(S.ladders, { b25: ['p69', 'p67', 'p70', 'p68'], b26: ['p72', 'p71'], b27: ['p73', 'p74'] });
    S.ladderLog.push({ id: 'lm6', bid: 'b25', w: 'p69', l: 'p67', score: '11-7, 11-9', date: T.add(today, -1), by: 'Rohan D\'Souza' }, { id: 'lm7', bid: 'b27', w: 'p73', l: 'p74', score: '11-8, 9-11, 11-6, 11-4', date: T.add(today, -3), by: 'Kiran Bhatia' }, { id: 'lm8', bid: 'b26', w: 'p72', l: 'p71', score: '6-4, 7-5', date: T.add(today, -6), by: 'Tanvi Kulkarni' });
    [['p67', 'p68'], ['p69', 'p70'], ['p71', 'p72']].forEach(([a, b]) => { [[a, b], [b, a]].forEach(([x, y]) => { S.prof[x].x.partner = y; S.prof[x].x.partnerN = pm_(y).name; if (pm_(x).batch === 'b25') S.prof[x].pos = 'Doubles'; }); });
    const R = (pid, ev, val, back, note, extra) => S.recs.push(Object.assign({ id: 'r' + pid + ev + back, pid, ev, val, date: T.add(today, -back), note: note || '', by: coachOf(pm_(pid)), at: now - back * DAY }, extra || {}));
    S.routes = [{ id: 'rt1', sport: 'cycling', name: 'Palm Beach Road loop', km: 18, note: 'Flat, start at Vashi bridge', by: 'Kunal Shetty' }, { id: 'rt2', sport: 'cycling', name: 'Kharghar hills climb', km: 9, note: 'Steady climb, about 180 m up', by: 'Kunal Shetty' }];
    [['p77', 2010, 1180], ['p78', 1935, 1105]].forEach(([pid, a, b]) => { [0, 1, 2].forEach(n => { R(pid, 'rt_rt1', a - n * 28, 35 - n * 14); R(pid, 'rt_rt2', b - n * 22, 30 - n * 14); }); });
    const PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 5, 4];
    [['p81', 1], ['p82', 2]].forEach(([pid, f]) => { for (let n = 0; n < 6; n++) { const h = n % 3 === 2 ? 9 : 18, par = PAR.slice(0, h), sc = par.map((x, j) => x + ((j * 7 + n * 3 + f) % 5 === 0 ? 0 : (j + n + f) % 4 === 0 ? 2 : 1) - ((j + n) % 11 === 0 ? 1 : 0)), tot = sc.reduce((t, x) => t + x, 0), pt = par.reduce((t, x) => t + x, 0);
      R(pid, h === 18 ? 'g18' : 'g9', tot, 70 - n * 12, `${n % 2 ? 'Kharghar Valley Golf Course' : 'Bombay Presidency Golf Club'} · +${tot - pt}`, { card: { course: n % 2 ? 'Kharghar Valley Golf Course' : 'Bombay Presidency Golf Club', par, s: sc } });
      const hc = C.hcpFrom(S.recs.filter(r => r.pid === pid)); if (hc != null) R(pid, 'hcp', hc, 70 - n * 12, 'Worked out from scorecards', { at: now - (70 - n * 12) * DAY + 1 }); } });
    ['p75', 'p76'].forEach((pid, f) => { for (let n = 0; n < 34 - f * 10; n++) R(pid, 'yhrs', n % 4 === 0 ? 1.5 : 1, 2 + n * 2, n % 5 === 0 ? 'Surya namaskar, balance holds, pranayama' : ''); });
    ['p83', 'p84'].forEach((pid, f) => { for (let n = 0; n < 16 - f * 5; n++) R(pid, 'hrides', 1, 2 + n * 4); });
    const LG = (type, back, next, note, by) => ({ id: 'al' + type.slice(0, 3) + back + (next || 0), type, date: T.add(today, -back), next: next == null ? '' : T.add(today, next), note: note || '', by: by || 'Kunal Shetty' });
    S.assets = [
      { id: 'as1', sport: 'horseriding', name: 'Sultan', info: { breed: 'Marwari', age: '11', ht: '15.1', temp: 'Calm, good for beginners' }, pid: 'p83', logs: [LG('Vet check', 12, 78, 'Dr Kulkarni: fit to ride, teeth fine'), LG('Farrier (shoeing)', 30, 12, 'Front shoes replaced'), LG('Deworming', 60, 30)] },
      { id: 'as2', sport: 'horseriding', name: 'Rani', info: { breed: 'Kathiawari', age: '8', ht: '14.3', temp: 'Forward, for canter riders' }, pid: 'p84', logs: [LG('Farrier (shoeing)', 40, -2, 'Due again in 6 weeks'), LG('Vaccination', 90, 270, 'Tetanus and flu')] },
      { id: 'as3', sport: 'horseriding', name: 'Bijli', info: { breed: 'Thoroughbred cross', age: '14', ht: '16.0', temp: 'Experienced riders only' }, pid: '', rest: T.add(today, 5), logs: [LG('Injury or rest', 2, 5, 'Slight heat in the left fore. Box rest, cold hosing twice a day.'), LG('Vet check', 30, 60, 'Fit')] },
      { id: 'as4', sport: 'cycling', name: 'Academy bike 1', info: { make: 'Btwin Triban RC120', size: '51 cm', fit: 'Saddle 68 cm, reach 52 cm' }, pid: 'p77', logs: [LG('Bike fit', 20, null, 'Saddle up 1 cm, cleats set'), LG('Service', 45, 4, 'Full service, new brake pads')] },
      { id: 'as5', sport: 'cycling', name: 'Neil\'s road bike', info: { make: 'Firefox Road Runner', size: '48 cm', fit: 'Saddle 64 cm, reach 49 cm' }, pid: 'p78', logs: [LG('Tyres or tubes', 6, null, 'New rear tube'), LG('Service', 25, 65)] },
      { id: 'as6', sport: 'climbing', name: 'Rope 1 (60 m)', info: { type: 'Dynamic rope, 9.8 mm', made: 'Jun 2025', len: '60 m' }, pid: '', logs: [LG('Inspection', 10, 20, 'No core shots, sheath fine', 'Manpreet Kaur')] },
      { id: 'as7', sport: 'climbing', name: 'Rope 2 (60 m)', info: { type: 'Dynamic rope, 10 mm', made: 'Jan 2024', len: '60 m' }, pid: '', logs: [LG('Held a big fall', 4, 0, 'Factor-1 fall in lead practice. Inspect before next use.', 'Manpreet Kaur'), LG('Inspection', 40, null, 'Fine', 'Manpreet Kaur')] },
      { id: 'as8', sport: 'climbing', name: 'Harness set A (8)', info: { type: 'Harnesses, kids XS to M', made: 'Mar 2025' }, pid: '', logs: [LG('Inspection', 25, 5, 'All 8 fine', 'Manpreet Kaur')] },
      { id: 'as9', sport: 'climbing', name: 'Tara\'s harness', info: { type: 'Harness', len: 'XS' }, pid: 'p79', logs: [LG('Inspection', 15, 75, '', 'Manpreet Kaur')] }];
    S.assets.forEach(a => { a.at = now - 100 * DAY; });
    // selection trials
    S.trials = [{ id: 'tr1', title: 'Navi Mumbai U-15 football district trial', date: T.add(today, -6), spots: 3, cands: ['p7', 'p11', 'p13', 'p19', 'p2'], rate: { p7: 8, p11: 6, p13: 9, p19: 7, p2: 7 }, picked: ['p7', 'p13', 'p19'], done: true, by: 'Arjun Nair', note: 'Speed, first touch and attitude' },
      { id: 'tr2', title: 'District swim squad selection', date: T.add(today, 10), spots: 2, cands: ['p30', 'p31', 'p32'], rate: {}, picked: [], done: false, by: 'Sana Qureshi', note: '50 m freestyle under 50 seconds' }];
    // match stats: cricket league scorecards, football festival, badminton open
    const T1 = ac.tournaments.find(t => t.id === 't1'), T3 = ac.tournaments.find(t => t.id === 't3'), T4 = ac.tournaments.find(t => t.id === 't4');
    const ck = [[['p24', 42, 35, 5, 1, 1, 0, 0, 0, 0], ['p4', 31, 28, 3, 0, 1, 4, 26, 2, 1], ['p6', 12, 15, 1, 0, 1, 4, 31, 1, 0], ['p14', 18, 20, 2, 0, 1, 3, 24, 1, 1], ['p17', 6, 9, 0, 0, 1, 4, 35, 0, 0]],
      [['p4', 56, 41, 7, 1, 1, 4, 22, 2, 0], ['p14', 38, 30, 4, 1, 0, 2.3, 18, 2, 1], ['p24', 22, 19, 2, 0, 1, 0, 0, 0, 1], ['p6', 14, 12, 1, 0, 1, 4, 27, 3, 0], ['p17', 9, 11, 0, 0, 1, 4, 29, 1, 0]],
      [['p14', 47, 38, 5, 1, 1, 3, 19, 2, 0], ['p6', 29, 25, 3, 0, 1, 4, 21, 3, 1], ['p4', 22, 18, 2, 1, 1, 4, 25, 2, 0], ['p24', 18, 15, 2, 0, 0, 0, 0, 0, 2], ['p17', 8, 10, 1, 0, 1, 4, 26, 1, 0]]];
    const ckK = ['r', 'b', 'f4', 's6', 'out', 'ov', 'rc', 'w', 'ct'];
    ck.forEach((rows, mi) => { T1.matches[mi].stats = Object.fromEntries(rows.map(([pid, ...v]) => [pid, Object.fromEntries(ckK.map((key, j) => [key, v[j]]).filter(([key, x]) => x || key === 'r' || key === 'out'))])); });
    T3.matches[0].stats = { p1: { min: 30, sot: 3 }, p9: { min: 30, sot: 1 }, p2: { min: 30, yc: 0 }, p15: { min: 20 }, p22: { min: 30, sv: 4, cs: 1 } };
    T3.matches[1].stats = { p1: { min: 30, sot: 2 }, p9: { min: 30 }, p2: { min: 25, yc: 1 }, p15: { min: 30, sot: 1 }, p22: { min: 30, sv: 3 } };
    T4.matches[0].stats = { p21: { w: 1, gw: 2, gl: 0 } }; T4.matches[1].stats = { p8: { w: 1, gw: 2, gl: 1 } }; T4.matches[2].stats = { p21: { w: 0, gw: 1, gl: 2 } };
  }
  pm_('p1').med = { blood: 'B+', allergy: '', note: '', ename: 'Sneha Patil', ephone: '' }; pm_('p11').med = { blood: 'O+', allergy: 'Peanuts', note: 'Carries an EpiPen in the kit bag', ename: '', ephone: '' }; pm_('p21').med = { blood: 'O-', allergy: 'Dust', note: 'Mild, no medicine', ename: '', ephone: '' };
  ac.players.forEach((p, i) => { C.DOCS.forEach(([k], j) => { if ((i * 7 + j * 3) % 5 !== 0) p.docs[k] = { at: now - 30 * DAY, by: p.parentName }; }); });
  ac.injuries = [{ id: 'i1', pid: 'p11', what: 'Ankle sprain (left)', status: 'out', back: T.add(today, 7), since: T.add(today, -7), by: 'Arjun Nair' }, { id: 'i2', pid: 'p5', what: 'Bruised knee', status: 'light', back: T.add(today, 2), since: T.add(today, -4), by: 'Farhan Shaikh' }, { id: 'i3', pid: 'p16', what: 'Hamstring tightness', status: 'fit', back: '', since: T.add(today, -15), by: 'Rohan D\'Souza', fitOn: T.add(today, -3) }];
  ac.kit = [['Footballs, size 4', 38, 20], ['Footballs, size 5', 24, 15], ['Training cones', 120, 50], ['Bibs, orange', 14, 30], ['Bibs, blue', 31, 30], ['Goalkeeper gloves', 6, 6], ['First-aid kit', 2, 3], ['Training jersey, size S', 8, 10], ['Training jersey, size M', 19, 10], ['Match kit sets', 22, 20], ['Cricket balls, leather', 18, 24], ['Cricket bats, size 5', 9, 8], ['Batting pads and helmets', 7, 8], ['Shuttlecocks, tubes', 14, 10], ['Badminton rackets', 12, 10], ['Tennis balls', 60, 48], ['Basketballs, size 6', 9, 10], ['Kickboards', 16, 12], ['Skating helmets', 11, 12], ['Hurdles', 20, 16], ['Kick pads', 10, 8], ['Table tennis balls, 3-star', 72, 60], ['Volleyballs', 8, 10], ['Hockey sticks', 16, 14], ['Kabaddi mats', 12, 12], ['Gym mats', 10, 8], ['Taekwondo kick targets', 8, 6], ['Boxing gloves, 10 oz', 14, 12], ['Wrestling mats', 6, 6], ['Archery target faces', 30, 40], ['Air rifle pellets, tins', 9, 10], ['Chess sets and clocks', 20, 16], ['Futsal balls, size 4', 10, 8], ['Pickleball paddles', 14, 12], ['Pickleballs, outdoor', 40, 48], ['Padel balls, tubes', 9, 10], ['Squash balls, double yellow', 18, 12], ['Squash goggles', 8, 8], ['Yoga mats', 24, 20], ['Yoga blocks and straps', 20, 20], ['Cycling helmets', 9, 8], ['Spare tubes, 700c', 6, 10], ['Climbing harnesses', 10, 8], ['Climbing helmets', 10, 10], ['Golf range balls, buckets', 30, 25], ['Junior golf club sets', 6, 6], ['Riding hats', 12, 10], ['Grooming kits', 4, 4]].map(([name, have, min], i) => ({ id: 'k' + i, name, have, min }));
  ac.players.forEach((p, i) => { if (i % 5 !== 0) ac.kitGiven[p.id] = { size: ['XS', 'S', 'S', 'M', 'M', 'L'][p.no % 6], at: now - 60 * DAY }; });
  ac.expenses = [['Ground rent, football grounds 1 and 2', 'Rent', 15000, 1], ['Pool lane hire', 'Rent', 9000, 1], ['Court hire, badminton and tennis', 'Rent', 8000, 2], ['New footballs (10)', 'Equipment', 4200, 6], ['Shuttlecocks (12 tubes)', 'Equipment', 3600, 5], ['Thane Junior Cricket League entry', 'Tournament', 4000, 2], ['First-aid refill', 'Medical', 900, 14], ['Bus to Vashi match', 'Travel', 2500, 16]].map(([what, cat, amt, d], i) => ({ id: 'x' + i, what, cat, amt, date: `${month}-${pad(Math.min(d, +today.slice(8)))}` }));
  ac.salaries[month] = { s1: { amt: 18000, at: now - 2 * DAY } };
  ac.bookings = [{ id: 'k1', gid: 'g2', date: T.add(today, 3), time: '19:30', what: 'Birthday party rental', by: 'Priya Menon' }, { id: 'k2', gid: 'g5', date: T.add(today, 2), time: '19:00', what: 'Private tennis lesson', by: 'Tanvi Kulkarni' }];
  // a recent feed so every app has something in the bell
  const ctxOf = (name) => ({ name, now: now - 3600e3 });
  post(ac, ctxOf('Farhan Shaikh'), { ico: 'check', title: 'U-10 Juniors marked', sub: 'This morning · by Farhan Shaikh', aud: { roles: ['admin', 'manager'] }, href: { admin: 'attendance', manager: 'attendance' } });
  ac.queue.forEach(q => { const p = pm_(q.pid); ac.feed.unshift({ id: C.id('f'), at: q.at, by: p.parentName, ico: 'upi', title: `UPI payment from ${p.parentName}`, sub: `₹${q.amt.toLocaleString('en-IN')} for ${p.name} · ID ${q.utr}`, href: { admin: 'fees' }, aud: { roles: ['admin'] } }); });
  ac.feed.unshift({ id: C.id('f'), at: now - 2 * 3600e3, by: 'Arjun Nair', ico: 'star', title: 'New progress card for Aarav Patil', sub: 'From Farhan Shaikh', href: { parent: 'progress' }, aud: { pids: ['p1'] } });
  // one player on a break this month and one paid leave day, so the demo shows both
  { const m = today.slice(0, 7); const pb = ac.players.find(p => !(p.fees[m] && p.fees[m].st === 'paid') && !ac.queue.some(q => q.pid === p.id)); if (pb) { pb.breaks = [{ from: m, to: m, why: 'School exams', by: 'Kickstart admin', at: now }]; delete pb.fees[m]; }
    const lv = T.add(today, -3); const co = ac.staff.find(s => s.role === 'coach' && s.pay && s.pay.type === 'month'); if (co && lv.slice(0, 7) === m) { (ac.staffAtt[lv] = ac.staffAtt[lv] || {})[co.id] = { s: 'H', paid: true, why: 'Family function', by: 'Kickstart admin' }; } }
  ac.feed.sort((a, b) => b.at - a.at);
  return ac;
};

/* ---------- plans (bought with Razorpay, a licence key, or set by HQ) ---------- */
C.PLAN_DAYS = { monthly: 30, yearly: 365 };
C.applyPlan = (ac, type, now, days) => {
  if (!C.PLAN_DAYS[type]) err('Unknown plan');
  const from = Math.max(now, ac.plan && ac.plan.type !== 'trial' ? ac.plan.until : now);
  ac.plan = { type, until: from + (days || C.PLAN_DAYS[type]) * DAY, since: now, sports: C.sportsUsed(ac).length };
  ac.v = (ac.v || 0) + 1;
  ac.feed.unshift({ id: C.id('f'), at: now, by: 'Veyra', ico: 'ok', title: `${type === 'yearly' ? 'Yearly' : 'Monthly'} plan is active`, sub: 'Paid until ' + T.full(T.date(ac.plan.until)), href: { admin: 'setup' }, aud: { roles: ['admin'] } });
  return ac.plan;
};
C.mkKey = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const rnd = n => { const wc = typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.getRandomValues ? globalThis.crypto : null; if (wc) return Array.from(wc.getRandomValues(new Uint8Array(n)), b => b % 32); if (typeof require === 'function') return Array.from(require('crypto').randomBytes(n), b => b % 32); return Array.from({ length: n }, () => Math.floor(Math.random() * 32)); }; const g = () => rnd(4).map(i => a[i]).join(''); /* 1.20.1: strong randomness (32 letters, so no bias) */ return `VFB-${g()}-${g()}-${g()}`; };

if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.VFC = C;
})(typeof window !== 'undefined' ? window : globalThis);
