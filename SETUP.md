# Daily Task Tracker: standalone setup

The folder `task-tracker-site` is the whole app. Two jobs turn it into something
your friends can use. Do Part 1 first; the app works after Part 1 alone, saving on
each device. Part 2 adds sign-in and phone-to-computer sync.

Menu names below are from memory of the two websites and may differ slightly.

## Part 1. Put it on the web (GitHub Pages, about 5 minutes)

1. On github.com, create a new **public** repository, for example `tasks`.
2. Open the repository, choose **Add file > Upload files**, and drag in everything
   **inside** `task-tracker-site` (including the `icons` folder). Commit.
3. Go to **Settings > Pages**. Under "Build and deployment" choose
   **Deploy from a branch**, branch **main**, folder **/ (root)**. Save.
4. After a minute or two the app is live at
   `https://YOUR-USERNAME.github.io/tasks/`.

At this point anyone with the link can use it, and each person's list stays on
the device they use. The app says so in a grey note at the top.

## Part 2. Turn on sign-in and sync (Firebase, about 10 minutes)

1. Go to console.firebase.google.com and sign in with a Google account.
   **Create a project** (any name). Turn Google Analytics **off** when asked.
   Stay on the free "Spark" plan; no payment details are needed.
2. **Authentication**: open Build > Authentication > Get started. On the
   "Sign-in method" tab, enable **Email/Password** (leave "email link" off).
   Then under Authentication > Settings > Authorized domains, add
   `YOUR-USERNAME.github.io`.
3. **Database**: open Build > Firestore Database > Create database. Pick the
   location nearest you and start in **production mode**. Open the **Rules**
   tab, replace what is there with the block below, and **Publish**.

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{uid}/items/{item} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```

   This rule is what keeps each person's list private to them.
4. **Config**: open Project settings (gear icon) > General > Your apps, click
   the web icon `</>`, register an app (no hosting), and copy the `firebaseConfig`
   values it shows.
5. In your GitHub repository open `config.js`, click the pencil to edit, and
   replace `firebase: null` with your values:

   ```js
   window.TT_CONFIG = {
     firebase: {
       apiKey: "…",
       authDomain: "your-project.firebaseapp.com",
       projectId: "your-project",
       appId: "…"
     }
   };
   ```

   Commit. These values identify the project and are meant to be public; the
   rule in step 3 is the lock.
6. Reload the app. It now opens on a sign-in screen. Create your account, add a
   task on the computer, and confirm it appears on your phone.

## Giving it to friends

Send them the link. On iPhone: open it in **Safari**, tap Share, then
**Add to Home Screen**. On Android: open it in Chrome, tap the menu, then
**Add to Home screen** or **Install app**. They create their own account on the
sign-in screen.

Two things to know before you invite people:

- As the Firebase project owner you can open the database and read what is in
  it, including friends' tasks. The Privacy page in the app says this plainly.
- Anyone who has the link can create an account. Share it with people you
  trust, and check Authentication > Users now and then.

## Updating the app later

Upload the changed files to the same repository (Add file > Upload files).
The app picks up new versions the next time it is opened with a connection.
