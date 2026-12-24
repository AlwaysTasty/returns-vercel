# Returns and COI

Vue 3 site for recording returns by terminal and sharing COI images, with Firebase for sign-in, files and notes.

```sh
npm install
npm run demo   # the whole site on made-up data at http://localhost:5174, never touches the live project
npm test       # checks the text, file name and date formats people rely on
npm run dev    # the site on LIVE data, needs the VITE_FIREBASE_* values in .env.local
npm run build
```

In demo mode, type `demo.failUploads = true` in the browser console to see how the site copes with failures. The other switches are in `demo/firebase/state.js`.

`functions/` holds the Telegram bot and the nightly clean-up. They are published separately with `firebase deploy --only functions`.
