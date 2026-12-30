# Follow-up timing for student job applications

A prototype of a student jobs tracker that tells you when a follow-up makes sense after you apply and hear nothing. It explains the timing, drafts a message you can edit, and suggests when to move on.

All people, companies, jobs and dates are made up. Nothing is sent anywhere.

## Run it

Open `index.html` in a browser. There is nothing to install.

- **Skip ahead 3 days** moves the demo date so you can watch the advice change.
- **Start over** resets everything.
- Add `?fail` to the address to see a failed send. The next try works.
- `node --test rules.test.js` checks the timing rules (Node 18 or later).

## Design

Fernway is an invented name with its own mark, colors and wording. The page follows the familiar shape of a student job site: top navigation, a tracked-jobs list and a details panel. The theme is the block of variables at the top of `styles.css`.

## AI tools

I picked the problem. Claude researched the existing tracker, suggested problems to choose from, and wrote the code, copy, tests and this README.

**My rules when working with an agent:** I decide which accounts it can use, and it asks me before it deletes anything.

**One AI output I kept, and two I threw out:** Claude suggested three problems: silence after applying, comparing saved jobs, and unclear eligibility. I kept the first because it matched my own experience on Handshake, and dropped the other two.

## A choice in the code

All timing rules are in `rules.js`, apart from the page code. The advice depends on dates, so keeping it separate means it can be tested without a browser and changed in one place. Only the student's changes are saved, in the browser's local storage; the sample jobs stay in `data.js`.

## Assumptions

- A follow-up is reasonable 10 days after applying, or 5 days after the posting closes, whichever is later.
- One follow-up is enough. After 10 more quiet days, the page suggests moving on.
- These numbers are starting guesses, not Handshake data or researched limits.
- The real feature would know when an employer replies. Here the student presses "They replied".
- Sending is faked with a short delay.

## How I'd tell if it works

Compare students with and without it: how many quiet applications get a follow-up, how many of those get any reply, and whether recruiters report too many messages.
