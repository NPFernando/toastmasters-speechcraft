# Moving a meeting safely

Use **Privacy & backups** from the home menu or during a meeting. Before switching devices, let everyone reconnect and check for outstanding edits. A backup only includes changes that have reached this device.

* **Save with a password** saves the shared meeting. **Save plain JSON** leaves shared information readable by anyone with the file. Keep ballots and participant names private.
* **Create protected transfer** also includes saved copies, progress and feedback history for this workspace. Repeat for each workspace. Use a unique password of at least 12 characters. The app cannot recover it.
* Connection credentials, local permissions, drafts, device preferences and unlocked keys stay behind. Keep the original coordinator and feedback PINs.
* On Android, wait for confirmation that the app read the written bytes back. In a browser choose **Verify a file** in the download dialog and select the downloaded file. A checksum detects accidental changes. Only trust files from a known source.
* On the destination choose **Preview and restore**. Check the date, participants, speeches, ballots and timing counts. Older records may lack a checksum. Cancel if anything looks wrong.
* Choose **Save separate copy** and open it under **My meetings**. Check roles, feedback access, saved copies, progress and any running timer before reconnecting. Repeating an identical transfer points to the first imported workspace, including any later edits there. A changed transfer creates another copy.
* Keep the original device and file until the destination is checked. Copies on other devices and exported files must be managed separately. If a file exceeds 16 MB or device storage is full, keep your originals and save a smaller meeting record before freeing space.

## Developer checks

Use disposable sessions and synthetic names. Tests 06, 43 and 58 cover coordinator access, emergency export, download verification, migration, tamper detection, a wrong password, cancellation, interrupted writes and repeat imports. Keep the Android application ID, signing certificate, WebView origin and storage keys stable for in-place updates.
