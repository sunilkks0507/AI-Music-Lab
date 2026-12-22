// The learning path. Edit this file to change levels, lessons, briefs and pass
// marks. Prompts in `a` and `b` are played by the free practice engine.

// A brief is passed when an AI take averages `score` or more within `takes` tries.
export const PASS = { briefs: 3, score: 4, takes: 5, earClips: 10, earAccuracy: 0.7 };

export const SCORES = [
  { id: 'match', name: 'Match', ask: 'Does it contain what the prompt asked for?' },
  { id: 'quality', name: 'Quality', ask: 'Does it sound convincing and pleasant?' },
  { id: 'clean', name: 'Cleanliness', ask: 'Free of clicks, garbled words, mud and abrupt endings?' },
  { id: 'fit', name: 'Fit', ask: 'Would it work where the brief says it will be used?' },
];

export const FAULTS = {
  sfx: ['Wrong sound', 'Wrong material', 'Too much echo', 'Too distant', 'Too long', 'Too many hits', 'Weak impact'],
  ambience: ['Join is audible', 'Too busy', 'Too empty', 'Music crept in', 'Voices crept in', 'Too harsh'],
  instrument: ['Wrong instrument', 'Other instruments playing', 'Wrong playing style', 'Too fast', 'Too slow', 'Sounds fake'],
  bgm: ['Drums too busy', 'Fights with speech', 'Unwanted vocals', 'Wrong mood', 'Too repetitive', 'Changes too much'],
  music: ['Wrong genre', 'No build-up', 'Muddy mix', 'Unwanted vocals', 'Weak melody', 'Abrupt ending'],
  song: ['Words garbled', 'Wrong voice', 'Weak chorus', 'Lines rushed', 'Music too loud', 'Mispronounced words'],
};

