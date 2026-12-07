# Taste

What the library holds, where it comes from, and how the curator decides what goes in.

## Language

**Item**:
One reference: a whole **Site**, a **Section** of one, an **Interaction**, or an **Image** someone saved.
_Avoid_: design, entry, post, card (for the data)

**Library**:
The public **Items**: published by the **Curator** or approved from the **Review queue**.
_Avoid_: feed, gallery, catalog

**Save**:
An **Item** a user added themselves, from a URL or an upload. Private unless they share it, and never judged.
_Avoid_: bookmark, pin, upload (for the item)

**Curator**:
The agent pipeline that finds **Candidates**, captures them, asks the **Judge** and publishes.
_Avoid_: crawler, bot, scraper

**Candidate**:
A URL the **Curator** found and has not captured yet.
_Avoid_: lead, queue item, seed (except the seed list)

**Capture**:
What a **Resolver** or the page capturer produces: the normalised image, sections, hints and attribution.
_Avoid_: screenshot (for the whole result), snapshot

**Resolver**:
The code that turns one platform's URL (X, Pinterest, a website…) into a **Capture**.
_Avoid_: scraper, importer, adapter

**Judge**:
The vision model that scores a **Capture** against the **Rubric** and the admins' likes.
_Avoid_: rater, classifier, filter

**Rubric**:
The written taste standard the **Judge** scores against; versioned, the newest is in force.
_Avoid_: prompt, criteria file

**Review queue**:
**Items** the **Judge** scored between the review and publish thresholds, waiting for an admin.
_Avoid_: moderation, inbox, pending list
