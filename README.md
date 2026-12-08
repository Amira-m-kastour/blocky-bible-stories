# Blocky Bible Stories

<img src="assets/tribute.png" alt="Portrait of Mamdouh Kastour" width="120" align="left" style="margin-right:16px">

*In tribute to my father,*
**Mamdouh Kastour** (1950–2020)

Photo: Kastour family. All rights reserved; the portrait is not covered by this project's licence (see `NOTICE.md`).
<br clear="left">

---

165 Bible stories, from Creation to the new Jerusalem, told as animated blocky films with narration and captions in English and Arabic. Everything plays in the browser; nothing has to be installed.

**Open the website:** https://amira-m-kastour.github.io/blocky-bible-stories/

## What is inside

| Section | Stories |
| --- | --- |
| Creation to Babel (Genesis 1–11) | 5 |
| The Patriarchs (Genesis 12–50) | 20 |
| Exodus and the Wilderness | 13 |
| Joshua, Judges and Ruth | 8 |
| Kings and Kingdom | 28 |
| Prophets, Exile and Return | 15 |
| Deuterocanonical Stories | 5 |
| The Birth of Jesus | 9 |
| Ministry and Miracles | 23 |
| The Parables | 16 |
| Passion and Resurrection | 12 |
| Acts and Revelation | 11 |
| **Total** | **165** |

David and Goliath also has a fully rendered short film (`assets/david-and-goliath.mp4`).

## Arabic version · النسخة العربية

Every story is also available in Arabic. Use the **العربية** button in the header, or open the site with `?lang=ar`:
https://amira-m-kastour.github.io/blocky-bible-stories/?lang=ar

- All 165 stories, their references and 610 narration lines are translated, using the Arabic names familiar from the Van Dyck and Coptic tradition. The page switches to right-to-left, and headings use the Amiri typeface (bundled, OFL licence).
- Arabic narration is pre-recorded for every scene (`assets/audio/ar/`), so it plays on any device. If a clip cannot load, the device's own Arabic voice reads the scene instead; captions are always available.
- The scripts in `js/i18n/ar/` are fully vowelled for the narrator; vowel marks are removed for the on-screen captions and for search.
- David and Goliath has an Arabic film (`assets/david-and-goliath-ar.mp4`).

القصص كلها متاحة بالعربية بالتعليق الصوتي والترجمة المكتوبة. اضغط زر «العربية» أعلى الصفحة.

## Films

Every story is also rendered as a finished film (`assets/films/`): one video per story and language (`<id>.en.mp4`, `<id>.ar.mp4`, 960×540, 24 fps) with the soundtrack built in (recorded narration and a music bed), captions in both languages, and a bilingual title card and closing card with the dedication. When a story has a film, the player shows it and switches to the other language's file (keeping its place) when the language changes; the sound is inside the video because many TV and phone browsers won't play a separate audio track next to a video; stories without one play live. `tools/film_render.py` renders the films, and `tools/merge_films.py` updates `assets/films/index.json`.

English narration is recorded too (`assets/audio/en/`, Piper "Alan" voice), so English and Arabic sound the same on every device; the browser's own voice is only a fallback.

## Android TV app

`android/` holds a small Android TV app that opens the site full screen in TV mode (`?tv=1`): the remote's arrows move a
highlight, OK selects or plays/pauses, Back closes a story, and the media buttons work. GitHub builds it automatically
(`.github/workflows/android-tv.yml`) and publishes it as https://amira-m-kastour.github.io/blocky-bible-stories/tv.apk
for installing on your own TV (it is not on the Play Store). See `android/README.md`.

## How it works

- `js/engine.js` builds each scene from blocks with [three.js](https://threejs.org): 30 settings (fields, rivers, Egypt, Babylon, the temple, a stable, the sea and more), original blocky characters and animals, props such as the ark, boats and the walls of Jericho, and effects such as rain, fire, the parting sea and light from heaven.
- `js/stories/*.js` holds the stories. Each story is a list of scenes, and each scene is one line that names the setting, the cast and what they do, the props, the effects and the camera, followed by the narration:

  ```js
  ['shore | Moses:prophet:raise | | part, wind | wide',
   'Moses stretched out his hand over the sea, and the Lord drove the waters back with a strong wind.'],
  ```

- `js/app.js` runs the library and the player. It plays each story's film in the chosen language, and shows a large Play button if the browser blocks playback with sound; if a film cannot be found it falls back to the live 3D scene with recorded narration (and the browser's own voice as a last resort).

## Depiction choices

The series is made for families. God is shown as light, cloud, fire or a voice, never as a figure. Violence happens offscreen or at a distance, with no blood. The crucifixion is shown as three empty crosses on a darkened hill. A few passages whose central event cannot be softened for children are not included.

## Run it locally

Any static web server works, for example:

```sh
python3 -m http.server 8000
```

then open http://localhost:8000. Opening `index.html` directly from disk will not work, because browsers block JavaScript modules on `file://` pages.

## Adding or editing a story

Edit a file in `js/stories/`. The names you can use for settings, roles, props, effects, actions and camera moves are listed at the top of each section in `js/engine.js` (`SETS`, `ROLE`, `GROUP`, `ANIMAL`, `P`, `FX_NAMES`, `ACTIONS`). `tools/shoot.py check` runs every scene in a headless browser and reports anything unknown.

## Credits

- 3D rendering: [three.js](https://threejs.org) (MIT).
- English narration was recorded with the Piper "Alan" voice (en_GB, medium); the original David and Goliath film used the Kokoro voice model.
- Arabic narration was recorded offline with the Piper "Kareem" Arabic voice (ar_JO, medium), run with [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx). `tools/ar_audio.py` re-creates the recordings from the scripts.
- Arabic headings: Amiri typeface by Khaled Hosny, SIL Open Font License (`assets/fonts/Amiri-OFL.txt`).

## Licence

The code and story text are released under the MIT licence (`LICENSE`). three.js is MIT-licensed by its authors. The portrait of Mamdouh Kastour is excluded (`NOTICE.md`).