export const LEVELS = [
  {
    id: 'listening', n: 1, name: 'Listening', kind: null,
    learn: 'Put names to what you hear: tempo, texture, space and faults.',
    piece: 'Your own word list, collected as you name sounds correctly.',
    lessons: ['words-you-can-hear'], briefs: [],
  },
  {
    id: 'effects', n: 2, name: 'Sound effects', kind: 'sfx',
    learn: 'Describe the source, the action and the recording.',
    piece: 'A pack of 10 sounds you would use.',
    lessons: ['source-action-space', 'two-part-sounds'],
    briefs: [
      { id: 'e1', title: 'Door in an old house', use: 'Opening shot of a horror video', wrong: 'It sounds like a modern door', seconds: 4 },
      { id: 'e2', title: 'Coin reward', use: 'Mobile game, plays when the player scores', wrong: 'It gets annoying after ten plays', seconds: 1 },
      { id: 'e3', title: 'Fast title whoosh', use: 'Text flying across the screen in a reel', wrong: 'It drags on after the text lands', seconds: 1 },
      { id: 'e4', title: 'Steps on gravel', use: 'Someone walks up to a house at night', wrong: 'The steps are too even', seconds: 6 },
    ],
  },
  {
    id: 'ambience', n: 3, name: 'Background sound', kind: 'ambience',
    learn: 'Build a place out of layers, and make it loop.',
    piece: 'A 30-second loop with no audible join.',
    lessons: ['layers', 'say-what-stays-out'],
    briefs: [
      { id: 'a1', title: 'Monsoon on a tin roof', use: 'A sleep video that runs for an hour', wrong: 'Thunder that wakes someone up', seconds: 30 },
      { id: 'a2', title: 'Small morning café', use: 'Behind a two-person conversation', wrong: 'You can make out words', seconds: 30 },
      { id: 'a3', title: 'Forest before sunrise', use: 'Travel vlog about a trek', wrong: 'Birds that sound like a loop', seconds: 30 },
    ],
  },
  {
    id: 'instruments', n: 4, name: 'Instruments', kind: 'instrument',
    learn: 'Control playing style, key and tempo, one player at a time.',
    piece: 'Three parts that play together in one key and tempo.',
    lessons: ['one-player', 'numbers-beat-words'],
    briefs: [
      { id: 'i1', title: 'Calm bansuri phrase', use: 'Opening of a meditation video', wrong: 'Any other instrument joins in', seconds: 15 },
      { id: 'i2', title: 'Fingerpicked guitar loop', use: 'Base layer for a song you will build', wrong: 'The tempo drifts', seconds: 15 },
      { id: 'i3', title: 'Deep bass line', use: 'Fits under the guitar loop, same key and tempo', wrong: 'It clashes with the guitar', seconds: 15 },
      { id: 'i4', title: 'Same phrase, four instruments', use: 'A comparison for your own ears', wrong: 'The phrase changes along with the instrument', seconds: 15 },
    ],
  },
  {
    id: 'background', n: 5, name: 'Background music', kind: 'bgm',
    learn: 'Set a mood, hold the energy and leave room for a voice.',
    piece: 'Music under a voiceover you recorded.',
    lessons: ['leave-room-for-speech'],
    briefs: [
      { id: 'b1', title: 'Hopeful minute', use: 'A 60-second clip, version one of three', wrong: 'It pulls attention from the voice', seconds: 60 },
      { id: 'b2', title: 'Tense minute', use: 'The same clip, version two', wrong: 'It turns into a trailer', seconds: 60 },
      { id: 'b3', title: 'Playful minute', use: 'The same clip, version three', wrong: 'It sounds childish', seconds: 60 },
    ],
  },
  {
    id: 'songs', n: 6, name: 'Songs with lyrics', kind: 'song',
    learn: 'Write singable lyrics, tag the sections and direct the voice.',
    piece: 'One complete song.',
    lessons: ['tag-your-lyrics', 'direct-the-singer'],
    briefs: [
      { id: 's1', title: 'Verse and chorus, soft voice', use: 'First version of your song', wrong: 'Words are hard to make out', seconds: 60 },
      { id: 's2', title: 'Same lyrics, powerful voice', use: 'Second version of the same song', wrong: 'It sounds like the first one', seconds: 60 },
      { id: 's3', title: 'Sung in an Indian language', use: 'Third version, for family or friends', wrong: 'Words are mispronounced', seconds: 60 },
    ],
  },
  {
    id: 'editing', n: 7, name: 'Editing and mixing', kind: 'song', needsDuel: true,
    learn: 'Fix one part without losing the rest, and prove it blind.',
    piece: 'A final version that beats the original in a blind test.',
    lessons: ['change-one-thing'], briefs: [],
  },
];

