# Blocky Bible Stories for Android TV

A small Android TV app that opens the website full screen (`?tv=1`), so the TV remote drives it:
arrows move the highlight, OK selects or plays/pauses, Back closes a story (press Back twice to leave the app),
and the remote's media buttons work. Films start with sound without pressing play.

GitHub builds it automatically (`.github/workflows/android-tv.yml`) whenever this folder changes, and saves it as
`tv.apk` at the site root: https://amira-m-kastour.github.io/blocky-bible-stories/tv.apk

`debug.keystore` is a standard Android debug key (password `android`). It keeps the signature the same between builds,
so a new build installs over the old one. It is not used for anything else.
