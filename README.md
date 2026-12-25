# MARK 07

A standalone React PWA. No Salesforce, credentials, backend or login required.

## Try on your computer

Use Node 24. Open PowerShell in the folder containing package.json and run

    npm.cmd ci
    npm.cmd run dev

Open the local URL printed by Vite. For the offline worker, stop the dev server with Ctrl+C and run

    npm.cmd run build
    npm.cmd run preview

Open the localhost preview URL, wait for the first page to load online, then test an offline reload. Use localhost on the computer. A local network HTTP address on a phone is unsuitable for PWA testing.

## Install on Android

Create a new empty GitHub repository named mark-07. If that name is already used, choose mark-07-demo instead. The app uses relative URLs. Keep all existing projects separate. Under Settings → Pages choose GitHub Actions as the source. For a public repository, the code and site will be public. Your typed thoughts are never part of the source.

From this new project folder, replace YOURUSER and the repository name if needed.

    git init -b main
    git add .
    git status
    git commit -m "Start MARK 07 daily reflection PWA"
    git remote add origin https://github.com/YOURUSER/mark-07.git
    git push -u origin main

Wait for Actions → Publish MARK 07 to finish. Open the deployment URL in Android Chrome. Tap ⋮ → Add to Home screen → Install. Launch from the icon and verify the address bar is gone. After loading once online, test airplane mode. Reopen the app after closing all tabs to receive a new build.

## Personalize

Edit src/affirmations.js for the ten sample lines. A fresh load selects a random line and avoids repeating the previous line when storage is available. Resuming an already open window keeps the current line. Another affirmation changes it on demand.

The date follows your device. Save thought stores one note per date in this browser's local storage. It is unencrypted. Today's note can be edited or deleted. Previous days stay in browser storage and this demo has no history screen. Clearing site data removes notes. Avoid sensitive information on shared devices and shared GitHub Pages origins.
