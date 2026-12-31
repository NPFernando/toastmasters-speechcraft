# Phase 27 · Speaking club and course workflow audit

Scope covers regular club, course and workshop meetings in the existing independent app. These are workflow mappings, not official certification. Programme validation, officer administration, confidential elections and contest judging stay outside the app.

## Meeting duties

| App role | Before and during | Handover and checks |
| --- | --- | --- |
| Coordinator | Confirm assignments, substitutes, course length, attendance and speaking pairs | Verify matching copies before closing. Save a protected record. Tests 04, 13, 41, 44, 89 and 91 |
| President | Open, welcome guests and recognise participants | Take the floor back from the meeting host and announce the next meeting. Tests 10, 20 and 53 |
| Sergeant at Arms | Prepare room, sound, remote participation and guest list | Confirm readiness with the chair and pass guest names with consent. Tests 10 and 53 |
| Meeting host (Toastmaster of the Day) | Introduce the speakers and manage the agenda | Confirm the count after the General Evaluator closes voting. Reveal results and hand back to the chair. Tests 11, 19, 20 and 26 |
| General Evaluator | Plan individual evaluations, collect observations and call reports | Open and close award voting, record follow-up actions. Tests 19, 20 and 23 |
| Timer | Agree limits, manage pauses and show accessible signals | Reconcile competing stops before reporting. Tests 02, 32, 40 and 44 |
| Impromptu host (Topicsmaster) | Invite volunteers, allow passes and match prompts to speakers | Call the impromptu evaluator and return the floor. Tests 05 and 33 |
| Round Robin Master | Agree the order and timing, include remote attendees | End the round and return the floor. Tests 17 and 18 |
| Filler counter (Ah-Counter) | Confirm word list and active speaker | Deliver a constructive individual summary to the General Evaluator. Tests 26 and 33 |
| Grammarian | Introduce the word, record examples and usage | Report language observations. Tests 25, 26 and 33 |
| Speaker | Share title, objectives and duration | Confirm the finish and read private feedback. Tests 03, 40 and 89 |
| Speech Evaluator | Confirm speaking assignment and draft feedback privately | Deliver oral feedback and submit written feedback. Tests 03, 27 and 83 |
| Impromptu evaluator | Match each turn to its speaker | Deliver feedback for each turn. Tests 05, 33 and 53 |
| Educational Presenter | Agree the educational objective, introduction and custom timing | Keep the talk separate from prepared speech totals. Tests 20 and 90 |
| Participant or guest | Check in, optionally respond to an impromptu topic and give feedback | Vote only where eligible and review feedback privately. Tests 09, 10, 21 and 59 |

Test 53 checks navigation for every role. Test 92 checks shared role assignments in five isolated browser contexts. Human performances such as room setup, remote audio quality and constructive feedback require a club rehearsal.

## Programme and helper duties

- The education officer works with the coordinator on rotation. An adviser and learner discuss goals and review feedback. The app does not submit credits or provision course accounts.
- A ballot counter checks eligibility and ties with the host. Informal award voting is not a secret election. An online facilitator monitors chat and helps remote participants. These helper duties confer no control over meeting data.
- Session selectors offer four, six and eight sessions and retain ten-week meetings. The next draft advances to graduation. Confirm the actual date for non-weekly schedules.
- Progress records role assignments and completed timing rows separately. Attendance and impromptu-only meetings can appear without a prepared speech. Historical summaries are not rewritten. To recalculate an old summary, keep the original file and verify its backup before deliberately replacing the summary.
- Protected records use the normal backup reader. Cancellation and rejected files leave the meeting alone. Only a summary enters local progress. Existing summary IDs take priority over new imports.

## References

[Meeting roles](https://www.toastmasters.org/membership/club-meeting-roles), [Speechcraft overview](https://www.toastmasters.org/education/speechcraft) and [coordinator FAQ](https://www.toastmasters.org/education/speechcraft/speechcraft-faq). See also [role-specific resources](ROLE-REFERENCES.md).

## Android restart follow-up

Test 93 simulates a lost local session write and verifies recovery for the same meeting. A newer change or another meeting takes priority. The app stores one session choice per Android workspace in IndexedDB and checks its revision on startup. This covers session selection only. No other field or participant record is restored by this mechanism. A protected backup remains necessary.
