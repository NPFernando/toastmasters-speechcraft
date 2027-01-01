# Meeting access in 3.28.0

Use an updated app on every participating device. In the unlocked coordinator’s Setup tab, choose **Manage access**. The settings apply to this meeting only. Existing meetings start with standard controls.

* **Pause new nearby and QR requests** after everyone has joined. The Wi-Fi host checks this setting again before sharing the key. Resume admissions to admit a late arrival. Previously paired clients with the room key can reconnect. For hybrid meetings use the combined pause to hold new online arrivals as well. Previously admitted devices can reconnect. Resume access and ask a waiting guest to retry.
* **Require device approval** to control timing, open and close voting as General Evaluator, or reveal results as Toastmaster. Check both the participant name and device suffix. Select all intended devices for each role. A matching name alone grants no access. Active backups, authorized coordinator intervention and the speaker's own Finish action remain available. Finish a running timer before changing timing restrictions.
* **Use unnamed ballots** before the first vote or before starting a new round. Each app installation or browser workspace uses a random identifier for the round. Vote again on that device to change or withdraw the selection. Reopening the same round preserves its mode. Different devices can cast separate votes. Historical ballots are unchanged.

These are controls for cooperating, up-to-date clients. Participant names, synced records and ballot choices remain available to meeting peers. Ballot timing and small groups can reveal a person's choice. The controls do not provide secret elections, protect against modified software or revoke existing room keys. Keep invitations private. Use Change invitation after all edits sync and timing stops. Reinvite trusted participants privately. Guests still in the old room may continue to exchange their own copies.

For regression coverage run test 59 with the local test runner. It exercises admission denial and reopening, Timer and General Evaluator grants, and withdrawing an unnamed vote on an isolated synthetic network.
