# Words

## 1. The argument

Before any design, list the page as claims, each with its proof, one line per section, in the order a
visitor needs them:

```
1 claim: you can search your terminal history like text        proof: a real recording, searched
2 claim: it costs almost nothing to keep                        proof: 40 KB a minute, shown big
3 claim: sharing is one link                                    proof: the link unfurling in a chat
4 claim: free for one person, paid for teams                    proof: the two prices, plainly
```

The claims decide which sections exist and their order. A section with no claim (a logo strip with
no logos, "Why us", a features grid of nouns) is deleted. Each claim becomes one section search in
step 3.

## 2. Headlines fit in two lines

Every heading, and the main line of the first screen whatever its tag, sits in two lines or fewer at
1440, 768 and 390 px. Do the arithmetic before you commit to a sentence:

```
characters per line ≈ column width ÷ (font size × k)
k ≈ 0.42 condensed sans · 0.50 normal sans or serif · 0.58 wide faces or all caps
```

At 390 px with 20 px margins and a 44 px normal sans: 350 ÷ 22 ≈ 16 characters a line, so about 32
characters in two lines. At 1440 px with a 760 px column and 112 px type: 760 ÷ 56 ≈ 13 a line. A
headline of about 30 characters is safe everywhere at a confident size; past 45 you are trading size
away. Cut words first, widen the column second, shrink the type last.

A statement (an intro sentence or a quote set large) is a paragraph, not a headline: 36 px or less on
desktop, 24 px on a phone, about 25 words.

## 3. The first screen

- It answers the visitor's first question in large type. A product: what it is and what it does or
  costs. An event: what, when, where. A person: who and what they do.
- One supporting sentence, specific: a number, a mechanism, a constraint. Not a list of adjectives.
- One primary action, a real button, named for what happens: "Start recording", "Book a table for
  Friday", "Download for Mac". Not "Get started", "Learn more", "Submit".
- A second action only if it is a real alternative ("See pricing"), visually quieter.

## 4. The rest

- **Full content.** Every section delivers its information completely. Thin sections are the
  commonest reason a clean page loses to a busier one.
- **Specific nouns and numbers** from the inventory, not category words. "Seamless", "elevate",
  "unleash", "empower", "next-generation", "cutting-edge", "revolutionise", "supercharge" say nothing.
- **One name per action** through the whole flow: the button says "Publish", the toast says
  "Published".
- **Sentence case** for headings and buttons. Errors say what happened and how to fix it, without
  apologising.
- **Em dashes:** a few per page at most. Not "Not X. Just Y." cadence three times in a row.

## 5. Truth

- **Proof is never invented:** no customer names or logos, quotes, reviews, press, user counts, uptime
  or performance figures the brief didn't give. Where the design needs them, leave a clearly marked
  slot (`[customer quote]`, `[metric]`) and list it in the report.
- **Sample content** the brief left open (menu items, a sample recording, product names in a demo) is
  written at full fidelity so the design is judged at real density, marked as sample, and listed in
  the report for the client to confirm.
- No "Acme", "John Doe", "Lorem ipsum", round fake numbers (10,000+ users, 99.9%).
- **Actions are real:** every button and link goes where it says. When the destination doesn't
  exist yet (no sign-up, no contact address, invite-only with no channel), say so on the page
  ("Write to us at …", "Invites open in March") or mark the action as a placeholder and list it in
  the report. Never a `#` link or a form that submits to nothing; `check.mjs` reports those as
  `dead-action`.
- **Samples agree with each other:** the same sample site, count or status reads the same in every
  section it appears in.
- Never take words from a reference.
