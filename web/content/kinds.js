// The six kinds of audio the lab teaches, and what a strong prompt says for each.
//
// Each kind has "parts": the things a prompt should pin down. The prompt coach
// looks for `words` in the prompt, and offers `chips` when a part is missing.
// To teach something new, edit this file. No other code needs to change.

const PLACES = ['room', 'bathroom', 'hall', 'hallway', 'cave', 'church', 'cathedral', 'tunnel', 'warehouse', 'garage', 'studio', 'outdoors', 'outdoor', 'indoors', 'indoor', 'kitchen', 'street', 'stairwell', 'forest', 'anechoic'];
const SPACE = [...PLACES, 'reverb', 'echo', 'echoing', 'dry', 'reverberant', 'ambience'];
const MOODS = ['calm', 'calming', 'peaceful', 'relaxed', 'relaxing', 'warm', 'cosy', 'cozy', 'hopeful', 'happy', 'joyful', 'cheerful', 'playful', 'uplifting', 'triumphant', 'heroic', 'romantic', 'tender', 'nostalgic', 'dreamy', 'wistful', 'bittersweet', 'sad', 'melancholy', 'melancholic', 'lonely', 'dark', 'tense', 'suspenseful', 'eerie', 'ominous', 'mysterious', 'scary', 'aggressive', 'angry', 'intense', 'energetic', 'driving', 'confident', 'meditative', 'devotional', 'spiritual', 'focused', 'serene', 'gentle'];
const GENRES = ['lo-fi', 'lofi', 'hip hop', 'hip-hop', 'trap', 'rap', 'house', 'techno', 'trance', 'edm', 'drum and bass', 'dubstep', 'electronic', 'synthwave', 'ambient', 'rock', 'metal', 'punk', 'indie', 'pop', 'folk', 'acoustic', 'country', 'blues', 'jazz', 'bossa nova', 'soul', 'funk', 'disco', 'r&b', 'reggae', 'classical', 'orchestral', 'cinematic', 'soundtrack', 'bollywood', 'hindustani', 'carnatic', 'ghazal', 'qawwali', 'bhangra', 'sufi', 'filmi', 'chiptune', 'latin', 'afrobeat', 'gospel', 'k-pop', 'waltz', 'ballad', 'lullaby'];
const INSTRUMENTS = ['piano', 'rhodes', 'electric piano', 'organ', 'harmonium', 'guitar', 'bass', 'violin', 'cello', 'strings', 'sitar', 'veena', 'sarod', 'santoor', 'tanpura', 'ukulele', 'harp', 'flute', 'bansuri', 'clarinet', 'saxophone', 'sax', 'trumpet', 'trombone', 'brass', 'horn', 'shehnai', 'synth', 'synthesizer', 'pad', 'arpeggio', 'bell', 'marimba', 'kalimba', 'vibraphone', 'glockenspiel', 'music box', 'drum', 'drums', 'kick', 'snare', 'hi-hat', '808', 'percussion', 'tabla', 'dholak', 'mridangam', 'shaker', 'clap', 'choir'];
const TEMPO = [/\b\d{2,3}\s?bpm\b/, 'slow', 'slowly', 'mid-tempo', 'midtempo', 'fast', 'uptempo', 'upbeat', 'half-time', 'double-time', 'adagio', 'andante', 'allegro', 'largo', 'laid-back'];
const KEY = [/\b[a-g](?:\s?(?:sharp|flat)|#|b)?\s(?:major|minor)\b/, 'minor key', 'major key', 'dorian', 'mixolydian', 'phrygian', 'lydian', 'pentatonic', /\braga?\s\w+/];
const STRUCTURE = ['intro', 'verse', 'chorus', 'bridge', 'drop', 'outro', 'build', 'builds', 'building', 'breakdown', 'crescendo', 'climax', 'fades', 'starts', 'begins', 'then', 'ends', 'steady', 'constant', 'swells', 'loop', 'loopable', 'gradually'];
const PRODUCTION = ['reverb', 'dry', 'vinyl', 'crackle', 'tape', 'saturation', 'distorted', 'distortion', 'clean', 'polished', 'raw', 'wide', 'stereo', 'mono', 'close-mic', 'close-miked', 'compressed', 'punchy', 'airy', 'analog', 'analogue', 'sidechain', 'delay', 'live recording', 'studio', 'intimate', 'spacious', 'lush', 'sparse', 'minimal'];
const LENGTH = [/\b\d+(?:\.\d+)?[\s-]?(?:s|sec|secs|second|seconds|min|mins|minute|minutes)\b/, 'short', 'long', 'quick', 'brief', 'sudden', 'slow', 'fast', 'one-shot', 'single', 'once', 'repeated', 'repeating', 'twice', 'three', 'attack', 'decay', 'tail', 'fades', 'fading', 'abrupt', 'abruptly'];

export const KINDS = [
  {
    id: 'sfx',
    name: 'Sound effects',
    blurb: 'One event you could name: a door, a whoosh, a coin.',
    formula: 'source + action + material + space + length',
    seconds: { min: 1, max: 10, start: 3 },
    starter: 'door sound',
    example: 'Heavy wooden door slams shut once, close up, in a stone hallway, long echo fading over 3 seconds',
    parts: [
      { id: 'source', name: 'Source', weight: 25, ask: 'What object makes the sound?', words: ['door', 'footstep', 'footsteps', 'glass', 'engine', 'car', 'sword', 'gun', 'laser', 'bell', 'coin', 'button', 'click', 'thunder', 'explosion', 'whoosh', 'impact', 'water', 'fire', 'paper', 'keyboard', 'phone', 'alarm', 'dog', 'cat', 'bird', 'robot', 'spaceship', 'punch', 'drum', 'arrow', 'rock', 'rocks', 'chain', 'zipper', 'clock', 'riser', 'chime', 'notification', 'horn', 'siren', 'rain', 'wind', 'boom', 'beep', 'monster', 'crowd', 'droplet', 'drop', 'switch', 'plate', 'bottle', 'train', 'drill', 'hammer', 'bow'], chips: ['door', 'glass bottle', 'coin', 'laser', 'footsteps'] },
      { id: 'action', name: 'Action', weight: 25, ask: 'What happens to it?', words: ['slam', 'slams', 'slamming', 'shatter', 'shatters', 'shattering', 'creak', 'creaks', 'creaking', 'walks', 'walking', 'running', 'drops', 'dropping', 'falls', 'falling', 'fires', 'firing', 'passes', 'passing', 'opens', 'opening', 'closes', 'closing', 'spins', 'spinning', 'hits', 'hitting', 'strikes', 'striking', 'rumbles', 'rumbling', 'ringing', 'rings', 'crackling', 'dripping', 'drips', 'rising', 'sweeps', 'sweeping', 'explodes', 'exploding', 'breaks', 'breaking', 'scrapes', 'scraping', 'clicks', 'clicking', 'swinging', 'landing', 'lands', 'starting', 'revving', 'bounces', 'bouncing', 'ticking', 'knocking', 'knocks', 'splash', 'splashing', 'tears', 'tearing', 'charging'], chips: ['slams shut', 'shatters', 'drops and spins', 'sweeps past'] },
      { id: 'material', name: 'Material', weight: 15, ask: 'What is it made of, or what does it hit?', words: ['wood', 'wooden', 'metal', 'metallic', 'steel', 'iron', 'glass', 'stone', 'concrete', 'gravel', 'marble', 'plastic', 'ceramic', 'leather', 'snow', 'sand', 'grass', 'mud', 'cloth', 'fabric', 'paper', 'rubber', 'tile', 'carpet', 'brass', 'water', 'digital', 'analog', 'synthetic', 'retro', '8-bit', 'leaves', 'electric'], chips: ['heavy wooden', 'on gravel', 'thin metal', 'on marble'] },
      { id: 'space', name: 'Space', weight: 20, ask: 'Where is it, and how near is the microphone?', words: [...SPACE, 'close', 'close-up', 'distant', 'far', 'nearby', 'far away', 'muffled'], chips: ['close up', 'in a stone hallway', 'dry, no reverb', 'distant'] },
      { id: 'shape', name: 'Length and shape', weight: 15, ask: 'How long, and how does it start and end?', words: LENGTH, chips: ['single hit', '2 seconds', 'sharp attack, long tail', 'ends abruptly'] },
    ],
  },
  {
    id: 'ambience',
    name: 'Background sound',
    blurb: 'A place you can leave running: rain, a café, a forest.',
    formula: 'place + layers + distance + mood + loop',
    seconds: { min: 8, max: 30, start: 14 },
    starter: 'rain sounds',
    example: 'Steady rain on a tin roof at night, distant thunder every so often, soft wind underneath, calm, seamless loop, no music',
    parts: [
      { id: 'place', name: 'Place', weight: 25, ask: 'Where are we, and when?', words: ['roof', 'forest', 'jungle', 'beach', 'ocean', 'sea', 'shore', 'river', 'stream', 'lake', 'city', 'street', 'market', 'cafe', 'café', 'coffee shop', 'restaurant', 'office', 'library', 'train', 'station', 'airport', 'spaceship', 'cave', 'desert', 'mountain', 'village', 'temple', 'campfire', 'cabin', 'garden', 'field', 'night', 'dawn', 'morning', 'evening', 'monsoon', 'factory', 'underwater', 'room', 'window', 'tent'], chips: ['forest at dawn', 'on a tin roof at night', 'small café', 'spaceship interior'] },
      { id: 'layers', name: 'Layers', weight: 30, min: 2, ask: 'Name at least two sounds that sit on top of each other.', words: ['rain', 'thunder', 'wind', 'waves', 'birds', 'birdsong', 'crickets', 'insects', 'frogs', 'leaves', 'water', 'fire', 'crackling', 'chatter', 'voices', 'crowd', 'footsteps', 'traffic', 'cars', 'horns', 'hum', 'drone', 'machinery', 'cups', 'dishes', 'bells', 'dripping', 'engine', 'rumble', 'hiss', 'owl', 'dogs', 'keyboard', 'pages', 'fan'], chips: ['steady rain', 'distant thunder', 'soft wind', 'birdsong', 'low hum'] },
      { id: 'distance', name: 'Distance', weight: 15, ask: 'What is near and what is far away?', words: ['distant', 'distance', 'far', 'far-off', 'close', 'nearby', 'background', 'foreground', 'faint', 'muffled', 'soft', 'underneath', 'all around', 'wide', 'overhead', 'through', 'inside', 'outside'], chips: ['in the distance', 'close by', 'heard through a window'] },
      { id: 'mood', name: 'Mood', weight: 15, ask: 'How should the listener feel?', words: MOODS, chips: ['calm', 'eerie', 'cosy', 'lonely'] },
      { id: 'loop', name: 'Loop and limits', weight: 15, ask: 'Should it loop, and what must stay out?', words: ['loop', 'loops', 'loopable', 'looping', 'seamless', 'continuous', 'constant', 'steady', 'no music', 'no voices', 'no melody', 'without music', 'no speech'], chips: ['seamless loop', 'no music', 'no voices'] },
    ],
  },
  {
    id: 'instrument',
    name: 'Instruments',
    blurb: 'One player, one phrase: a sitar run, a bass line.',
    formula: 'instrument + technique + tempo and key + tone + solo',
    seconds: { min: 4, max: 20, start: 8 },
    starter: 'guitar',
    example: 'Solo sitar playing slow plucked phrases with long bends, 70 BPM, D minor, warm tone, close-miked in a small room, no other instruments',
    parts: [
      { id: 'instrument', name: 'Instrument', weight: 25, ask: 'Which instrument, exactly?', words: INSTRUMENTS, chips: ['nylon-string guitar', 'sitar', 'upright piano', 'bansuri flute'] },
      { id: 'technique', name: 'Technique', weight: 25, ask: 'How is it played?', words: ['plucked', 'plucking', 'strummed', 'strumming', 'picked', 'fingerpicked', 'fingerstyle', 'bowed', 'legato', 'staccato', 'pizzicato', 'tremolo', 'vibrato', 'bends', 'bend', 'slides', 'glide', 'arpeggio', 'arpeggiated', 'arpeggios', 'chords', 'palm-muted', 'muted', 'slap', 'sustained', 'melody', 'riff', 'phrases', 'phrase', 'runs', 'scales', 'rolls', 'brushed', 'groove', 'improvised', 'solo line', 'hammer-ons', 'trills'], chips: ['fingerpicked arpeggios', 'long sustained notes', 'staccato phrases', 'slow bends'] },
      { id: 'tempo', name: 'Tempo', weight: 15, ask: 'How fast? A number beats a word.', words: TEMPO, chips: ['70 BPM', '100 BPM', '128 BPM'] },
      { id: 'key', name: 'Key', weight: 10, ask: 'Which key or scale?', words: KEY, chips: ['in D minor', 'in G major', 'in raga Yaman'] },
      { id: 'tone', name: 'Tone and room', weight: 15, ask: 'What is the sound like, and where was it recorded?', words: [...PRODUCTION, ...SPACE, 'warm', 'bright', 'dark', 'mellow', 'breathy', 'woody', 'gritty', 'soft', 'nylon', 'upright', 'grand'], chips: ['warm tone', 'bright and clean', 'close-miked, dry', 'in a large hall'] },
      { id: 'solo', name: 'Solo', weight: 10, ask: 'Say that nothing else should play.', words: ['solo', 'isolated', 'only', 'alone', 'unaccompanied', 'no drums', 'no other instruments', 'stem', 'no backing', 'no accompaniment'], chips: ['solo, no other instruments'] },
    ],
  },
  {
    id: 'bgm',
    name: 'Background music',
    blurb: 'Music that supports a voice, a video or a game.',
    formula: 'purpose + genre + mood + instruments + tempo + no vocals',
    seconds: { min: 10, max: 60, start: 20 },
    starter: 'nice background music',
    example: 'Lo-fi hip hop bed for a study video, calm and nostalgic, soft electric piano, muted bass and dusty drums, 78 BPM, steady energy, instrumental, loopable',
    parts: [
      { id: 'purpose', name: 'Purpose', weight: 20, ask: 'What will it sit behind?', words: ['video', 'vlog', 'podcast', 'voiceover', 'voice-over', 'narration', 'game', 'level', 'menu', 'study', 'studying', 'meditation', 'yoga', 'workout', 'trailer', 'intro', 'advert', 'ad', 'commercial', 'presentation', 'documentary', 'tutorial', 'reel', 'short', 'travel', 'cooking', 'scene', 'film', 'app', 'stream', 'sleep', 'bed'], chips: ['for a travel vlog', 'under a podcast voice', 'for a puzzle game menu'] },
      { id: 'genre', name: 'Genre', weight: 15, ask: 'Which style?', words: GENRES, chips: ['lo-fi hip hop', 'acoustic folk', 'cinematic', 'synthwave'] },
      { id: 'mood', name: 'Mood', weight: 15, ask: 'One or two feelings.', words: MOODS, chips: ['calm', 'hopeful', 'playful', 'tense'] },
      { id: 'instruments', name: 'Instruments', weight: 20, min: 2, ask: 'Name two or three.', words: INSTRUMENTS, chips: ['soft electric piano', 'acoustic guitar', 'muted bass', 'light percussion'] },
      { id: 'tempo', name: 'Tempo', weight: 10, ask: 'How fast? A number beats a word.', words: TEMPO, chips: ['80 BPM', '100 BPM', '120 BPM'] },
      { id: 'energy', name: 'Energy over time', weight: 10, ask: 'Does it stay level or build?', words: STRUCTURE, chips: ['steady energy', 'builds gradually', 'loopable'] },
      { id: 'novocals', name: 'No vocals', weight: 10, ask: 'Keep singing out of the way of speech.', words: ['instrumental', 'no vocals', 'no singing', 'without vocals', 'no voice', 'no lyrics'], chips: ['instrumental, no vocals'] },
    ],
  },
  {
    id: 'music',
    name: 'Full tracks',
    blurb: 'Music that stands on its own, with a beginning and an end.',
    formula: 'genre + mood + instruments + tempo and key + structure + production',
    seconds: { min: 15, max: 90, start: 30 },
    starter: 'epic song',
    example: 'Cinematic orchestral track, tense then triumphant, low strings and big drums with brass melody, 95 BPM, D minor, quiet intro, builds to a loud climax, short outro, wide hall reverb, instrumental',
    parts: [
      { id: 'genre', name: 'Genre', weight: 15, ask: 'Which style? Two can be blended.', words: GENRES, chips: ['cinematic orchestral', 'deep house', 'indie rock', 'Bollywood pop'] },
      { id: 'mood', name: 'Mood', weight: 15, ask: 'One or two feelings.', words: MOODS, chips: ['triumphant', 'melancholic', 'energetic', 'dreamy'] },
      { id: 'instruments', name: 'Instruments', weight: 20, min: 2, ask: 'Name two or three, and what each one does.', words: INSTRUMENTS, chips: ['piano melody', 'low strings', 'punchy drums', 'synth bass'] },
      { id: 'tempo', name: 'Tempo', weight: 10, ask: 'How fast? A number beats a word.', words: TEMPO, chips: ['90 BPM', '110 BPM', '126 BPM'] },
      { id: 'key', name: 'Key', weight: 5, ask: 'Which key or scale?', words: KEY, chips: ['in A minor', 'in C major'] },
      { id: 'structure', name: 'Structure', weight: 20, min: 2, ask: 'What happens first, next and last?', words: STRUCTURE, chips: ['quiet intro', 'builds to a drop', 'soft outro'] },
      { id: 'production', name: 'Production', weight: 5, ask: 'How should the recording sound?', words: [...PRODUCTION, 'hall'], chips: ['wide and spacious', 'warm tape saturation', 'punchy and clean'] },
      { id: 'novocals', name: 'No vocals', weight: 10, ask: 'Many tools add a singer unless you rule it out.', words: ['instrumental', 'no vocals', 'no singing', 'without vocals', 'no voice', 'no lyrics'], chips: ['instrumental, no vocals'] },
    ],
  },
  {
    id: 'song',
    name: 'Songs with lyrics',
    blurb: 'Words, a voice and a hook people remember.',
    formula: 'genre + mood + voice + instruments + tempo + tagged lyrics',
    seconds: { min: 15, max: 90, start: 30 },
    starter: 'love song',
    example: 'Acoustic pop ballad, tender and hopeful, breathy female voice close to the mic, fingerpicked guitar and soft piano, 76 BPM, G major, quiet verse, fuller chorus',
    lyrics: true,
    parts: [
      { id: 'genre', name: 'Genre', weight: 15, ask: 'Which style?', words: GENRES, chips: ['acoustic pop', 'indie folk', 'filmi ballad', 'R&B'] },
      { id: 'mood', name: 'Mood', weight: 10, ask: 'One or two feelings.', words: MOODS, chips: ['tender', 'nostalgic', 'joyful'] },
      { id: 'voice', name: 'Voice', weight: 20, ask: 'Who is singing, and how?', words: ['female', 'male', 'voice', 'vocal', 'vocals', 'singer', 'duet', 'breathy', 'raspy', 'husky', 'falsetto', 'soprano', 'alto', 'tenor', 'baritone', 'whispered', 'belted', 'soulful', 'harmonies', 'rapped', 'spoken', 'choir', 'hindi', 'english', 'tamil', 'telugu', 'kannada'], chips: ['breathy female voice', 'warm male baritone', 'stacked harmonies in the chorus', 'sung in Hindi'] },
      { id: 'instruments', name: 'Instruments', weight: 15, min: 2, ask: 'Name two or three.', words: INSTRUMENTS, chips: ['fingerpicked guitar', 'soft piano', 'light drums'] },
      { id: 'tempo', name: 'Tempo', weight: 10, ask: 'How fast? A number beats a word.', words: TEMPO, chips: ['76 BPM', '100 BPM'] },
      { id: 'structure', name: 'Arrangement', weight: 10, ask: 'How do the verse and chorus differ?', words: STRUCTURE, chips: ['quiet verse, fuller chorus', 'chorus builds'] },
      { id: 'lyrics', name: 'Lyrics', weight: 20, ask: 'Write lyrics with [Verse] and [Chorus] tags.', words: [], chips: [] },
    ],
  },
];

export const kindById = (id) => KINDS.find((k) => k.id === id) ?? KINDS[0];
