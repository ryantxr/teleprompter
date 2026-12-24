# Teleprompter

A teleprompter that runs in a desktop or tablet browser. Put a phone camera beside the screen and read a short script while the text scrolls.

The app stays on your computer. It has no backend, accounts, or analytics, and scripts never leave the browser.

## Run it

You need [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
npm run dev
```

Then open the address Vite prints, usually `http://127.0.0.1:5173`.

To make a static build:

```bash
npm run build
npm run preview
```

## Use it

1. Pick a script from the list.
2. Choose how many seconds to wait before scrolling starts: 3, 5, or 10.
3. Press **Start**, or click the script. A countdown runs, then the text scrolls.
4. Click the script, or press Space or Enter, to pause and resume.
5. Use **Slower** and **Faster**, or the up and down arrow keys, to change speed. Speed is 80 to 220 words a minute.
6. Use **Start over** to go back to the beginning.

The page also has four text sizes, a marker at the reading line, a mirror option for teleprompter glass, and full screen where the browser supports it. Light and dark appearance follow the system setting.

Open **Change the wording** to edit the selected script on the page. Those edits stay in this browser.

## Load your own scripts

The repo includes two sample scripts only. To use your own:

1. Save a JSON file on your computer. `my-scripts.json` is a convenient name; Git is set to ignore that filename so a personal file is not committed by accident.
2. In the app, choose **Load scripts** and pick that file.
3. The loaded list replaces the samples. The scripts, and any wording edits, are kept in this browser's local storage, so they are still there the next time you open the page.
4. Choose **Use sample scripts** to go back to the two samples.

If the file is not valid, the app leaves the current list alone and shows what is wrong.

### File format

The file must be a JSON array. Each item needs a `name` and the `words` to read, both as text:

```json
[
  {
    "name": "Opening",
    "words": "These are the words to read for the first video."
  },
  {
    "name": "Second take",
    "words": "These are the words for the next video."
  }
]
```

Keep personal scripts out of this public repository.
