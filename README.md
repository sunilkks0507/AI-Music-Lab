# AI Music Lab

An interactive lab for learning to make sound effects, background sound, instruments, music and songs with AI.

## Start it

**Windows:** install [Node.js](https://nodejs.org) (the LTS version, 20 or newer), then double-click `start.bat`. The lab opens at http://localhost:4321.

**Mac or Linux:** run `npm start`, then open http://localhost:4321.

There is nothing else to install.

## What is inside

| Screen | What you do there |
|---|---|
| Learn | Follow seven levels, from listening to finished songs. Each lesson has two sounds to compare, a quick check and a prompt to write. |
| Lab | Pick a kind of audio, write a prompt with a live coach, make a take, score it and improve it one change at a time. |
| Takes | Replay, score, download and import audio, or run a blind test between two takes. |
| Progress | See your scores, takes per keeper, cost per keeper, blind test wins and the parts your prompts most often leave out. |
| Tools | Connect AI audio services, with prices and licence notes. |

## Practice engine and AI tools

The lab starts with a **practice engine** that is free and works offline. It is a simple synthesizer, not AI. It acts on the words it knows and picks everything else at random, so you can hear what a vague prompt leaves to chance.

For real AI audio, add your own key on the Tools page. Each take then costs money on that account, and the lab shows the estimate before you press the button.

| Service | Makes | Setting in `.env` |
|---|---|---|
| fal.ai | Instrumentals (Stable Audio 3) and songs (ACE-Step 1.5) | `FAL_KEY` |
| ElevenLabs | Sound effects, loops and music | `ELEVENLABS_API_KEY` |
| Google Gemini API | Songs, and edits to one part of a song (Lyria) | `GEMINI_API_KEY` |

Audio made anywhere else, such as Suno, can be imported on the Takes page.

## Where your things are kept

- **Keys** go in a `.env` file on your computer. Git ignores that file, and the lab never sends a key back to the browser.
- **Takes, scores and progress** stay in your browser. Use Progress > Download backup to keep a copy or move to another computer.

## Change the content

| To change | Edit |
|---|---|
| Levels, lessons, briefs, pass marks | `web/content/path.js` |
| What a strong prompt needs, and the coach's suggestions | `web/content/kinds.js` |
| Tool picks, prices in the text, rights notes | `web/content/tools.js` |
| Audio services and their prices | `server/providers/` (one file each, listed in `index.js`) |

Run `npm test` after a change.

The Archivo font is included under the SIL Open Font License (`web/fonts/ARCHIVO-LICENSE.txt`).
