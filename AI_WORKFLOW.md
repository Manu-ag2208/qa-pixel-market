# AI workflow

## Tools

- **AI assistant** (chat app, with its own Linux workspace). I used it because it can run the app and the tests, so its findings come with output I can check, and it covers many input combinations quickly.

**How the work was split**

- **The AI** did the first exploration of the API and the UI, and drafted the bug reports, test cases, SQL and Playwright tests.
- **I** set up the private repository and the GitHub Actions run, ran the app on my Mac, and reproduced BUG-01 to BUG-13 by hand in Chrome and with curl before keeping them in the report. I also checked the discount amounts by hand.
- BUG-14 to BUG-19 were checked only by the AI's automated runs. `BUGS.md` says so.

## Representative prompts

I worked in Spanish. These are translations.

1. **Photos of this repository's README**, without a written prompt. → The AI cloned the repository, summarized the deliverables, explored the app as a black box and drafted the documents and tests.
2. **"I couldn't reproduce number 4."** → It did not insist that the bug was real. It gave me slower steps and a curl command to test the API without the UI. The API accepted 999 units with 4 in stock, and then I completed the order in the UI, so I kept BUG-04.
3. **"It should be 9.995, but it shows 10.00."** → It separated two things: the expired coupon was accepted (BUG-05), and the rounding rule is not defined in the requirements. The second became a question for the team instead of a bug.

## Where the AI missed something

The AI reported that the expired coupon `LAUNCH50` was accepted, but it did not mention how the discount was rounded.

I noticed it while calculating the total by hand: half of $19.99 is $9.995, and the app showed a total of $10.00. It rounds the discount down, so the customer pays one cent more. The requirements do not define a rounding rule, so I added it to the questions in `BUGS.md`.

The AI also got a false pass in its first stock query. It ran the query after creating more orders, and one product showed `OK` by coincidence. `SQL.md` explains why the query must run right after the order.

## What I would not delegate to AI

- **The final decision and the responsibility for software quality.** An LLM is a very complete tool, but it does not think independently. Its approach depends on the feedback and context it receives.
- **Critical business tests that need human judgment.** Depending on the industry, business rules can have variations that a QA engineer who knows the business recognizes easily and an AI may not. When those rules are critical, missing one could also expose the security of the business flow.