export const LESSONS = [
  {
    id: 'words-you-can-hear', title: 'Use words you can hear', minutes: 4, kind: 'bgm',
    idea: ['“Epic” and “nice” describe your reaction. “Low strings, 90 BPM, large hall” describes the sound.', 'A tool can only act on the second kind. Whatever you leave open, it picks for you, and it may pick something different every time.'],
    a: { label: 'Reaction words', prompt: 'Nice epic background music' },
    b: { label: 'Words you can hear', prompt: 'Cinematic background music for a travel video, hopeful, low strings and soft piano, 90 BPM, steady energy, instrumental, wide hall reverb' },
    notice: 'Play each one, then press “Again” on both. The first changes completely. The second keeps its shape.',
    quiz: { q: 'Which phrase gives a tool the most to work with?', options: ['A really beautiful, high-quality piano', 'Slow piano, 60 BPM, soft touch, small room', 'The best emotional piano ever'], answer: 1, why: 'It names a speed, a playing style and a room. The other two only say how much you hope to like it.' },
    task: { brief: 'Rewrite “cool chill music” so that a stranger would imagine the same sound as you.', starter: 'Cool chill music', pass: 60 },
  },
  {
    id: 'source-action-space', title: 'Source, action, space', minutes: 5, kind: 'sfx',
    idea: ['A sound effect is an event. Say what makes the sound, what happens to it, and where the microphone is.', 'Material matters as much as the object. A glass door and a wooden door share a name and almost nothing else.'],
    a: { label: 'Just the object', prompt: 'Door' },
    b: { label: 'The whole event', prompt: 'Heavy wooden door slams shut once, close up, stone hallway, long echo' },
    notice: 'Press “Again” on the first one a few times. The material, the echo and the number of hits all keep changing.',
    quiz: { q: '“Glass bottle” is a good start. What does it need most?', options: ['An action, such as “shatters on a tile floor”', 'The word “realistic”', 'A longer list of adjectives'], answer: 0, why: 'A bottle sitting still is silent. The action is what makes the sound.' },
    task: { brief: 'Footsteps for a night scene: someone walks slowly across gravel, close to the camera.', starter: 'Footsteps', pass: 75 },
  },
  {
    id: 'two-part-sounds', title: 'Put events in order', minutes: 4, kind: 'sfx',
    idea: ['For a sound with two parts, write them in the order they happen and join them with “then”.', 'Keep it to two or three events. For anything longer, make separate sounds and line them up in an editor.'],
    a: { label: 'A pile of words', prompt: 'Door, slam, creak, wood' },
    b: { label: 'A sequence', prompt: 'Old wooden door creaks open, then slams shut once, close up, stone hallway, 4 seconds' },
    notice: 'The second one has a shape: a slow start, then a hit.',
    quiz: { q: 'You need a door, footsteps, a gunshot, glass and a car, in one scene. What works best?', options: ['One prompt that lists all five', 'Five short sounds, placed on a timeline', 'One prompt, repeated until it works'], answer: 1, why: 'Separate sounds let you time and replace each one.' },
    task: { brief: 'A coin drops on a marble floor, spins, then stops. Close up, almost no echo.', starter: 'Coin drops', pass: 80 },
  },
  {
    id: 'layers', title: 'Build a place in layers', minutes: 5, kind: 'ambience',
    idea: ['Real places have a bed (steady rain), some detail (drops on tin) and something far off (thunder).', 'Name two or three layers and say how near each one is.'],
    a: { label: 'One layer', prompt: 'Rain, no music, seamless loop' },
    b: { label: 'Three layers', prompt: 'Steady rain on a tin roof at night, distant thunder, soft wind underneath, calm, no music, seamless loop' },
    notice: 'Listen for depth. In the second one you can point to what is close and what is far.',
    quiz: { q: 'Which layer usually makes a loop easy to spot?', options: ['Steady rain', 'One loud, memorable bird call', 'Soft wind'], answer: 1, why: 'The ear remembers a single event and notices when it comes round again.' },
    task: { brief: 'A small café on a quiet morning, for under a conversation. People can be heard but not understood.', starter: 'Café sounds', pass: 75 },
  },
  {
    id: 'say-what-stays-out', title: 'Say what stays out', minutes: 3, kind: 'ambience',
    idea: ['Tools add things that often go together, such as soft music under rain. If you don’t want it, say so.', 'Some tools have a separate box for this. In the lab it is called “Leave out”.'],
    a: { label: 'Nothing ruled out', prompt: 'Ocean waves and soft wind at night, calm' },
    b: { label: 'Limits set', prompt: 'Ocean waves and soft wind at night, calm, no music, no voices, seamless loop' },
    notice: 'Press “Again” on the first one until music creeps in.',
    quiz: { q: 'Where should “no drums” go when a tool has a “Leave out” box?', options: ['In the box, as “drums”', 'In the box, as “no drums”', 'Nowhere, the tool will know'], answer: 0, why: 'The box already means “no”. Writing “no drums” in it can confuse the tool.' },
    task: { brief: 'A campfire in a forest at night for a sleep app. It must loop, and nothing may startle the listener.', starter: 'Campfire', pass: 80 },
  },
  {
    id: 'one-player', title: 'Keep it to one player', minutes: 4, kind: 'instrument',
    idea: ['Ask for a guitar and many tools hand you a band. “Solo” and “no other instruments” keep the rest out.', 'Then say how it is played. Fingerpicked, strummed and palm-muted guitar are three different sounds.'],
    a: { label: 'An instrument', prompt: 'Sitar, 80 BPM, D minor' },
    b: { label: 'A player', prompt: 'Solo sitar, slow plucked phrases with long bends, 80 BPM, D minor, close-miked, dry, no other instruments' },
    notice: 'Drums and bass join in on the first one.',
    quiz: { q: 'You want a bass part to drop into your own track. Which words matter most?', options: ['“Deep” and “powerful”', '“Solo”, plus the key and tempo of your track', '“Professional studio quality”'], answer: 1, why: 'A part only fits if it is alone, in key and in time.' },
    task: { brief: 'A bansuri flute, alone, slow and breathy, recorded in a room with natural echo.', starter: 'Flute music', pass: 80 },
  },
  {
    id: 'numbers-beat-words', title: 'Numbers beat words', minutes: 3, kind: 'instrument',
    idea: ['“Slow” covers everything from 50 to 80 BPM. If two parts must line up, give both the same number.', 'The same goes for the key. “Sad” might mean any minor key, while “D minor” means one.'],
    a: { label: 'Words', prompt: 'Solo piano arpeggios, slow and sad, small room' },
    b: { label: 'Numbers', prompt: 'Solo piano arpeggios, 66 BPM, D minor, small room' },
    notice: 'Press “Again” on both. Only the second one stays in the same key and at the same speed.',
    quiz: { q: 'A guitar loop is at 92 BPM in G major. What do you write for the bass?', options: ['“Medium speed, happy”', '“92 BPM, G major”', '“Matches my guitar loop”'], answer: 1, why: 'The tool can’t hear your loop, so give it the numbers.' },
    task: { brief: 'Fingerpicked acoustic guitar for a loop. Pick a tempo and key you will reuse later.', starter: 'Slow acoustic guitar', pass: 85 },
  },
  {
    id: 'leave-room-for-speech', title: 'Leave room for a voice', minutes: 5, kind: 'bgm',
    idea: ['Speech and singing fight each other, so background music is nearly always instrumental.', 'Name the job (“under a podcast voice”), choose soft instruments and ask for steady energy. Busy melodies and big drops steal attention.'],
    a: { label: 'A song', prompt: 'Upbeat acoustic folk with guitar and drums, builds to a chorus' },
    b: { label: 'A bed', prompt: 'Acoustic folk bed under a podcast voice, warm, soft guitar and light percussion, 92 BPM, steady energy, instrumental, no vocals' },
    notice: 'Read this sentence aloud while each one plays. Which one lets you think?',
    quiz: { q: 'Your music fights with the speaker. What do you change first?', options: ['Add “instrumental” and “steady energy”', 'Ask for higher quality', 'Make it longer'], answer: 0, why: 'Vocals and sudden changes are the two most common causes.' },
    task: { brief: 'Music for under a calm cooking tutorial. The speaker talks the whole time.', starter: 'Happy cooking music', pass: 80 },
  },
  {
    id: 'tag-your-lyrics', title: 'Tag your lyrics', minutes: 6, kind: 'song', lyrics: true,
    idea: ['Tags such as [Verse] and [Chorus] tell the singer where the energy changes. Put each on its own line.', 'Keep lines in a section close in length. A line with twice the syllables gets rushed or cut.'],
    a: { label: 'Uneven lines', prompt: 'Acoustic pop ballad, tender, female voice, guitar and soft piano, 76 BPM, G major', lyrics: '[Verse]\nRain\nI have been waiting at the station for you since the early morning light\nStay\nBecause there is nobody else who knows the way I feel tonight' },
    b: { label: 'Even lines', prompt: 'Acoustic pop ballad, tender, female voice, guitar and soft piano, 76 BPM, G major', lyrics: '[Verse]\nMorning rain on the station wall\nI wait for you, I wait for all\n[Chorus]\nStay with me, stay tonight\nHold on to the morning light' },
    notice: 'The practice voice sings vowels, not words. Listen to the rhythm: the long lines on the left are rushed.',
    quiz: { q: 'A chorus should usually be…', options: ['Longer than the verse', 'Short, simple and repeated', 'Full of new details'], answer: 1, why: 'The chorus is the part people sing back. Save the details for the verse.' },
    task: { brief: 'Write one verse and one chorus about coming home. Four lines or more, with tags.', starter: 'Acoustic pop ballad', lyricsStarter: '[Verse]\n\n[Chorus]\n', pass: 75 },
  },
  {
    id: 'direct-the-singer', title: 'Direct the singer', minutes: 4, kind: 'song', lyrics: true,
    idea: ['“Female voice” is a start. Add a tone (breathy, husky), a delivery (whispered, belted) and a language.', 'Artist names are often blocked. Describe the voice you have in mind instead.'],
    a: { label: 'A voice', prompt: 'Folk song, vocals, guitar, 84 BPM, A minor', lyrics: '[Verse]\nThe river knows my name\nIt calls me home again\n[Chorus]\nCarry me, carry me\nDown to the open sea' },
    b: { label: 'A singer', prompt: 'Folk song, breathy female voice, stacked harmonies in the chorus, guitar and soft strings, 84 BPM, A minor', lyrics: '[Verse]\nThe river knows my name\nIt calls me home again\n[Chorus]\nCarry me, carry me\nDown to the open sea' },
    notice: 'The second has more air in the voice, and a second singer joins in.',
    quiz: { q: 'You love a famous singer’s sound. What do you write?', options: ['Their name', '“Husky low male voice, half-spoken, close to the mic”', '“Like the radio”'], answer: 1, why: 'It describes the sound itself, and it won’t be blocked.' },
    task: { brief: 'The same song for a powerful low male voice, with a louder chorus. Reuse or write lyrics.', starter: 'Folk song with a male voice', lyricsStarter: '[Verse]\nThe river knows my name\nIt calls me home again\n[Chorus]\nCarry me, carry me\nDown to the open sea', pass: 85 },
  },
  {
    id: 'change-one-thing', title: 'Change one thing at a time', minutes: 5, kind: 'music',
    idea: ['Name the biggest fault in a few words. Change one part of the prompt that targets it, and leave the rest alone.', 'Make three takes before you judge, because results differ even when the prompt doesn’t. Then compare old and new without knowing which is which.'],
    a: { label: 'Before', prompt: 'Synthwave, dreamy, synth and bass, 100 BPM, A minor, steady energy, instrumental' },
    b: { label: 'One change', prompt: 'Synthwave, dreamy, synth and bass, 100 BPM, A minor, builds gradually, instrumental' },
    notice: 'The fault was “no build-up”, so only the structure changed. Both use the same random seed, so everything else holds still.',
    sameSeed: true,
    quiz: { q: 'Your new take is better, but you changed the genre, the tempo and the mood. What did you learn?', options: ['All three changes helped', 'You can’t tell which one helped', 'The genre was the problem'], answer: 1, why: 'With one change per take, every result teaches you something.' },
    task: { brief: 'Fix the ending: this track stops dead. Change only what you need to.', starter: 'Cinematic orchestral, triumphant, brass melody and big drums, 95 BPM, D minor, starts quietly, wide hall, instrumental', pass: 95 },
  },
];

export const lessonById = (id) => LESSONS.find((l) => l.id === id);
export const levelOfLesson = (id) => LEVELS.find((l) => l.lessons.includes(id));
